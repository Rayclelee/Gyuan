'use strict';

const dayFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
});
const completionFormatter = new Intl.NumberFormat('zh-CN', {style:'percent', maximumFractionDigits:1});
const checkins = Array.isArray(state.studyCheckins) ? state.studyCheckins : [];
state.studyCheckins = checkins;
let weekOffset = 0;

function studyDate(now = new Date()) {
  const parts = Object.fromEntries(dayFormatter.formatToParts(now).map(part => [part.type, part.value]));
  return new Date(parts.year + '-' + parts.month + '-' + parts.day + 'T00:00:00Z');
}

function studyDateKey(date) {
  return date.toISOString().slice(0, 10);
}

function recordStudyDay(now = new Date()) {
  const date = studyDate(now);
  const key = studyDateKey(date);
  if (checkins.includes(key)) return false;
  checkins.push(key);
  return true;
}

function makeUpStudyDay(day) {
  const key = studyDateKey(day);
  if (key >= studyDateKey(studyDate()) || !recordStudyDay(day)) return;
  save();
  $('taskDay-' + key)?.focus({preventScroll:true});
}

function taskWeek(date, offset) {
  const monday = new Date(date);
  monday.setUTCDate(date.getUTCDate() - ((date.getUTCDay() + 6) % 7) + offset * 7);
  return Array.from({length: 7}, (_, index) => {
    const day = new Date(monday);
    day.setUTCDate(monday.getUTCDate() + index);
    return day;
  });
}

function renderHomeEncouragement() {
  const today = studyDate();
  const total = taskWeek(today, 0).filter(day => checkins.includes(studyDateKey(day))).length;
  let message = '今天读一句就好。听一遍，再按自己的节奏读出来。';
  if (checkins.includes(studyDateKey(today))) {
    message = '今天的练习已记录，做得好！本周已学习 ' + total + ' 天。';
  } else if (total) {
    message = '本周已学习 ' + total + ' 天。今天有空时，再读一句就好。';
  }
  $('homeCheckinMessage').textContent = message;
}

function renderCheckins() {
  const today = studyDate();
  const todayKey = studyDateKey(today);
  const dates = taskWeek(today, weekOffset);
  const weekdays = ['周一', '周二', '周三', '周四', '周五', '周六', '周日'];
  const done = dates.filter(day => checkins.includes(studyDateKey(day))).length;
  const start = studyDateKey(dates[0]);
  const end = studyDateKey(dates[dates.length - 1]);
  $('taskWeekLabel').textContent = (weekOffset === 0 ? '本周 · ' : '') + start + ' 至 ' + end + ' · 已学习 ' + done + ' 天';
  $('taskNextWeek').disabled = weekOffset === 0;
  $('taskDailyStatus').textContent = checkins.includes(todayKey) ? '✓ 今天的练习已记录' : '今天还没有学习记录';
  $('taskDays').replaceChildren(...dates.map((day, index) => {
    const key = studyDateKey(day);
    const checked = checkins.includes(key);
    const row = el('li', checked ? 'task-day checked' : 'task-day');
    row.id = 'taskDay-' + key;
    if (checked) row.tabIndex = -1;
    if (key === todayKey) row.setAttribute('aria-current', 'date');
    row.append(el('strong', '', weekdays[index] + (key === todayKey ? ' · 今天' : '')),
      el('span', '', key.slice(5)), el('span', '', checked ? '✓ 已记录' : key > todayKey ? '未到日期' : '未记录'));
    if (!checked && key < todayKey) {
      const makeUp = button('补记学习', () => makeUpStudyDay(day), 'secondary');
      makeUp.setAttribute('aria-label', '补记学习 ' + key);
      row.append(makeUp);
    }
    return row;
  }));
}

function openReadingTask(scope, sentence) {
  if (!setPracticeChapter(scope, sentence)) return;
  showStudyView('read');
  practicePanel.querySelector('h2').focus({preventScroll: true});
  practicePanel.scrollIntoView({block: 'start'});
}

function renderTaskProgress() {
  const learned = new Set(state.practiced);
  const selectedScope = $('taskProgressScope').value;
  const chapters = selectedScope
    ? studyChapters.filter(item => item.group === selectedScope).map(item => ({scope:item.key, title:item.title}))
    : taskGroups.map(group => ({scope:'group:' + group, title:group}));
  const rows = chapters.map(({scope, title}) => {
    const items = sentencesInScope(scope);
    const practiced = items.filter(item => learned.has(item.id)).length;
    return {scope, title, items, practiced};
  }).filter(({items, practiced}) => !$('taskOnlyUnlearned').checked || practiced < items.length);

  const list = $('taskProgressList');
  list.replaceChildren();
  for (const {scope, title, items, practiced} of rows) {
    const row = el('li', 'task-progress-row');
    const summary = el('div');
    const progress = el('progress');
    progress.max = items.length;
    progress.value = practiced;
    progress.setAttribute('aria-label', title + '的学习进度');
    const completion = completionFormatter.format(items.length ? practiced / items.length : 0);
    summary.append(el('strong', '', title), progress,
      el('span', '', '已练 ' + practiced + ' 句 · 未练 ' + (items.length - practiced) + ' 句 · 完成度 ' + completion));
    const next = items.find(item => !learned.has(item.id));
    row.append(summary, button(next ? '练未学句子 →' : '复习 →', () => openReadingTask(scope, next || items[0]), 'secondary'));
    list.append(row);
  }
  if (!rows.length) list.append(el('li', 'subtle', '此范围的句子都已练习。'));

  const done = sentences.filter(item => learned.has(item.id)).length;
  $('taskTotal').textContent = '全篇已练 ' + done + ' 句 · 未练 ' + (sentences.length - done) + ' 句';
  $('taskContinue').onclick = () => {
    const next = nextUnpracticedSentence() || sentences[0];
    openReadingTask(next.chapter, next);
  };
  $('taskContinue').textContent = done < sentences.length ? '开始练一句 →' : '复习一句 →';
}

function renderTasks() {
  renderCheckins();
  renderTaskProgress();
}

const taskGroups = Array.from(new Set(studyChapters.map(item => item.group)));
for (const group of taskGroups) $('taskProgressScope').append(new Option(group, group));
$('taskProgressScope').onchange = renderTaskProgress;
$('taskOnlyUnlearned').onchange = renderTaskProgress;
$('taskPrevWeek').onclick = () => { weekOffset--; renderCheckins(); };
$('taskNextWeek').onclick = () => { if (weekOffset < 0) weekOffset++; renderCheckins(); };
renderHomeEncouragement();
