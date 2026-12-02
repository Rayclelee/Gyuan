'use strict';

const lessonGlossary = {
  roles:'角色', responsibilities:'职责', clinical:'临床的', trials:'试验',
  clear:'明确的', documented:'记录在案', appropriately:'适当地', sponsor:'申办者',
  transfer:'转移', investigator:'研究者', tasks:'任务', duties:'职责', functions:'职能',
  hereafter:'下文；此后', referred:'指称；称为', activities:'活动', overall:'总体的',
  responsibility:'责任', respective:'各自的', agreements:'协议', clearly:'明确地',
  define:'界定', providers:'提供方', service:'服务', transferred:'已转移', delegated:'已委派',
  conduct:'实施；开展', including:'包括', quality:'质量', data:'数据', resides:'归于；由……承担',
  respectively:'分别', maintain:'保持；维持', appropriate:'适当的',
  investigational:'试验用的', products:'产品；此处指试验用药品', product:'产品；此处指试验用药品',
  manufactured:'生产；制造', accordance:'一致；符合（in accordance with：按照）',
  good:'良好的；符合要求的', manufacturing:'生产；制造',
  practice:'规范；实践', gmp:'药品生产质量管理规范', standards:'标准',
  managed:'管理', specifications:'质量标准；规格', trial:'试验', protocol:'试验方案',
  measures:'措施', place:'位置（in place：已落实）', ensure:'确保', provided:'提供',
  participants:'参与者', retains:'保持', used:'使用', relevant:'相关的', documents:'文件',
  should:'应当', may:'可以', and:'和；并且', or:'或', but:'但是', as:'作为',
  in:'在……中', of:'……的', to:'向；用于引出不定式', for:'对于；用于',
  with:'与；同', the:'定冠词，指特定的人或事物', a:'不定冠词，指一个或某个',
  be:'是；也用于构成被动语态', they:'他们；此处指申办者和研究者',
  their:'他们的；各方的', its:'它的', that:'引出后面的从句', where:'在……情况下',
  have:'助动词，与过去分词构成完成时', been:'be 的过去分词',
  gcp:'药物临床试验质量管理规范', international:'国际的', ethical:'伦理的；合乎伦理的',
  scientific:'科学的', standard:'标准；规范', involve:'涉及；包括', human:'人的；人类的',
  objective:'目的；目标',
};
for (const [word, , meaning] of vocabulary) lessonGlossary[word] = meaning;

