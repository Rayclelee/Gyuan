'use strict';

const syncFields = ['practiced','done','studyCheckins'];
const syncPath = '/ich-gcp/sync/';
const syncResumeKey = 'gcp-studio-sync-resume';
let profile = null;
let serverState = null;
let inFlight = false;
let syncTimer;
let syncFailed = false;

function snapshotProgress(source) {
  return {
    ...Object.fromEntries(syncFields.map(key => [key, [...(source[key] || [])]])),
    savedWords: (source.savedWords || []).map(({word, sentenceId}) => ({word,sentenceId})),
  };
}
function buildProgressPatch(before, after) {
  const patch = {};
  for (const field of syncFields) {
    const prior = new Set(before[field]);
    patch[field] = after[field].filter(id => !prior.has(id));
  }
  const oldWords = new Map(before.savedWords.map(item => [item.word,item.sentenceId]));
  const newWords = new Set(after.savedWords.map(item => item.word));
  patch.addWords = after.savedWords.filter(item => oldWords.get(item.word) !== item.sentenceId);
  patch.removeWords = [...oldWords.keys()].filter(word => !newWords.has(word));
  return patch;
}
function rebaseProgress(remote, patch) {
  const words = new Map(remote.savedWords.map(item => [item.word,item]));
  for (const word of patch.removeWords) words.delete(word);
  for (const entry of patch.addWords) words.set(entry.word,entry);
  return {
    ...Object.fromEntries(syncFields.map(key => [key,[...new Set([...remote[key],...patch[key]])]])),
    savedWords: [...words.values()],
  };
}
function hasChanges(patch) {
  return Object.values(patch).some(values => values.length);
}
function replaceProgress(next) {
  for (const key of syncFields) state[key].splice(0,state[key].length,...next[key]);
  wordLibrary.splice(0,wordLibrary.length,...next.savedWords);
}
function refreshProgressViews() {
  stats();
  updatePracticeColors();
  updateWorkspaceStatus();
  renderSavedWords();
  if (!$('tasks').hidden) renderTasks();
  $('complete').textContent = state.done.includes(current.id) ? '✓ 本句已完成' : '✓ 标记本句已完成';
}

function setSyncMessage(message) {
  $('syncMessage').textContent = message;
}
function resumeSetting(enabled) {
  try {
    if (enabled !== undefined) {
      if (enabled) sessionStorage.setItem(syncResumeKey,'1');
      else sessionStorage.removeItem(syncResumeKey);
    }
    return sessionStorage.getItem(syncResumeKey) === '1';
  } catch { return false; }
}

async function syncRequest(options = {}) {
  const response = await fetch(syncPath + 'progress', {
    ...options, cache:'no-store', credentials:'same-origin', redirect:'manual',
  });
  if (response.type === 'opaqueredirect' || response.status === 401 || response.status === 403) {
    const error = new Error('Session expired');
    error.expired = true;
    throw error;
  }
  if (!(response.ok || response.status === 409) ||
      !response.headers.get('Content-Type')?.includes('application/json')) throw Error('Sync unavailable');
  return response.json();
}

