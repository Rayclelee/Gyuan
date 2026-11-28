'use strict';
const originalClauses=[
['10',[['Roles and responsibilities in clinical trials should be clear and documented appropriately.','临床试验中的角色和职责应当明确，并予以适当记录。']]],
['10.1',[['The sponsor may transfer or the investigator may delegate their tasks, duties or functions (hereafter referred to as activities), but they retain overall responsibility for their respective activities.','申办者可以转移其任务、职责或职能，研究者可以将其任务、职责或职能进行委派（以下统称为活动），但双方仍对各自的活动承担总体责任。']]],
['10.2',[['Agreements should clearly define the roles, activities and responsibilities for the clinical trial and be documented appropriately.','协议应明确界定临床试验的角色、活动和职责，并予以适当记录。'],['Where activities have been transferred or delegated to service providers, the responsibility for the conduct of the trial, including quality and integrity of the trial data, resides with the sponsor or investigator, respectively.','当活动已转移或委派给服务提供方时，试验实施的责任，包括试验数据的质量和完整性，仍分别由申办者或研究者承担。']]],
['10.3',[['The sponsor or investigator should maintain appropriate oversight of the aforementioned activities.','申办者或研究者应对上述活动保持适当监督。']]],
['11',[['Investigational products used in a clinical trial should be manufactured in accordance with applicable Good Manufacturing Practice (GMP) standards and be managed in accordance with the product specifications and the trial protocol.','临床试验中使用的试验用药品应按照适用的药品生产质量管理规范（GMP）标准生产，并按照产品质量标准及试验方案进行管理。']]],
['11.1',[['Investigational products used in a clinical trial should be manufactured in accordance with applicable GMP standards.','临床试验中使用的试验用药品应按照适用的 GMP 标准生产。']]],
['11.2',[['Measures should be in place to ensure that the investigational product provided to trial participants retains its quality.','应采取措施，确保提供给试验参与者的试验用药品保持其质量。']]],
['11.3',[['Investigational products should be used in accordance with the protocol and relevant trial documents.','试验用药品应按照试验方案及相关试验文件使用。']]]];
const studyChapters = Array.from(new Map(guideSections.map(section => [section.key, section])).values());
const practiceRows = new Map();
const sentences = guideSections.flatMap(section => {
  const original = originalClauses.find(([id]) => id === section.inherit)?.[1] || [];
  return section.units.map((en, index) => {
    const rowId = section.inherit || section.key + (section.group === 'ICH GCP 原则' ? '-' + section.label : '') + '-part' + Math.floor(index / 8);
    const translated = original.find(([text]) => text === en);
    const originalIndex = original.indexOf(translated);
    const sentence = {
      id: rowId + '-' + (originalIndex < 0 && original.length ? 'new-' + index : originalIndex < 0 ? index : originalIndex),
      clause: rowId, chapter: section.key, label: section.label, title: section.title,
      group: section.group, en, zh: translated?.[1] || '',
    };
    if (!practiceRows.has(rowId)) practiceRows.set(rowId, []);
    practiceRows.get(rowId).push(sentence);
    return sentence;
  });
});
const vocabulary=[
['oversight','/ˈəʊvəsaɪt/','监督；监管','10.3','The sponsor maintains oversight of the vendor’s activities.'],
['delegate','/ˈdelɪɡeɪt/','委派；授权','10.1','The investigator may delegate the task to a qualified team member.'],
['retain','/rɪˈteɪn/','保留；继续承担','10.1','The sponsor retains responsibility for trial quality.'],
['aforementioned','/əˌfɔːˈmenʃənd/','上述的；前述的','10.3','Please review the aforementioned activities before the visit.'],
['integrity','/ɪnˈteɡrəti/','完整性','10.2','The team reviews the integrity of the trial data.'],
['in accordance with','/ɪn əˈkɔːdəns wɪð/','按照；符合','11.3','We manage study records in accordance with the protocol.'],
['investigational product','/ɪnˌvestɪˈɡeɪʃənəl ˈprɒdʌkt/','试验用药品','11.2','The pharmacist checks the investigational product before dispensing.'],
['applicable','/əˈplɪkəbəl/','适用的','11.1','The study must meet the applicable requirements.']];
const $=id=>document.getElementById(id);let state={done:[],attempts:0,reviews:{},logs:[]};try{const s=JSON.parse(localStorage.getItem('gcp-studio-v1'));if(s&&Array.isArray(s.done)&&Array.isArray(s.logs)&&s.reviews&&typeof s.attempts==='number')state=s}catch{}
// Older records identify only a clause; recover only unambiguous single-sentence clauses.
state.practiced=Array.isArray(state.practiced)?state.practiced:[];
for(const id of state.done)if(!state.practiced.includes(id))state.practiced.push(id);
for(const entry of state.logs){const match=entry.text.match(/^(?:录音练习|文字对比) · (.+)$/);if(!match)continue;const matches=sentences.filter(x=>x.clause===match[1]);if(matches.length===1&&!state.practiced.includes(matches[0].id))state.practiced.push(matches[0].id)}
function markPracticed(id) {
  if (!state.practiced.includes(id)) state.practiced.push(id);
  return recordStudyDay();
}
function updatePracticeColors(){
  document.querySelectorAll('.clause').forEach(card=>{
    const items=practiceRows.get(card.dataset.clause),n=items.filter(s=>state.practiced.includes(s.id)).length;
    card.classList.toggle('practiced',n===items.length);
    let badge=card.querySelector('.practice-status');if(!badge){badge=el('div','practice-status');card.append(badge)}
    badge.textContent=n===items.length?'✓ 已练习':n?'已练习 '+n+'/'+items.length+' 句':'未练习';
  });
  document.querySelectorAll('.sentence[data-sentence]').forEach(row=>row.classList.toggle('practiced',state.practiced.includes(row.dataset.sentence)));
}

