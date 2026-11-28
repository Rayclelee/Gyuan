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
  renderHomeEncouragement();
  renderHomeRecommendation();
  if (!$('tasks').hidden) renderTasks();
  $('complete').textContent = state.done.includes(current.id) ? '✓ 本句已完成' : '✓ 标记本句已完成';
}

function setSyncMessage(message) {
  const status = $('syncMessage');
  status.hidden = false;
  status.textContent = message;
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

async function openSyncAccount(focusSync = false) {
  setSyncMessage('正在读取云端学习记录…');
  if (focusSync) {
    showStudyView('home');
    $('syncTitle').focus({preventScroll:true});
    $('syncTitle').scrollIntoView({block:'start'});
  }
  try {
    const remote = await syncRequest();
    const local = snapshotProgress(state);
    state.attempts = 0;
    state.logs = [];
    replaceProgress(remote.data);
    serverState = remote;
    profile = {id:remote.id, email:remote.email, local};
    resumeSetting(true);
    $('guestBackup').hidden = true;
    $('syncLogin').hidden = true;
    $('syncImport').hidden = !syncFields.some(key => local[key].length) && !local.savedWords.length;
    $('syncRetry').hidden = false;
    $('syncExit').hidden = false;
    $('count').nextElementSibling.textContent = '本次打开练习';
    setSyncMessage('已登录 ' + profile.email + '。云端记录已载入。');
    refreshProgressViews();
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

const backupFormat = 'ich-gcp-study-records';
const backupVersion = 1;
const backupFile = $('backupFile');

function showBackupMessage(message, isError = false) {
  const status = $('backupMessage');
  status.dataset.error = String(isError);
  status.hidden = false;
  status.textContent = message;
}

function readStudyBackup(contents) {
  const backup = JSON.parse(contents);
  const data = backup?.data;
  const validId = id => typeof id === 'string' && /^[a-z0-9.-]{1,90}$/i.test(id);
  const validDate = day => {
    if (typeof day !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(day)) return false;
    const date = new Date(day + 'T00:00:00Z');
    return Number.isFinite(+date) && studyDateKey(date) === day;
  };
  if (backup?.format !== backupFormat || backup.version !== backupVersion || !data ||
      !Array.isArray(data.practiced) || !data.practiced.every(validId) ||
      !Array.isArray(data.done) || !data.done.every(validId) ||
      !Array.isArray(data.studyCheckins) || !data.studyCheckins.every(validDate) ||
      !Array.isArray(data.savedWords) || !data.savedWords.every(entry =>
        typeof entry?.word === 'string' && entry.word.length <= 120 &&
        /^[a-z]+(?:['’-][a-z]+)*$/.test(entry.word) && validId(entry.sentenceId))) {
    throw Error('Invalid study backup');
  }
  return data;
}

function mergeStudyBackup(local, backup) {
  const practiced = [...new Set([...local.practiced, ...backup.practiced, ...backup.done])];
  const done = [...new Set([...local.done, ...backup.done])];
  const studyCheckins = [...new Set([...local.studyCheckins, ...backup.studyCheckins])].sort();
  const words = new Map(local.savedWords.map(entry => [entry.word, entry]));
  for (const {word, sentenceId} of backup.savedWords) {
    if (!words.has(word)) words.set(word, {word, sentenceId});
  }
  return {practiced, done, studyCheckins, savedWords: [...words.values()]};
}

$('backupDownload').onclick = () => {
  if (profile) return;
  const data = snapshotProgress(state);
  const backup = {format:backupFormat, version:backupVersion, data};
  const file = new Blob([JSON.stringify(backup, null, 2)], {type:'application/json'});
  const url = URL.createObjectURL(file);
  const link = el('a');
  link.href = url;
  link.download = 'ICH-GCP-学习记录-' + studyDateKey(studyDate()) + '.json';
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  showBackupMessage('下载已发起，请在浏览器的下载列表中查看备份文件。');
};

$('backupImport').onclick = () => backupFile.click();
backupFile.onchange = async () => {
  const file = backupFile.files[0];
  backupFile.value = '';
  if (!file || profile) return;

  let backup;
  try {
    if (file.size > 2_000_000) throw Error('Backup too large');
    backup = readStudyBackup(await file.text());
  } catch {
    showBackupMessage('无法导入。请选择由本站下载的学习记录备份文件。', true);
    return;
  }
  if (profile) return;

  const merged = mergeStudyBackup(snapshotProgress(state), backup);
  try {
    localStorage.setItem('gcp-studio-v1', JSON.stringify({...state, ...merged}));
  } catch {
    showBackupMessage('当前浏览器无法保存记录。请保留备份文件，解除浏览器的存储限制后再试。', true);
    return;
  }
  replaceProgress(merged);
  refreshProgressViews();
  showBackupMessage('导入成功。练习进度、学习日期和个人词库已合并到当前浏览器。');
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