async function openSyncAccount(showTasks = false) {
  setSyncMessage('正在读取云端学习记录…');
  try {
    const remote = await syncRequest();
    const local = snapshotProgress(state);
    state.attempts = 0;
    state.logs = [];
    replaceProgress(remote.data);
    serverState = remote;
    profile = {id:remote.id, email:remote.email, local};
    resumeSetting(true);
    $('syncLogin').hidden = true;
    $('syncImport').hidden = !syncFields.some(key => local[key].length) && !local.savedWords.length;
    $('syncRetry').hidden = false;
    $('syncExit').hidden = false;
    $('count').nextElementSibling.textContent = '本次打开练习';
    setSyncMessage('已登录 ' + profile.email + '。云端记录已载入。');
    refreshProgressViews();
    if (showTasks) showStudyView('tasks');
  } catch (error) {
    resumeSetting(false);
    setSyncMessage(error.expired ? '登录已失效，请重新登录。' : '同步暂不可用，可以继续在本机学习。');
  }
}
async function flushProgress(forceRefresh = false) {
  if (!profile || inFlight) return;
  const captured = snapshotProgress(state);
  const patch = buildProgressPatch(serverState.data,captured);
  if (!hasChanges(patch) && !syncFailed && !forceRefresh) return;
  inFlight = true;
  syncFailed = false;
  setSyncMessage('正在同步…');
  try {
    if (hasChanges(patch)) {
      let revision = serverState.revision;
      for (let attempt = 0; attempt < 5; attempt++) {
        const remote = await syncRequest({
          method:'POST', headers:{'Content-Type':'application/json'}, body:JSON.stringify({revision,patch,accountId:profile.id}),
        });
        if (!remote.conflict) {
          serverState = remote;
          const editsDuringUpload = buildProgressPatch(captured,snapshotProgress(state));
          replaceProgress(rebaseProgress(remote.data,editsDuringUpload));
          refreshProgressViews();
          break;
        }
        revision = remote.revision;
        if (attempt === 4) throw Error('Concurrent updates');
      }
    } else {
      const remote = await syncRequest();
      if (remote.id !== profile.id) throw Error('Account changed');
      serverState = remote;
      replaceProgress(rebaseProgress(remote.data, buildProgressPatch(captured,snapshotProgress(state))));
      refreshProgressViews();
    }
    $('syncLogin').hidden = true;
    $('syncRetry').textContent = '立即同步';
    setSyncMessage('✓ 已同步到 ' + profile.email);
  } catch (error) {
    syncFailed = true;
    $('syncRetry').textContent = '重试同步';
    if (error.expired) {
      $('syncLogin').hidden = false;
      $('syncLogin').target = '_blank';
      $('syncLogin').rel = 'noopener';
    }
    setSyncMessage(error.expired ? '登录已失效，本次改动尚未同步。请保留此页，重新登录后点击「重试同步」。'
      : '同步失败，本次改动仍在页面中。请保留此页并重试同步。');
  } finally {
    inFlight = false;
    if (!syncFailed && hasChanges(buildProgressPatch(serverState.data,snapshotProgress(state)))) scheduleSync();
  }
}
function scheduleSync() {
  if (!profile) return false;
  clearTimeout(syncTimer);
  syncTimer = setTimeout(flushProgress,300);
  return true;
}

$('syncImport').onclick = () => {
  const blank = {practiced:[],done:[],studyCheckins:[],savedWords:[]};
  const local = profile.local;
  const patch = buildProgressPatch(blank,local);
  const currentWords = new Set(wordLibrary.map(entry => entry.word));
  patch.addWords = patch.addWords.filter(entry => !currentWords.has(entry.word));
  replaceProgress(rebaseProgress(snapshotProgress(state),patch));
  $('syncImport').hidden = true;
  refreshProgressViews();
  scheduleSync();
};
$('syncRetry').onclick = () => flushProgress(true);
$('syncExit').onclick = () => {
  if (inFlight || hasChanges(buildProgressPatch(serverState.data,snapshotProgress(state)))) {
    setSyncMessage('还有未同步的改动。请先同步，再退出云端模式。');
    return;
  }
  resumeSetting(false);
  location.assign('/cdn-cgi/access/logout');
};
window.addEventListener('online', () => { if (profile && syncFailed) flushProgress(); });
window.addEventListener('beforeunload', event => {
  if (profile && (inFlight || hasChanges(buildProgressPatch(serverState.data,snapshotProgress(state))))) {
    event.preventDefault();
    event.returnValue = '';
  }
});

const resumeUrl = new URL(location.href);
if (resumeUrl.searchParams.get('sync') === 'resume') {
  resumeUrl.searchParams.delete('sync');
  history.replaceState(null,'',resumeUrl);
  openSyncAccount(true);
} else if (resumeSetting()) {
  openSyncAccount();
}
