// Accounts and saved progress, with Neon Auth (sign up / sign in) and the Neon Data API.
// Playing works without an account too; progress then only lasts for this visit.
// The Neon client is big, so it is only loaded when the page has drawn.
import { MAX_LEVEL } from './level.js?v=20261223132021';

const AUTH_URL = 'https://ep-falling-truth-bhxs20c0.neonauth.c-10.eu-central-1.aws.neon.tech/neondb/auth';
const DATA_URL = 'https://ep-falling-truth-bhxs20c0.apirest.c-10.eu-central-1.aws.neon.tech/neondb/rest/v1';
const GUEST_KEY = 'homealone.maxLevel'; // a guest's progress, for this visit only

let client = null;
async function neon() {
  if (!client) {
    const { createClient } = await import('../vendor/neon.js');
    // allowAnonymous: guests get a short-lived token, so they can read the leaderboard too
    client = createClient({ auth: { url: AUTH_URL, allowAnonymous: true }, dataApi: { url: DATA_URL } });
  }
  return client;
}

export const state = { user: null, maxLevel: Number(sessionStorage.getItem(GUEST_KEY)) || 1, ready: false };

const err = (e, fallback) => {
  const m = (e && (e.message || e.error?.message)) || '';
  if (/already exists|already registered|exists/i.test(m)) return 'Er bestaat al een account met dit e-mailadres. Log in.';
  if (/invalid email or password|invalid credentials|invalid password|user not found/i.test(m)) return 'E-mailadres of wachtwoord klopt niet.';
  if (/password.*(short|least)/i.test(m)) return 'Het wachtwoord moet minstens 8 tekens hebben.';
  if (/invalid email/i.test(m)) return 'Dit e-mailadres klopt niet.';
  if (/fetch|network/i.test(m)) return 'Geen verbinding. Probeer het zo nog eens.';
  return m || fallback;
};

async function loadProgress() {
  const c = await neon();
  const { data, error } = await c.from('progress').select('max_level').eq('user_id', state.user.id).maybeSingle();
  if (error) throw error;
  // progress made as a guest before logging in counts too
  const guest = Number(sessionStorage.getItem(GUEST_KEY)) || 1;
  state.maxLevel = Math.max(data?.max_level || 1, guest);
  if (state.maxLevel > (data?.max_level || 1)) await save(state.maxLevel);
  // admins may play every level without unlocking it (nothing is saved for that)
  state.admin = await amAdmin();
  if (state.admin) state.maxLevel = MAX_LEVEL;
}

async function save(level) {
  const c = await neon();
  const { error } = await c.from('progress').upsert({ user_id: state.user.id, max_level: level, updated_at: new Date().toISOString() }, { onConflict: 'user_id' });
  if (error) throw error;
}

// Who is logged in, and how far did they get?
export async function init() {
  try {
    const c = await neon();
    const { data } = await c.auth.getSession();
    state.user = data?.user || null;
    if (state.user) await loadProgress();
  } catch (e) {
    console.warn('account', e);
  }
  state.ready = true;
  return state;
}

export async function signUp(name, email, password) {
  const c = await neon();
  const { data, error } = await c.auth.signUp.email({ name, email, password });
  if (error) throw new Error(err(error, 'Registreren lukte niet.'));
  state.user = data?.user || (await c.auth.getSession()).data?.user || null;
  if (!state.user) throw new Error('Registreren lukte niet.');
  await loadProgress().catch(() => {});
  return state;
}

export async function signIn(email, password) {
  const c = await neon();
  const { data, error } = await c.auth.signIn.email({ email, password });
  if (error) throw new Error(err(error, 'Inloggen lukte niet.'));
  state.user = data?.user || (await c.auth.getSession()).data?.user || null;
  if (!state.user) throw new Error('Inloggen lukte niet.');
  await loadProgress().catch(() => {});
  return state;
}

export async function signOut() {
  const c = await neon();
  await c.auth.signOut().catch(() => {});
  state.user = null;
  state.admin = false;
  state.maxLevel = Number(sessionStorage.getItem(GUEST_KEY)) || 1;
}

// A level was won: the next one opens (saved in the account when logged in).
export async function levelWon(level) {
  const next = Math.min(MAX_LEVEL, level + 1);
  if (next <= state.maxLevel) return false;
  state.maxLevel = next;
  sessionStorage.setItem(GUEST_KEY, String(next));
  if (state.user) await save(next).catch(e => console.warn('save', e));
  return true;
}