// British English IPA, with the pronunciation used in the lesson context.
const lessonPronunciations = {
  a:'ə', accordance:'əˈkɔːdəns', activities:'ækˈtɪvətiz', agreements:'əˈɡriːmənts',
  and:'ænd', appropriate:'əˈprəʊpriət', appropriately:'əˈprəʊpriətli', as:'æz',
  be:'biː', been:'biːn', but:'bʌt', clear:'klɪə', clearly:'ˈklɪəli', clinical:'ˈklɪnɪkəl',
  conduct:'ˈkɒndʌkt', data:'ˈdeɪtə', define:'dɪˈfaɪn', delegated:'ˈdelɪɡeɪtɪd',
  documented:'ˈdɒkjʊmentɪd', documents:'ˈdɒkjʊmənts', duties:'ˈdjuːtiz',
  ensure:'ɪnˈʃʊə', for:'fɔː', functions:'ˈfʌŋkʃənz', gmp:'ˌdʒiː em ˈpiː', good:'ɡʊd',
  have:'hæv', hereafter:'ˌhɪərˈɑːftə', in:'ɪn', including:'ɪnˈkluːdɪŋ',
  investigational:'ɪnˌvestɪˈɡeɪʃənəl', investigator:'ɪnˈvestɪɡeɪtə', its:'ɪts',
  maintain:'meɪnˈteɪn', managed:'ˈmænɪdʒd', manufactured:'ˌmænjʊˈfæktʃəd',
  manufacturing:'ˌmænjʊˈfæktʃərɪŋ', may:'meɪ', measures:'ˈmeʒəz', of:'ɒv', or:'ɔː',
  overall:'ˌəʊvərˈɔːl', participants:'pɑːˈtɪsɪpənts', place:'pleɪs', practice:'ˈpræktɪs',
  product:'ˈprɒdʌkt', products:'ˈprɒdʌkts', protocol:'ˈprəʊtəkɒl',
  provided:'prəˈvaɪdɪd', providers:'prəˈvaɪdəz', quality:'ˈkwɒləti',
  referred:'rɪˈfɜːd', relevant:'ˈreləvənt', resides:'rɪˈzaɪdz',
  respective:'rɪˈspektɪv', respectively:'rɪˈspektɪvli',
  responsibilities:'rɪˌspɒnsəˈbɪlətiz', responsibility:'rɪˌspɒnsəˈbɪləti',
  retains:'rɪˈteɪnz', roles:'rəʊlz', service:'ˈsɜːvɪs', should:'ʃʊd',
  specifications:'ˌspesɪfɪˈkeɪʃənz', sponsor:'ˈspɒnsə', standards:'ˈstændədz',
  tasks:'tɑːsks', that:'ðæt', the:'ðə', their:'ðeə', they:'ðeɪ', to:'tuː',
  transfer:'trænsˈfɜː', transferred:'trænsˈfɜːd', trial:'ˈtraɪəl', trials:'ˈtraɪəlz',
  used:'juːzd', where:'weə', with:'wɪð',
  gcp:'ˌdʒiː siː ˈpiː', international:'ˌɪntəˈnæʃənəl', ethical:'ˈeθɪkəl',
  scientific:'ˌsaɪənˈtɪfɪk', standard:'ˈstændəd', involve:'ɪnˈvɒlv', human:'ˈhjuːmən',
  objective:'əbˈdʒektɪv',
};
for (const [word, ipa] of vocabulary) lessonPronunciations[word] = ipa.slice(1, -1);

function wordMeaning(word) {
  return Object.hasOwn(lessonGlossary, word) ? lessonGlossary[word] : globalThis.studyDictionary?.[word]?.[0];
}

function wordPhonetics(word) {
  if (Object.hasOwn(lessonPronunciations, word)) {
    return el('p', 'phonetic', '英式 /' + lessonPronunciations[word] + '/');
  }
  const ipa = globalThis.studyDictionary?.[word]?.[1];
  return el('p', 'phonetic', ipa ? '音标 /' + ipa + '/' : '暂无音标');
}

const wordLibrary = Array.isArray(state.savedWords) ? state.savedWords : [];
state.savedWords = wordLibrary;
const lookup = $('wordLookup');

function closeWordLookup() {
  lookup.hidden = true;
}

function showWordLookup(word, sentence, anchor) {
  // Keep general vocabulary compatible with existing saved-word backups and sync.
  const entry = {word, sentenceId: sentence?.id || 'site-text'};
  const meaning = wordMeaning(word);
  const heading = el('strong', '', word);
  heading.lang = 'en';
  const saved = wordLibrary.some(entry => entry.word === word);
  const saveButton = button(saved ? '✓ 已收藏' : '收藏到个人词库', () => {
    if (!wordLibrary.some(entry => entry.word === word)) {
      wordLibrary.push(entry);
      save();
      renderSavedWords();
    }
    saveButton.textContent = '✓ 已收藏';
    saveButton.disabled = true;
  }, 'primary');
  saveButton.disabled = saved;
  lookup.replaceChildren(
    heading,
    wordPhonetics(word),
    el('p', '', meaning || '暂无中文释义'),
    button('▶ 听发音', () => speak(/^(gcp|gmp)$/.test(word) ? word.toUpperCase() : word), 'secondary'),
    saveButton,
  );
  if (!meaning || (!Object.hasOwn(lessonPronunciations, word) && !globalThis.studyDictionary?.[word]?.[1])) {
    const dictionary = el('a', 'context', '在剑桥词典查询 ↗');
    dictionary.href = 'https://dictionary.cambridge.org/dictionary/english-chinese-simplified/' + encodeURIComponent(word.replaceAll('’', "'"));
    dictionary.target = '_blank';
    dictionary.rel = 'noopener noreferrer';
    lookup.append(el('p'));
    lookup.lastElementChild.append(dictionary);
  }
  lookup.hidden = false;
  const maxX = Math.max(8, document.documentElement.clientWidth - lookup.offsetWidth - 8);
  lookup.style.left = Math.min(Math.max(8, anchor.left), maxX) + 'px';
  const below = anchor.bottom + 8;
  lookup.style.top = Math.max(8, below + lookup.offsetHeight <= window.innerHeight
    ? below : anchor.top - lookup.offsetHeight - 8) + 'px';
}

