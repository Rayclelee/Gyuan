'use strict';

const dayFormatter = new Intl.DateTimeFormat('en-CA', {
  timeZone: 'Asia/Shanghai', year: 'numeric', month: '2-digit', day: '2-digit',
});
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

function isWeekday(date) {
  return date.getUTCDay() >= 1 && date.getUTCDay() <= 5;
}

function recordStudyDay(now = new Date()) {
  const date = studyDate(now);
  const key = studyDateKey(date);
  if (!isWeekday(date) || checkins.includes(key)) return false;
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
  return Array.from({length: 5}, (_, index) => {
    const day = new Date(monday);
    day.setUTCDate(monday.getUTCDate() + index);
    return day;
  });
}

function renderHomeEncouragement() {
  const today = studyDate();
  const total = taskWeek(today, 0).filter(day => checkins.includes(studyDateKey(day))).length;
  let message = '今天读一句就好。听一遍，再按自己的节奏读出来。';
  if (total === 5) {
    message = '本周 5 个工作日都打卡了！你已经给自己留出了 5 次开口练习的机会。';
  } else if (checkins.includes(studyDateKey(today))) {
    message = '今天已打卡，做得好！本周已经练习 ' + total + ' 个工作日。每次开口，都在积累。';
  } else if (!isWeekday(today)) {
    message = total
      ? '本周已打卡 ' + total + ' 天，做得好！周末也可以听一句，或按自己的节奏休息。'
      : '周末可以轻松听一句。工作日读完一句并标记完成，就能打卡。';
  } else if (total) {
    message = '本周已打卡 ' + total + ' 天。今天有空时，再读一句就好。';
  }
  $('homeCheckinMessage').textContent = message;
}

function renderCheckins() {
  const today = studyDate();
  const todayKey = studyDateKey(today);
  const dates = taskWeek(today, weekOffset);
  const weekdays = ['周一', '周二', '周三', '周四', '周五'];
  const done = dates.filter(day => checkins.includes(studyDateKey(day))).length;
  const start = studyDateKey(dates[0]);
  const end = studyDateKey(dates[4]);
  $('taskWeekLabel').textContent = (weekOffset === 0 ? '本周 · ' : '') + start + ' 至 ' + end + ' · ' + done + ' / 5 天';
  $('taskNextWeek').disabled = weekOffset === 0;
  $('taskDailyStatus').textContent = !isWeekday(today) ? '今天是周末，练习仍会计入章节进度。'
    : checkins.includes(todayKey) ? '✓ 今天已打卡' : '今天待打卡';
  $('taskDays').replaceChildren(...dates.map((day, index) => {
    const key = studyDateKey(day);
    const checked = checkins.includes(key);
    const row = el('li', checked ? 'task-day checked' : 'task-day');
    row.id = 'taskDay-' + key;
    if (checked) row.tabIndex = -1;
    if (key === todayKey) row.setAttribute('aria-current', 'date');
    row.append(el('strong', '', weekdays[index] + (key === todayKey ? ' · 今天' : '')),
      el('span', '', key.slice(5)), el('span', '', checked ? '✓ 已打卡' : key > todayKey ? '未到日期' : key === todayKey ? '待打卡' : '未打卡'));
    if (!checked && key < todayKey) {
      const makeUp = button('补打卡', () => makeUpStudyDay(day), 'secondary');
      makeUp.setAttribute('aria-label', '补打卡 ' + key);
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
    summary.append(el('strong', '', title), progress,
      el('span', '', '已练 ' + practiced + ' 句 · 未练 ' + (items.length - practiced) + ' 句'));
    const next = items.find(item => !learned.has(item.id));
    row.append(summary, button(next ? '练未学句子 →' : '复习 →', () => openReadingTask(scope, next || items[0]), 'secondary'));
    list.append(row);
  }
  if (!rows.length) list.append(el('li', 'subtle', '此范围的句子都已练习。'));

  const done = sentences.filter(item => learned.has(item.id)).length;
  $('taskTotal').textContent = '全篇已练 ' + done + ' 句 · 未练 ' + (sentences.length - done) + ' 句';
  $('taskContinue').onclick = () => {
    const next = sentences.find(item => !learned.has(item.id)) || sentences[0];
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
