const prefix = '/ich-gcp/sync/';
const maxSize = 100_000;
const jsonHeaders = {'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff'};
const emptyProgress = () => ({practiced: [], done: [], studyCheckins: [], savedWords: []});
const respond = (body, status = 200) => Response.json(body, {status, headers: jsonHeaders});
let jwksCache;

function decodeBase64(value) {
  return Uint8Array.from(atob(value.replaceAll('-', '+').replaceAll('_', '/')), c => c.charCodeAt(0));
}

function readClaims(value) {
  return JSON.parse(new TextDecoder().decode(decodeBase64(value)));
}

export async function accessIdentity(token, issuer, audience, fetchKeys = fetch) {
  if (!token || token.length > 8192) return null;
  try {
    const parts = token.split('.');
    if (parts.length !== 3) return null;
    const [encodedHeader, encodedClaims, encodedSignature] = parts;
    const header = readClaims(encodedHeader);
    const claims = readClaims(encodedClaims);
    const now = Math.floor(Date.now() / 1000);
    if (header.alg !== 'RS256' || typeof header.kid !== 'string' ||
        claims.iss !== issuer || !Array.isArray(claims.aud) || !claims.aud.includes(audience) ||
        !Number.isFinite(claims.exp) || claims.exp <= now ||
        (claims.nbf !== undefined && (!Number.isFinite(claims.nbf) || claims.nbf > now)) ||
        typeof claims.sub !== 'string' || !claims.sub || claims.sub.length > 150 ||
        typeof claims.email !== 'string' || !claims.email || claims.email.length > 254) return null;
    if (!jwksCache || jwksCache.issuer !== issuer || jwksCache.expires < Date.now()) {
      const response = await fetchKeys(issuer + '/cdn-cgi/access/certs');
      if (!response.ok) return null;
      jwksCache = {issuer, expires: Date.now() + 300_000, keys: (await response.json()).keys};
    }
    const jwk = jwksCache.keys.find(key => key.kid === header.kid && key.kty === 'RSA');
    if (!jwk) return null;
    const algorithm = {name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256'};
    const key = await crypto.subtle.importKey('jwk', jwk, algorithm, false, ['verify']);
    const valid = await crypto.subtle.verify(algorithm, key, decodeBase64(encodedSignature),
      new TextEncoder().encode(encodedHeader + '.' + encodedClaims));
    return valid ? {id: claims.sub, email: claims.email} : null;
  } catch {
    return null;
  }
}

const sentenceId = value => typeof value === 'string' && /^[a-z0-9.-]{1,90}$/i.test(value);
const wordText = value => typeof value === 'string' && /^[a-z]+(?:['’-][a-z]+)*$/.test(value) && value.length <= 120;
const validDay = value => {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const day = new Date(value + 'T00:00:00Z');
  return !Number.isNaN(+day) && day.toISOString().slice(0, 10) === value &&
    day.getUTCDay() >= 1 && day.getUTCDay() <= 5;
};

function mergeItems(values, incoming, valid, limit) {
  if (!Array.isArray(incoming) || incoming.length > limit || !incoming.every(valid)) throw Error('Invalid list');
  const merged = [...new Set([...values, ...incoming])];
  if (merged.length > limit) throw Error('List limit');
  return merged;
}

export function applyProgressPatch(existing, patch) {
  if (!patch || typeof patch !== 'object' || !Array.isArray(patch.addWords) || !Array.isArray(patch.removeWords) ||
      patch.addWords.length > 5000 || patch.removeWords.length > 5000 ||
      !patch.addWords.every(e => e && wordText(e.word) && sentenceId(e.sentenceId)) ||
      !patch.removeWords.every(wordText)) throw Error('Invalid patch');
  const words = new Map(existing.savedWords.map(e => [e.word, e]));
  for (const word of patch.removeWords) words.delete(word);
  for (const {word, sentenceId} of patch.addWords) words.set(word, {word, sentenceId});
  if (words.size > 5000) throw Error('Word limit');
  return {
    practiced: mergeItems(existing.practiced, patch.practiced, sentenceId, 4000),
    done: mergeItems(existing.done, patch.done, sentenceId, 4000),
    studyCheckins: mergeItems(existing.studyCheckins, patch.studyCheckins, validDay, 10000).sort(),
    savedWords: [...words.values()],
  };
}

async function loadProgress(db, id) {
  const row = await db.prepare('SELECT revision, payload FROM progress WHERE account_id = ?').bind(id).first();
  return row ? {revision: row.revision, data: JSON.parse(row.payload)} : {revision: 0, data: emptyProgress()};
}

async function readLimitedJson(request) {
  const reader = request.body?.getReader();
  if (!reader) throw Error('Missing body');
  const decoder = new TextDecoder();
  let size = 0, raw = '';
  while (true) {
    const {value, done} = await reader.read();
    if (done) return JSON.parse(raw + decoder.decode());
    size += value.byteLength;
    if (size > maxSize) {
      await reader.cancel();
      throw Error('Payload too large');
    }
    raw += decoder.decode(value, {stream: true});
  }
}

export default {
  async fetch(request, env) {
    const url = new URL(request.url);
    if (!url.pathname.startsWith(prefix)) return env.ASSETS.fetch(request);
    if (!env.STUDY_DB || !/^https:\/\/[a-z0-9-]+\.cloudflareaccess\.com$/.test(env.ACCESS_ISSUER || '') ||
        !env.ACCESS_AUDIENCE || url.origin !== env.SYNC_ORIGIN) return respond({error:'Sync unavailable'},503);
    const action = url.pathname.slice(prefix.length);
    if (!['login','progress'].includes(action)) return respond({error:'Not found'},404);
    const token = request.headers.get('Cf-Access-Jwt-Assertion');
    const identity = await accessIdentity(token, env.ACCESS_ISSUER, env.ACCESS_AUDIENCE);
    if (!identity) return respond({error:'Sign-in required'},401);
    if (action === 'login' && request.method === 'GET') {
      return new Response(null, {status:303, headers:{...jsonHeaders, Location:'/ich-gcp/?sync=resume'}});
    }
    if (action !== 'progress' || !['GET','POST'].includes(request.method)) return respond({error:'Method not allowed'},405);
    try {
      const current = await loadProgress(env.STUDY_DB, identity.id);
      if (request.method === 'GET') return respond({...current, ...identity});
      if (request.headers.get('Origin') !== url.origin ||
          request.headers.get('Content-Type')?.split(';')[0] !== 'application/json') {
        return respond({error:'Invalid origin or content type'},403);
      }
      let input, value;
      try {
        input = await readLimitedJson(request);
        if (input.accountId !== identity.id) return respond({error:'Account changed'},403);
        if (input.revision !== current.revision) return respond({...current,conflict:true},409);
        value = applyProgressPatch(current.data, input.patch);
        if (new TextEncoder().encode(JSON.stringify(value)).length > maxSize) throw Error('Progress too large');
      } catch {
        return respond({error:'Invalid progress update'},400);
      }
      const updated = await env.STUDY_DB.prepare(
        'INSERT INTO progress (account_id, revision, payload) VALUES (?, 1, ?) ' +
        'ON CONFLICT(account_id) DO UPDATE SET revision = revision + 1, payload = excluded.payload WHERE revision = ?',
      ).bind(identity.id, JSON.stringify(value), current.revision).run();
      if (!updated.meta.changes) return respond({...await loadProgress(env.STUDY_DB, identity.id),conflict:true},409);
      return respond({revision:current.revision+1,data:value});
    } catch {
      return respond({error:'Sync temporarily unavailable'},503);
    }
  }
};