let current=sentences[0],recordingSession,recordUrl,audioGeneration=0,busy=false,activeRecording=false,toastTimer;
let transcriptionController;
function el(tag,cls,text){const e=document.createElement(tag);if(cls)e.className=cls;if(text!==undefined)e.textContent=text;return e}
function button(text,fn,cls='text-btn'){const e=el('button',cls,text);e.type='button';e.onclick=fn;return e}
function toast(t){$('toast').textContent=t;$('toast').classList.add('show');clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').classList.remove('show'),3200)}
function save(){
  try {
    if (typeof scheduleSync !== 'function' || !scheduleSync()) localStorage.setItem('gcp-studio-v1',JSON.stringify(state));
  } catch {
    toast('浏览器未能保存进度；本次仍可继续练习。');
  }
  stats();
  updatePracticeColors();
  if (typeof updateWorkspaceStatus === 'function') updateWorkspaceStatus();
  renderHomeEncouragement();
  renderHomeRecommendation();
  if (!$('tasks').hidden) renderTasks();
}
function log(t){state.logs.unshift({text:t,time:Date.now()});state.logs=state.logs.slice(0,150);save()}
function stats(){
  $('done').textContent=state.done.length;
  $('count').textContent=state.attempts;
  $('savedWordCount').textContent=Array.isArray(state.savedWords)?state.savedWords.length:0;
}
let englishVoices=[], preferredVoice='';
try{preferredVoice=localStorage.getItem('gcp-studio-voice')||''}catch{}
function voiceScore(v){return (/natural|neural|premium|enhanced/i.test(v.name)?100:0)+(/Google|Samantha|Daniel|Karen|Moira|Serena|Ava|Allison|Aria|Jenny|Guy/i.test(v.name)?40:0)+(/^en[-_]GB/i.test(v.lang)?10:0)+(!v.localService?5:0)}
function refreshVoices(){
  if(!window.speechSynthesis){$('voice').replaceChildren(new Option('此浏览器不支持语音朗读',''));$('voice').disabled=true;return}
  englishVoices=speechSynthesis.getVoices().filter(v=>/^en(?:[-_]|$)/i.test(v.lang)).sort((a,b)=>voiceScore(b)-voiceScore(a)||a.name.localeCompare(b.name));
  const choice=englishVoices.find(v=>v.voiceURI===preferredVoice)||englishVoices[0];
  $('voice').replaceChildren(...(englishVoices.length?englishVoices.map(v=>new Option(v.name+' · '+v.lang,v.voiceURI)):[new Option('系统英语声音（尚未提供声音列表）','')]));
  if(choice)$('voice').value=choice.voiceURI;
  $('voiceHint').textContent=choice?'整句连贯朗读，按标点停顿。当前：'+choice.name+'。可试听并切换声音。':'整句连贯朗读；声音质量取决于浏览器提供的英语语音。';
}
let speechRun=0,speechPlaying=false,speechPaused=false,speechOwner=null,speechOwnerLabel='';
const playbackControls=el('div','speech-controls');
const pauseSpeech=button('Ⅱ 暂停朗读',()=>{
 if(!speechPlaying)return;
 if(speechPaused){window.speechSynthesis.resume();speechPaused=false}else{window.speechSynthesis.pause();speechPaused=true}
 updateSpeechControls();
},'secondary');
const stopSpeechButton=button('■ 停止朗读',()=>stopSpeech(),'secondary');
const speechStatus=el('span','speech-status','示范未播放');speechStatus.setAttribute('role','status');speechStatus.setAttribute('aria-live','polite');
playbackControls.append(pauseSpeech,stopSpeechButton,speechStatus);document.querySelector('.practice-actions').after(playbackControls);
function updateSpeechControls(){if(speechOwner){speechOwner.textContent=speechPlaying?(speechPaused?'▶ 继续朗读':'Ⅱ 暂停朗读'):speechOwnerLabel;speechOwner.setAttribute('aria-pressed',String(speechPlaying&&!speechPaused));if(!speechPlaying)speechOwner=null}pauseSpeech.disabled=!speechPlaying;stopSpeechButton.disabled=!speechPlaying;pauseSpeech.textContent=speechPaused?'▶ 继续朗读':'Ⅱ 暂停朗读';speechStatus.textContent=speechPlaying?(speechPaused?'已暂停，可继续播放':'正在朗读'):'示范未播放'}
function stopSpeech(){speechRun++;if(speechPlaying||window.speechSynthesis?.speaking||window.speechSynthesis?.pending)window.speechSynthesis?.cancel();speechPlaying=false;speechPaused=false;updateSpeechControls()}
updateSpeechControls();
function toggleSpeech(text,control,idleLabel){
 if(speechOwner===control&&speechPlaying){pauseSpeech.onclick();return}
 speak(text);
 if(speechPlaying){speechOwner=control;speechOwnerLabel=idleLabel;updateSpeechControls()}
}
function speak(text){
  if(activeRecording||busy){toast('请先结束录音再播放示范。');return}
  if(!window.speechSynthesis){toast('此浏览器不支持示范朗读。');return}
  stopSpeech();
  const voice=englishVoices.find(v=>v.voiceURI===$('voice').value);
  const passages = Array.isArray(text) ? text : [text];
  const run = ++speechRun;
  speechPlaying = true;
  speechPaused = false;
  updateSpeechControls();
  const finish = () => {
    speechPlaying = false;
    speechPaused = false;
    updateSpeechControls();
  };
  const playPassage = (index) => {
    if (run !== speechRun) return;
    if (index >= passages.length) {
      finish();
      return;
    }
    const utterance = new SpeechSynthesisUtterance(passages[index]);
    if (voice) utterance.voice = voice;
    utterance.lang = voice?.lang || 'en-GB';
    utterance.rate = Number($('rate').value) || 1;
    utterance.onend = () => playPassage(index + 1);
    utterance.onerror = event => {
      if (run !== speechRun) return;
      finish();
      if (!['interrupted', 'canceled'].includes(event.error)) toast('当前声音播放失败，请换一个英语声音重试。');
    };
    speechSynthesis.speak(utterance);
  };
  playPassage(0);
}
$('voice').onchange=()=>{preferredVoice=$('voice').value;try{localStorage.setItem('gcp-studio-voice',preferredVoice)}catch{}stopSpeech();$('voiceHint').textContent='已切换声音；点击“试听声音”或“听示范”比较效果。'};
$('voicePreview').onclick=()=>speak(current.en);
$('rate').onchange=()=>{stopSpeech();toast('语速已更新，重新播放即可生效。')};
if(window.speechSynthesis)speechSynthesis.addEventListener('voiceschanged',refreshVoices);
refreshVoices();

function disclosure(parent,label,text,cls){const content=el('div',cls);content.hidden=true;content.id='reveal-'+(++disclosure.n);content.append(el('div','',text));if(cls==='translation')content.append(el('small','','非官方学习译文，仅供英语学习参考；请以官方英文原文为准。'));const b=button('显示'+label,()=>{content.hidden=!content.hidden;b.textContent=(content.hidden?'显示':'隐藏')+label;b.setAttribute('aria-expanded',String(!content.hidden))});b.setAttribute('aria-expanded','false');b.setAttribute('aria-controls',content.id);parent.append(b,content);return {content,b}}disclosure.n=0;
function renderClauses(available) {
  const container = $('clauses');
  container.replaceChildren();
  for (const id of new Set(available.map(s => s.clause))) {
    const items = practiceRows.get(id);
    const card = el('article', 'clause');
    card.dataset.clause = id;
    const head = el('div', 'clause-top');
    const first = items[0];
    head.append(el('strong', '', first.group), el('span', '', first.label === first.title ? first.title : first.label + ' · ' + first.title));
    card.append(head);
    if (items.length > 1 && items.every(item => item.zh)) {
      disclosure(card, '本条中文翻译', items.map(item => item.zh).join('\n'), 'translation');
    }
    for (const sentence of items) {
      const row = el('div', 'sentence');
      row.dataset.sentence = sentence.id;
      const english = el('p', 'english', sentence.en);
      english.lang = 'en';
      row.append(english);
      const controls = el('div', 'controls');
      controls.append(button('▶ 朗读', () => speak(sentence.en)), button('◎ 练习本句', () => selectSentence(sentence), 'secondary'));
      row.append(controls);
      guideTranslation(row, '中文翻译', sentence.zh, sentence.en);
      card.append(row);
    }
    container.append(card);
  }
  highlight();
}
function highlight(){updatePracticeColors();document.querySelectorAll('.clause').forEach(e=>e.classList.toggle('selected',e.dataset.clause===current.clause))}
function selectSentence(s){if(busy||activeRecording){toast('请先结束当前录音。');return}stopSpeech();current=s;$('target').textContent=s.en;$('selectedLabel').textContent='当前练习 · '+s.group+(s.label===s.group?'':' · '+s.label);$('transcript').value='';$('feedback').replaceChildren();clearAudio();highlight();if(typeof renderWorkspace==='function')renderWorkspace();if(typeof renderOralCoach==='function')renderOralCoach();$('complete').textContent=state.done.includes(s.id)?'✓ 本句已完成':'✓ 标记本句已完成'}
function clearAudio(){audioGeneration++;transcriptionController?.abort();$('transcriptionStatus').hidden=true;$('transcriptionRetry').hidden=true;if(typeof analysisGeneration!=='undefined'){analysisGeneration++;lastRecordingBlob=null;clipEnd=null;$('rhythmFeedback').replaceChildren();$('analyzeRhythm').hidden=true}if(recordUrl){URL.revokeObjectURL(recordUrl);recordUrl=null}const audio=$('audio');if(!audio.paused)audio.pause();audio.removeAttribute('src');audio.hidden=true;$('download').hidden=true}
function tokens(text) {
  return text.match(/[a-z]+(?:['’][a-z]+)?/gi) || [];
}

// Align the words so a missing or extra word does not shift the rest of the sentence.
function wordDifferences(expected, actual) {
  const words = tokens(expected);
  const heard = tokens(actual);
  const normalize = word => word.toLowerCase().replace('’', "'");
  const a = words.map(normalize);
  const b = heard.map(normalize);
  // Among equally short alignments, prefer keeping exact matches.
  const editCost = Math.min(a.length, b.length) + 1;
  const replacementCost = editCost + 1;
  const distance = Array.from({length:a.length+1}, () => Array(b.length+1).fill(0));
  for (let i = 0; i <= a.length; i++) distance[i][0] = i * editCost;
  for (let j = 0; j <= b.length; j++) distance[0][j] = j * editCost;
  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      distance[i][j] = Math.min(
        distance[i-1][j] + editCost, distance[i][j-1] + editCost,
        distance[i-1][j-1] + (a[i-1] === b[j-1] ? 0 : replacementCost),
      );
    }
  }

  const differences = [];
  let i = a.length, j = b.length;
  while (i || j) {
    if (i && j && a[i-1] === b[j-1]) {
      i--;
      j--;
    } else if (i && j && distance[i][j] === distance[i-1][j-1] + replacementCost) {
      differences.push({type:'replace', index:i-1, expected:words[i-1], actual:heard[j-1]});
      i--;
      j--;
    } else if (i && distance[i][j] === distance[i-1][j] + editCost) {
      differences.push({type:'missing', index:i-1, expected:words[i-1]});
      i--;
    } else {
      differences.push({type:'extra', index:i, actual:heard[j-1]});
      j--;
    }
  }
  return {differences:differences.reverse(), words};
}

function makeWordFeedback(issue, words, sentence) {
  const panel = el('div', 'feedback-detail');
  const description = issue.type === 'missing' ? '可能漏读：' + issue.expected
    : issue.type === 'extra' ? '可能多读或重复：' + issue.actual
    : '原词：' + issue.expected + '；识别为：' + issue.actual;
  const word = issue.expected || words[Math.min(issue.index, words.length-1)];
  const phrase = words.slice(Math.max(0, issue.index-2), issue.index+3).join(' ');
  const practice = [
    {label:'① 单词：', audio:'单词', text:word},
    {label:'② 短语：', audio:'短语', text:phrase},
    {label:'③ 整句：', audio:'整句', text:sentence},
  ];
  let step = 0;
  const stage = el('p', '', practice[step].label + practice[step].text);
  const play = button('▶ 听单词', () => speak(practice[step].text), 'secondary');
  const advance = button('下一步：短语', () => {
    step++;
    stage.textContent = practice[step].label + practice[step].text;
    play.textContent = '▶ 听' + practice[step].audio;
    if (step === practice.length-1) {
      advance.hidden = true;
      play.focus();
    } else {
      advance.textContent = '下一步：' + practice[step+1].audio;
    }
  }, 'secondary');
  const controls = el('div', 'controls feedback-steps');
  controls.append(play, advance);
  panel.append(el('p', '', description), el('p', 'note', '识别结果可能有误，请结合回放核对。'), stage, controls);
  return panel;
}

function check() {
  const text = $('transcript').value.trim();
  if (!text) {
    toast('先录音识别，或输入你实际读出的文字。');
    return;
  }
  if (text.length > 5000) {
    toast('请只输入当前练习句。');
    return;
  }
  markPracticed(current.id);
  state.attempts++;
  log('文字对比 · ' + current.clause);

  const sentence = current.en;
  const {differences, words} = wordDifferences(sentence, text);
  const card = el('div', 'feedback-card');
  $('feedback').replaceChildren(card);
  if (!differences.length) {
    card.append(el('div', '', '文字与原句一致。可以回听录音，继续练习流畅度。'));
    return;
  }

  const wordRow = el('div', 'controls feedback-words');
  wordRow.setAttribute('role', 'group');
  wordRow.setAttribute('aria-label', '点击问题单词查看检查详情');
  card.append(wordRow);
  let openItem;
  differences.slice(0, 3).forEach((issue, index) => {
    const panel = makeWordFeedback(issue, words, sentence);
    panel.id = 'feedback-detail-' + index;
    panel.hidden = true;
    const trigger = button(issue.expected || issue.actual, () => {
      const wasOpen = openItem?.trigger === trigger;
      if (openItem) {
        openItem.panel.hidden = true;
        openItem.trigger.setAttribute('aria-expanded', 'false');
      }
      openItem = wasOpen ? undefined : {trigger, panel};
      if (openItem) {
        panel.hidden = false;
        trigger.setAttribute('aria-expanded', 'true');
      }
    }, 'secondary');
    trigger.lang = 'en';
    trigger.setAttribute('aria-controls', panel.id);
    trigger.setAttribute('aria-expanded', 'false');
    wordRow.append(trigger);
    card.append(panel);
  });
}
const appleMobileRecording = /iPhone|iPad|iPod/i.test(navigator.userAgent) ||
  (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
let recognitionSetupState = 'checking';
let recognitionPreparation;
let recognitionPreparationController;

function showRecognitionSetup(stage, progress) {
  recognitionSetupState = stage;
  const messages = {
    waiting:'英文识别尚未准备。首次需要约 45 MB，可提前准备，也可等第一次录完自动加载。',
    cached:'英文识别模型已下载并缓存。录音后会自动加载。',
    loading:Number.isFinite(progress) ? '正在加载英文识别文件 · ' + progress + '%' : '正在加载英文识别文件…',
    initializing:'模型文件已加载，正在启动识别引擎…',
    ready:'英文识别已就绪。录音结束后会自动转成文字。',
    failed:'暂时无法准备英文识别。可以重试。',
  };
  const working = stage === 'loading' || stage === 'initializing';
  const indicator = $('homeRecognitionProgress');
  indicator.hidden = stage !== 'loading' && stage !== 'initializing';
  if (Number.isFinite(progress)) indicator.value = progress;
  else indicator.removeAttribute('value');
  $('homeRecognitionStatus').textContent = messages[stage];
  const prepare = $('prepareRecognition');
  prepare.disabled = working;
  prepare.hidden = stage === 'ready';
  prepare.textContent = working ? '准备中…' : stage === 'failed' ? '重试准备' : '准备英文识别';
  if (working && transcriptionController && !transcriptionController.signal.aborted) {
    $('transcriptionStatus').textContent = messages[stage];
  }
}

function prepareAppleRecognition() {
  if (!recognitionPreparation) {
    const controller = new AbortController();
    recognitionPreparationController = controller;
    if (recognitionSetupState !== 'ready') showRecognitionSetup('loading');
    recognitionPreparation = import('./iphone-transcription.js?v=2').then(async module => {
      await module.prepareRecognition(controller.signal, showRecognitionSetup);
      showRecognitionSetup('ready');
      return module;
    }).catch(error => {
      showRecognitionSetup('failed');
      throw error;
    }).finally(() => {
      recognitionPreparation = null;
      recognitionPreparationController = null;
    });
  }
  return recognitionPreparation;
}

if (appleMobileRecording) {
  $('transcript').placeholder = '录音结束后会自动尝试识别英文。也可以手动输入你实际读出的英文。';
  $('homeRecognition').hidden = false;
  $('prepareRecognition').onclick = () => { prepareAppleRecognition().catch(() => {}); };
  import('./iphone-transcription.js?v=2').then(module => module.isRecognitionCached()).then(cached => {
    if (recognitionSetupState === 'checking') showRecognitionSetup(cached ? 'cached' : 'waiting');
  }).catch(() => {
    if (recognitionSetupState === 'checking') showRecognitionSetup('waiting');
  });
}

async function transcribeRecording(blob) {
  transcriptionController?.abort();
  const controller = new AbortController();
  transcriptionController = controller;
  const {signal} = controller;
  const status = $('transcriptionStatus');
  const retry = $('transcriptionRetry');
  const transcript = $('transcript');
  const initialText = transcript.value;
  const show = message => {
    if (!signal.aborted) status.textContent = message;
  };
  retry.hidden = true;
  status.hidden = false;
  show('正在准备转换为英文文字…');
  try {
    const {transcribeAudio} = await prepareAppleRecognition();
    if (signal.aborted) return;
    const text = await transcribeAudio(blob, signal, stage => {
      if (stage === 'recognizing') show('正在将这段录音转换为英文文字…');
    });
    if (signal.aborted) return;
    if (!text) throw new Error('No text recognized');
    if (transcript.value === initialText && !initialText.trim()) {
      transcript.value = text;
      show('已填入识别文字。可以核对后点击「检查漏词与用词」。');
    } else {
      show('录音识别完成，输入框保留你已填写的文字。');
    }
  } catch {
    if (signal.aborted) return;
    show('暂时无法从录音识别英文。可重试、用英文键盘听写，或手动输入。');
    retry.hidden = false;
  } finally {
    if (transcriptionController === controller) transcriptionController = null;
  }
}

$('transcriptionRetry').onclick = () => {
  if (lastRecordingBlob) transcribeRecording(lastRecordingBlob);
};

function setRecordingStatus(message) {
  $('micStatus').textContent = message;
}

function closeRecordingInput(session) {
  session.stream?.getTracks().forEach(track => track.stop());
  session.stream = null;
  if (session.recognition && !session.recognitionStopped) {
    session.recognitionStopped = true;
    try { session.recognition.stop(); } catch {}
  }
}

function resetRecording(session, message) {
  if (recordingSession !== session) return;
  recordingSession = null;
  closeRecordingInput(session);
  activeRecording = false;
  busy = false;
  $('record').disabled = false;
  $('record').textContent = '● 开始录音';
  setRecordingStatus(message);
}

function verifyRecordingPlayback(audio) {
  return new Promise(resolve => {
    const verified = () => audio.duration > 0 &&
      (Number.isFinite(audio.duration) || audio.readyState >= 2);
    const check = () => { if (verified()) finish(true); };
    const failed = () => finish(false);
    const finish = valid => {
      clearTimeout(timeout);
      audio.removeEventListener('loadedmetadata', check);
      audio.removeEventListener('loadeddata', check);
      audio.removeEventListener('error', failed);
      resolve(valid);
    };
    const timeout = setTimeout(() => finish(verified()), 5000);
    audio.addEventListener('loadedmetadata', check);
    audio.addEventListener('loadeddata', check);
    audio.addEventListener('error', failed);
    audio.load();
  });
}

async function finishRecording(session) {
  if (recordingSession !== session) return;
  activeRecording = false;
  busy = true;
  $('record').disabled = true;
  closeRecordingInput(session);
  if (!session.chunks.length) {
    resetRecording(session, '这次没有录到声音。请重新录音，读几秒后再结束。');
    return;
  }

  setRecordingStatus('正在检查录音是否可以回放…');
  const mimeType = session.recorder.mimeType || session.chunks[0].type;
  const blob = new Blob(session.chunks, {type:mimeType});
  const audio = $('audio');
  recordUrl = URL.createObjectURL(blob);
  audio.src = recordUrl;
  const playable = await verifyRecordingPlayback(audio);
  if (recordingSession !== session) return;
  if (!playable) {
    clearAudio();
    resetRecording(session, '这次录音没有生成可回放的声音。请重新录音，读几秒后再结束。');
    return;
  }

  const extension = /mp4|aac/i.test(mimeType) ? '.m4a' : /ogg/i.test(mimeType) ? '.ogg' : '.webm';
  lastRecordingBlob = blob;
  audio.hidden = false;
  const download = $('download');
  download.href = recordUrl;
  download.download = 'gcp-' + session.sentence.clause + '-' + session.started + extension;
  download.hidden = false;
  $('analyzeRhythm').hidden = false;
  resetRecording(session, '录音完成，可回放或下载。');
  if (appleMobileRecording) transcribeRecording(blob);
  analyzeRecording(blob);
  markPracticed(session.sentence.id);
  state.attempts++;
  log('录音练习 · ' + session.sentence.clause);
}

function startRecordingRecognition(session) {
  if (appleMobileRecording) return;
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SpeechRecognition) {
    setRecordingStatus('正在录音。你可以在录音后手动输入英文。');
    return;
  }
  const generation = audioGeneration;
  const unavailable = () => {
    if (recordingSession === session && activeRecording) {
      setRecordingStatus('录音继续中。自动转文字暂不可用，录音后可以手动输入英文。');
    }
  };
  try {
    const recognition = new SpeechRecognition();
    session.recognition = recognition;
    recognition.lang = 'en-US';
    recognition.continuous = true;
    recognition.interimResults = true;
    recognition.onresult = event => {
      if (audioGeneration !== generation) return;
      $('transcript').value = Array.from(event.results, result => result[0].transcript).join(' ').trim();
    };
    recognition.onerror = unavailable;
    recognition.start();
  } catch { unavailable(); }
}

async function toggleRecording() {
  if (busy) return;
  if (activeRecording) {
    stopRecording();
    return;
  }
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) {
    toast('此浏览器不支持录音，请在支持麦克风的浏览器中打开。');
    return;
  }

  busy = true;
  $('record').disabled = true;
  stopSpeech();
  clearAudio();
  const session = {sentence:current, started:Date.now(), chunks:[]};
  recordingSession = session;
  setRecordingStatus('正在请求麦克风权限…');
  try {
    session.stream = await navigator.mediaDevices.getUserMedia({audio:true});
    if (recordingSession !== session) {
      closeRecordingInput(session);
      return;
    }
    const options = appleMobileRecording && MediaRecorder.isTypeSupported?.('audio/mp4')
      ? {mimeType:'audio/mp4'} : undefined;
    const recorder = new MediaRecorder(session.stream, options);
    session.recorder = recorder;
    recorder.ondataavailable = event => { if (event.data.size) session.chunks.push(event.data); };
    recorder.onstop = () => finishRecording(session);
    recorder.onerror = () => resetRecording(session, '录音中断，请重试。');
    recorder.start();
    activeRecording = true;
    busy = false;
    $('record').disabled = false;
    $('record').textContent = '■ 结束录音';
    $('transcript').value = '';
    $('feedback').replaceChildren();
    setRecordingStatus('正在录音… 完成后点击「结束录音」。');
    startRecordingRecognition(session);
  } catch (error) {
    const message = error.name === 'NotAllowedError'
      ? '未能启用麦克风。请检查此网站的麦克风权限，再重新录音。'
      : '无法开始录音。请确认麦克风可用，再重试。';
    resetRecording(session, message);
  }
}

function stopRecording() {
  const session = recordingSession;
  if (!activeRecording || !session) return;
  activeRecording = false;
  busy = true;
  $('record').disabled = true;
  setRecordingStatus('正在结束录音…');
  if (session.recorder.state !== 'inactive') session.recorder.stop();
}
$('record').onclick=toggleRecording;$('model').onclick=()=>{if(activeRecording){toast('请先结束录音再播放示范。');return}speak(current.en)};$('check').onclick=check;$('listenAll').onclick=()=>{if(activeRecording){toast('请先结束录音。');return}if(!('speechSynthesis'in window)){toast('此浏览器不支持示范朗读。');return}speak(practiceSentences().map(s=>s.en))};$('stopAll').onclick=()=>stopSpeech();$('complete').onclick = () => {
  const firstToday = markPracticed(current.id);
  if (!state.done.includes(current.id)) {
    state.done.push(current.id);
    log('完成句子 · ' + current.clause);
  } else {
    save();
  }
  $('complete').textContent = '✓ 本句已完成';
  toast(firstToday ? '今天的练习已记录，做得好！' : '学习进度已保存');
};

function nextUnpracticedSentence() {
  const practiced = new Set(state.practiced);
  return sentences.find(sentence => !practiced.has(sentence.id));
}

function renderHomeRecommendation() {
  const next = nextUnpracticedSentence();
  const excerpt = $('homeExcerptText');
  $('homeExcerptRef').textContent = next ? 'ICH E6(R3) · ' + next.title : 'ICH E6(R3)';
  excerpt.textContent = next?.en || '';
  excerpt.hidden = !next;
  $('tryHomeSentence').hidden = !next;
  $('homeCourseComplete').hidden = Boolean(next);
  $('homeStart').textContent = !next ? '按章节复习 →' : state.practiced.length ? '继续朗读 →' : '开始朗读 →';
}

function showStudyView(view) {
  document.querySelectorAll('.view').forEach(section => { section.hidden = section.id !== view; });
  document.querySelectorAll('[data-view]').forEach(item => {
    const selected = item.dataset.view === view;
    item.classList.toggle('active', selected);
    if (selected) item.setAttribute('aria-current', 'page');
    else item.removeAttribute('aria-current');
  });
  $('lessonIntro').hidden = view !== 'read';
  $('studyStats').hidden = view === 'home';
  if (view === 'home') {
    renderHomeEncouragement();
    renderHomeRecommendation();
  }
  if (view === 'words') renderSavedWords();
  if (view === 'tasks') renderTasks();
}

function navigateStudyView(view) {
  showStudyView(view);
  window.scrollTo(0, 0);
  $(view).querySelector('h1, h2').focus({preventScroll:true});
}

document.querySelectorAll('[data-view], [data-study-open]').forEach(item => {
  item.onclick = event => {
    if (item.matches('a') && (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey)) return;
    event.preventDefault();
    navigateStudyView(item.dataset.view || item.dataset.studyOpen);
  };
});
const openHomeRecommendation = () => {
  const next = nextUnpracticedSentence();
  if (next) openReadingTask(next.chapter, next);
  else navigateStudyView('read');
};
$('homeStart').onclick = $('tryHomeSentence').onclick = openHomeRecommendation;
renderHomeRecommendation();
window.addEventListener('pagehide', () => {
  recognitionPreparationController?.abort();
  transcriptionController?.abort();
  const session = recordingSession;
  if (session) {
    if (session.recorder?.state === 'recording') session.recorder.stop();
    clearAudio();
    resetRecording(session, session.recorder ? '录音已中断，可以重新录制。' : '录音保留在本次页面中，可回放或下载。');
  }
  stopSpeech();
});
selectSentence(current);
stats();
