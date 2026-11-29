'use strict';

const practicePanel = document.querySelector('.practice');
const lessonLayout = document.querySelector('.layout');
const referenceBlock = lessonLayout.firstElementChild;
const directory = el('details', 'lesson-directory');
const directorySummary = el('summary', '', '查看全部原文与练习进度');
directory.id = 'lessonDirectory';
directory.append(directorySummary, referenceBlock);
lessonLayout.replaceChildren(practicePanel, directory, referenceBlock.querySelector('.source'));
practicePanel.querySelector('.eyebrow').textContent = 'READ · RECORD · PRACTISE';
const practiceHeading = practicePanel.querySelector('h2');
practiceHeading.textContent = '原文与口语练习';
practiceHeading.tabIndex = -1;

const chapterPicker = el('select');
chapterPicker.id = 'chapterPicker';
chapterPicker.append(new Option('全部章节', ''));
for (const group of new Set(studyChapters.map(section => section.group))) {
  const options = el('optgroup');
  options.label = group;
  options.append(new Option('全部' + group, 'group:' + group));
  for (const section of studyChapters.filter(item => item.group === group)) {
    options.append(new Option(section.title, section.key));
  }
  chapterPicker.append(options);
}
const chapterLabel = el('label', '', 'ICH E6(R3) 练习章节');
chapterLabel.htmlFor = chapterPicker.id;
const chapterProgress = el('span', 'chapter-progress');
chapterProgress.setAttribute('role', 'status');
const chapterControls = el('div', 'chapter-controls');
chapterControls.append(chapterLabel, chapterPicker, chapterProgress);
$('chapterHome').append(chapterControls);
const playControls = el('div', 'controls chapter-play');
playControls.append($('listenAll'), $('stopAll'));

const navigation = el('div', 'sentence-navigation');
const sentencePicker = el('select');
sentencePicker.id = 'sentencePicker';
sentencePicker.setAttribute('aria-label', '选择练习句子');
const prev = button('← 上一句', () => moveSentence(-1), 'secondary');
const nextSentence = button('下一句 →', () => moveSentence(1), 'secondary');
navigation.append(prev, sentencePicker, nextSentence);
practicePanel.prepend(navigation, playControls);

const bottomNavigation = el('div', 'sentence-navigation sentence-navigation-bottom');
bottomNavigation.setAttribute('role', 'group');
bottomNavigation.setAttribute('aria-label', '练习区底部句子导航');
const bottomPrev = button('← 上一句', () => moveSentence(-1, true), 'secondary');
const bottomNext = button('下一句 →', () => moveSentence(1, true), 'secondary');
bottomNavigation.append(bottomPrev, bottomNext);
directory.before(bottomNavigation);

const currentTranslation = el('div', 'current-translation');
$('target').after(currentTranslation);
const currentStatus = el('span', 'current-status');
$('selectedLabel').after(currentStatus);

let chapter = sentences[0].chapter;
chapterPicker.value = chapter;
let directoryChapter;
function sentencesInScope(scope) {
  if (!scope) return sentences;
  if (scope.startsWith('group:')) return sentences.filter(s => s.group === scope.slice(6));
  return sentences.filter(s => s.chapter === scope || s.chapter.startsWith(scope + '.'));
}
function practiceSentences() {
  return sentencesInScope(chapter);
}

function moveSentence(direction, returnToPractice = false) {
  const available = practiceSentences();
  const next = available[available.findIndex(s => s.id === current.id) + direction];
  if (!next) return;
  const directoryWasOpen = directory.open;
  selectSentence(next);
  if (returnToPractice && current === next) {
    practiceHeading.focus({preventScroll:true});
    if (!directoryWasOpen) practicePanel.scrollIntoView({block:'start'});
  }
}

function renderChapter() {
  const available = practiceSentences();
  sentencePicker.replaceChildren(...available.map(s => new Option('', s.id)));
  directorySummary.textContent = chapter ? '查看所选范围的原文与进度' : '查看全部原文与练习进度';
  $('listenAll').textContent = chapter ? '▶ 朗读所选章节' : '▶ 连续朗读全部';
  $('stopAll').textContent = '停止朗读';
}

directory.ontoggle = () => {
  if (directory.open && directoryChapter !== chapter) {
    renderClauses(practiceSentences());
    directoryChapter = chapter;
  }
};

function setPracticeChapter(scope, preferredSentence) {
  if (busy || activeRecording) {
    chapterPicker.value = chapter;
    toast('请先结束当前录音。');
    return false;
  }
  chapter = scope;
  chapterPicker.value = scope;
  renderChapter();
  const available = practiceSentences();
  if (preferredSentence && available.includes(preferredSentence)) {
    selectSentence(preferredSentence);
  } else if (available.includes(current)) {
    stopSpeech();
    renderWorkspace();
  } else {
    selectSentence(available[0]);
  }
  return true;
}
chapterPicker.onchange = () => setPracticeChapter(chapterPicker.value);

sentencePicker.onchange = () => {
  const selected = practiceSentences().find(s => s.id === sentencePicker.value);
  if (selected) selectSentence(selected);
  sentencePicker.value = current.id;
};

function updateWorkspaceStatus() {
  const available = practiceSentences();
  const practiced = state.practiced.includes(current.id);
  practicePanel.classList.toggle('practiced', practiced);
  currentStatus.textContent = practiced ? '✓ 已练习' : '尚未练习';
  chapterProgress.textContent = '已练习 ' + available.filter(s => state.practiced.includes(s.id)).length
    + ' / ' + available.length + ' 句';
  for (const [i, s] of available.entries()) {
    sentencePicker.options[i].textContent = (state.practiced.includes(s.id) ? '✓ ' : '○ ')
      + (i + 1) + ' / ' + available.length + ' · ' + s.label + ' · '
      + s.en.slice(0, 55) + (s.en.length > 55 ? '…' : '');
  }
}

function renderWorkspace() {
  const available = practiceSentences();
  const index = available.findIndex(s => s.id === current.id);
  sentencePicker.value = current.id;
  prev.disabled = bottomPrev.disabled = index <= 0;
  nextSentence.disabled = bottomNext.disabled = index >= available.length - 1;
  currentTranslation.replaceChildren();
  guideTranslation(currentTranslation, '中文翻译', current.zh, current.en);
  updateWorkspaceStatus();
  if (directory.open) {
    directory.open = false;
    practicePanel.scrollIntoView({block: 'start', behavior: 'smooth'});
  }
}

renderChapter();
renderWorkspace();