// Scores. The server works the score out again from the game's numbers (and caps them),
// so the leaderboard holds the server's score, not whatever the page claims.
export async function submitScore(level, stats) {
  if (!state.user) return null;
  const c = await neon();
  const { data, error } = await c.rpc('submit_score', { p_level: level, p_stats: stats });
  if (error) throw error;
  return data; // { score, best, record }
}

// Top 10 for a level, plus your own best when you are logged in and not in the top 10.
export async function leaderboard(level) {
  const c = await neon();
  const { data, error } = await c.rpc('leaderboard', { p_level: level });
  if (error) throw error;
  return data || [];
}

// ---------- admins and the music every player hears ----------
// Admins are listed in the admins table in Neon. Their upload is stored in the database in pieces
// (music + music_chunks) and every player's browser downloads it once and keeps it.
export async function amAdmin() {
  if (!state.user) return false;
  const c = await neon();
  const { data, error } = await c.rpc('am_admin');
  if (error) { console.warn('admin', error); return false; }
  return data === true;
}

export async function musicInfo() {
  const c = await neon();
  const { data, error } = await c.rpc('music_info');
  if (error) throw error;
  return (Array.isArray(data) ? data[0] : data) || null; // { id, name, mime, size, chunks }
}

const b64ToBytes = b64 => Uint8Array.from(atob(b64), ch => ch.charCodeAt(0));
function bytesToB64(bytes) {
  let s = '';
  for (let i = 0; i < bytes.length; i += 0x8000) s += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
  return btoa(s);
}

export async function downloadMusic(info) {
  const c = await neon();
  const parts = [];
  for (let i = 0; i < info.chunks; i++) {
    const { data, error } = await c.rpc('music_get', { p_id: info.id, p_idx: i });
    if (error || typeof data !== 'string') throw error || new Error('missing piece');
    parts.push(b64ToBytes(data));
  }
  return new Blob(parts, { type: info.mime });
}

const CHUNK = 700 * 1024; // bytes per piece (about 0.9 MB once encoded)
export async function uploadMusic(file, onProgress = () => {}) {
  if (!file.type.startsWith('audio/')) throw new Error('Kies een muziekbestand (bijvoorbeeld een mp3).');
  if (file.size > 20e6) throw new Error('Dit bestand is te groot. Kies een liedje kleiner dan 20 MB.');
  const c = await neon();
  const bytes = new Uint8Array(await file.arrayBuffer());
  const chunks = Math.max(1, Math.ceil(bytes.length / CHUNK));
  const begin = await c.rpc('music_begin', { p_name: file.name, p_mime: file.type, p_size: bytes.length, p_chunks: chunks });
  if (begin.error) throw new Error(begin.error.message?.includes('not admin') ? 'Je bent geen admin.' : 'Uploaden lukte niet.');
  const id = begin.data;
  for (let i = 0; i < chunks; i++) {
    const { error } = await c.rpc('music_chunk', { p_id: id, p_idx: i, p_data: bytesToB64(bytes.subarray(i * CHUNK, (i + 1) * CHUNK)) });
    if (error) throw new Error('Uploaden lukte niet. Probeer het nog eens.');
    onProgress((i + 1) / chunks);
  }
  const { error } = await c.rpc('music_finish', { p_id: id });
  if (error) throw new Error('Uploaden lukte niet. Probeer het nog eens.');
  return id;
}

export async function clearMusic() {
  const c = await neon();
  const { error } = await c.rpc('music_clear');
  if (error) throw new Error('Verwijderen lukte niet.');
}

// ---------- the admin page: every account, and who is an admin ----------
// Both rpcs check in the database that the caller is an admin.
export async function adminUsers() {
  const c = await neon();
  const { data, error } = await c.rpc('admin_users');
  if (error) throw new Error(error.message || 'Laden lukte niet.');
  return data || [];
}
export async function setAdmin(userId, on) {
  const c = await neon();
  const { error } = await c.rpc('set_admin', { p_user: userId, p_on: on });
  if (error) throw new Error(/not yourself/.test(error.message) ? 'Je kunt jezelf niet als admin weghalen.' : error.message || 'Dat lukte niet.');
}
