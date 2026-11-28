'use strict';

let guideTranslator;
const translationCache = new Map();

function guideTranslation(parent, label, chinese, english) {
  const result = disclosure(parent, label, chinese || '', 'translation');
  if (chinese) return result;

  const message = result.content.firstElementChild;
  const fallback = el('a', 'text-btn', '用 Google 翻译查看');
  const url = new URL('https://translate.google.com/');
  url.search = new URLSearchParams({sl:'en', tl:'zh-CN', text:english, op:'translate'});
  fallback.href = url.href;
  fallback.target = '_blank';
  fallback.rel = 'noopener noreferrer';
  const toggle = result.b.onclick;
  result.b.onclick = async () => {
    toggle();
    if (result.content.hidden || message.dataset.started) return;
    message.dataset.started = 'true';
    if (translationCache.has(english)) {
      message.textContent = translationCache.get(english);
      return;
    }
    message.textContent = '正在加载机器学习译文…';
    try {
      if (!window.Translator) throw Error('Translator unavailable');
      guideTranslator ||= Translator.create({sourceLanguage:'en', targetLanguage:'zh'});
      const translator = await guideTranslator;
      const translation = await translator.translate(english);
      translationCache.set(english, translation);
      message.textContent = translation;
    } catch {
      guideTranslator = undefined;
      message.textContent = '当前浏览器无法在页面内生成译文。';
      message.append(' ', fallback);
    }
  };
  return result;
}