document.addEventListener('dblclick', event => {
  const target = event.target;
  if (!(target instanceof Element) || target.closest('#wordLookup, input, select')) return;
  let source = target;
  let text;
  let anchor = {left:event.clientX, top:event.clientY, bottom:event.clientY};
  if (target instanceof HTMLTextAreaElement) {
    text = target.value.slice(target.selectionStart, target.selectionEnd);
  } else {
    const selection = window.getSelection();
    if (!selection?.rangeCount || selection.isCollapsed) return;
    const range = selection.getRangeAt(0);
    const node = range.commonAncestorContainer;
    source = node instanceof Element ? node : node.parentElement;
    if (!source || (!target.contains(source) && !source.contains(target))) return;
    text = selection.toString();
    anchor = range.getBoundingClientRect();
  }
  const word = text.trim().toLowerCase();
  if (word.length > 120 || !/^[a-z]+(?:['’-][a-z]+)*$/.test(word)) return;
  const sentenceId = source.closest('[data-sentence]')?.dataset.sentence;
  const sentence = sentenceId ? sentences.find(item => item.id === sentenceId)
    : source.closest('#homeExcerptText') ? nextUnpracticedSentence()
    : source.closest('.practice') ? current : undefined;
  showWordLookup(word, sentence, anchor);
});
document.addEventListener('pointerdown', event => {
  if (!lookup.contains(event.target)) closeWordLookup();
});
document.addEventListener('keydown', event => {
  if (event.key === 'Escape') closeWordLookup();
});
window.addEventListener('scroll', closeWordLookup, {capture: true, passive: true});
window.addEventListener('resize', closeWordLookup);

function renderSavedWords() {
  const grid = $('savedWordGrid');
  grid.replaceChildren();
  if (!wordLibrary.length) {
    grid.append(el('p', 'subtle', '在本站双击英文单词，即可查释义并收藏到这里。'));
    return;
  }
  for (const {word, sentenceId} of wordLibrary) {
    const card = el('article', 'word-card');
    const heading = el('h3', '', word);
    heading.lang = 'en';
    card.append(heading, wordPhonetics(word), button('▶ 发音', () => speak(/^(gcp|gmp)$/.test(word) ? word.toUpperCase() : word)));
    disclosure(card, '中文释义', wordMeaning(word) || '暂无中文释义', 'meaning');
    const sentence = sentences.find(item => item.id === sentenceId);
    if (sentence) {
      card.dataset.sentence = sentence.id;
      card.append(el('div', 'context', 'GCP 原句 · ' + sentence.label), el('blockquote', '', sentence.en));
    }
    const actions = el('div', 'review-actions controls');
    actions.append(
      button('取消收藏', () => {
        wordLibrary.splice(wordLibrary.findIndex(entry => entry.word === word), 1);
        save();
        renderSavedWords();
      }),
    );
    card.append(actions);
    grid.append(card);
  }
}
renderSavedWords();
