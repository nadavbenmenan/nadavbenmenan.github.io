/* ליבה של "עוזר אישי": כל החישובים, בלי תלות בדפדפן.
   הדף טוען כ-window.ליבה (בדף: ל.xxx), והבדיקות ב-Node עם require.
   חלקים: עזר · זמן · base64 · הגדרות · המרכז (פרויקטים, סטטוס, הודעות, רעיונות) · סוכנים · "מחכה לך" · מה קרה · יומן · הזמנה.
   הקוד ציבורי: אין כאן שם של פרויקט פרטי, נתון אישי או אסימון. הכול מגיע מהמרכז הפרטי. */
(function (root, factory) {
  const m = factory();
  if (typeof module === 'object' && module.exports) module.exports = m;
  else root.ליבה = m;
})(typeof self !== 'undefined' ? self : this, function () {
'use strict';

/* ---------- עזר (מהתבנית) ---------- */
const SEC = 1000, MIN = 60 * SEC, HOUR = 60 * MIN, DAY = 24 * HOUR;
const pad = n => String(n).padStart(2, '0');
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
let _seq = 0;
function uid(prefix) {
  return (prefix || '') + Date.now().toString(36) + (++_seq).toString(36) + Math.random().toString(36).slice(2, 6);
}
const nowIso = ms => new Date(ms ?? Date.now()).toISOString();
const stamp = (r, at) => Object.assign({}, r, {updatedAt: nowIso(at)});
const num = v => { const n = typeof v === 'string' ? +v.replace(',', '.') : +v; return isFinite(n) ? n : null; };

/** לפי id: ה-updatedAt המאוחר מנצח. מחיקה (deleted) נשמרת 30 יום ואז נעלמת. (כמו בניהול שיגרה) */
function mergeById(a, b, now) {
  const m = new Map();
  for (const r of [...(a || []), ...(b || [])]) {
    if (!r || !r.id) continue;
    const c = m.get(r.id);
    if (!c || (r.updatedAt || '') > (c.updatedAt || '')
       || ((r.updatedAt || '') === (c.updatedAt || '') && JSON.stringify(r) > JSON.stringify(c))) m.set(r.id, r);
  }
  const limit = new Date((now ?? Date.now()) - 30 * DAY).toISOString();
  return [...m.values()].filter(r => !(r.deleted && (r.updatedAt || '') < limit));
}
const live = list => (list || []).filter(r => r && !r.deleted);

/* ---------- זמן: ישראל, כולל שעון קיץ (מהתבנית) ---------- */
const TZ_IL = 'Asia/Jerusalem';
const _fmt = {};
function fmtFor(tz) {
  if (!(tz in _fmt)) {
    try {
      _fmt[tz] = new Intl.DateTimeFormat('en-US', {timeZone: tz, hourCycle: 'h23', year: 'numeric', month: '2-digit',
        day: '2-digit', hour: '2-digit', minute: '2-digit', second: '2-digit'});
    } catch (e) { _fmt[tz] = null; }
  }
  return _fmt[tz];
}
function lastSunday(y, mon) { const d = new Date(Date.UTC(y, mon + 1, 0)); return d.getUTCDate() - d.getUTCDay(); }
function offsetByRule(ms) {
  const y = new Date(ms).getUTCFullYear();
  const a = Date.UTC(y, 2, lastSunday(y, 2) - 2, 0), b = Date.UTC(y, 9, lastSunday(y, 9), 0) - HOUR;
  return (ms >= a && ms < b ? 3 : 2) * HOUR;
}
function tzOffset(ms, tz) {
  const f = fmtFor(tz || TZ_IL);
  if (!f) return offsetByRule(ms);
  const p = {};
  for (const x of f.formatToParts(new Date(ms))) p[x.type] = x.value;
  const asUtc = Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour % 24, +p.minute, +p.second);
  return asUtc - Math.floor(ms / SEC) * SEC;
}
/** רגע מוחלט (ms) של תאריך ושעה בישראל */
function zonedMs(date, time, tz) {
  const [y, mo, d] = date.split('-').map(Number), [h, mi] = (time || '00:00').split(':').map(Number);
  const guess = Date.UTC(y, mo - 1, d, h, mi);
  let ms = guess - tzOffset(guess, tz);
  ms = guess - tzOffset(ms, tz);
  return ms;
}
function localParts(ms, tz) {
  const d = new Date(ms + tzOffset(ms, tz));
  const date = d.getUTCFullYear() + '-' + pad(d.getUTCMonth() + 1) + '-' + pad(d.getUTCDate());
  return {date, time: pad(d.getUTCHours()) + ':' + pad(d.getUTCMinutes()), h: d.getUTCHours(), m: d.getUTCMinutes(), wd: d.getUTCDay()};
}
const todayIL = ms => localParts(ms ?? Date.now(), TZ_IL).date;
function addDays(date, n) {
  const [y, m, d] = date.split('-').map(Number);
  const x = new Date(Date.UTC(y, m - 1, d + n));
  return x.getUTCFullYear() + '-' + pad(x.getUTCMonth() + 1) + '-' + pad(x.getUTCDate());
}
/** כמה ימים מ-a עד b (תאריכים YYYY-MM-DD) */
function daysBetween(a, b) {
  const p = s => { const [y, m, d] = s.split('-').map(Number); return Date.UTC(y, m - 1, d); };
  return Math.round((p(b) - p(a)) / DAY);
}
const DAY_NAMES = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
const HE_MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
const weekday = date => { const [y, m, d] = date.split('-').map(Number); return new Date(Date.UTC(y, m - 1, d)).getUTCDay(); };
/** "ראשון 13.12" */
function dayShort(date) { const [, m, d] = date.split('-').map(Number); return DAY_NAMES[weekday(date)] + ' ' + d + '.' + m; }
/** "יום ראשון, 13 בדצמבר" */
function dayLong(date) { const [, m, d] = date.split('-').map(Number); return 'יום ' + DAY_NAMES[weekday(date)] + ', ' + d + ' ב' + HE_MONTHS[m - 1]; }
function validTime(t) { return /^([01]?\d|2[0-3]):[0-5]\d$/.test(String(t || '')); }
/** יום ראשון של השבוע (השבוע מתחיל ביום ראשון) */
const weekStart = date => addDays(date, -weekday(date));
/** 75 דקות ← "1:15 שע׳", 40 ← "40 דק׳" */
function minText(min) {
  min = Math.round(+min || 0);
  return min >= 60 ? Math.floor(min / 60) + ':' + pad(min % 60) + ' שע׳' : min + ' דק׳';
}
const mmss = sec => { sec = Math.max(0, Math.round(sec)); return Math.floor(sec / 60) + ':' + pad(sec % 60); };

/** utf-8 ← base64 ובחזרה, בלי תלות ב-Buffer/atob של הסביבה */
const B64 = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
function utf8Bytes(s) { const out = []; for (const ch of String(s)) { let c = ch.codePointAt(0);
  if (c < 0x80) out.push(c); else if (c < 0x800) out.push(0xC0 | c >> 6, 0x80 | c & 63);
  else if (c < 0x10000) out.push(0xE0 | c >> 12, 0x80 | c >> 6 & 63, 0x80 | c & 63);
  else out.push(0xF0 | c >> 18, 0x80 | c >> 12 & 63, 0x80 | c >> 6 & 63, 0x80 | c & 63); } return out; }
function b64encode(s) {
  const b = utf8Bytes(s); let o = '';
  for (let i = 0; i < b.length; i += 3) { const n = b[i] << 16 | (b[i + 1] || 0) << 8 | (b[i + 2] || 0);
    o += B64[n >> 18 & 63] + B64[n >> 12 & 63] + (i + 1 < b.length ? B64[n >> 6 & 63] : '=') + (i + 2 < b.length ? B64[n & 63] : '='); }
  return o;
}
function b64decode(t) {
  t = String(t || '').replace(/[^A-Za-z0-9+/]/g, ''); const b = [];
  for (let i = 0; i < t.length; i += 4) { const n = B64.indexOf(t[i]) << 18 | B64.indexOf(t[i + 1]) << 12 | (B64.indexOf(t[i + 2]) & 63) << 6 | (B64.indexOf(t[i + 3]) & 63);
    b.push(n >> 16 & 255); if (t[i + 2]) b.push(n >> 8 & 255); if (t[i + 3]) b.push(n & 255); }
  let s = '', i = 0;
  while (i < b.length) { const c = b[i++];
    if (c < 0x80) s += String.fromCodePoint(c);
    else if (c < 0xE0) s += String.fromCodePoint((c & 31) << 6 | b[i++] & 63);
    else if (c < 0xF0) { s += String.fromCodePoint((c & 15) << 12 | (b[i] & 63) << 6 | b[i + 1] & 63); i += 2; }
    else { s += String.fromCodePoint((c & 7) << 18 | (b[i] & 63) << 12 | (b[i + 1] & 63) << 6 | b[i + 2] & 63); i += 3; } }
  return s;
}

/* ---------- הגדרות ---------- */
const PREFS = [
  {k: 'lock', label: 'נעילה בכניסה', note: 'טביעת אצבע או הקוד של הטלפון', type: 'toggle', def: true},
  {k: 'lockAfter', label: 'לנעול שוב אחרי', type: 'choice', def: '60', options: [['0', 'מיד'], ['60', 'דקה'], ['300', '5 דק׳'], ['900', '15 דק׳']]},
  {k: 'calRead', label: 'להציג את היומן של הטלפון ב"היום"', type: 'toggle', def: true},
  {k: 'screenOn', label: 'המסך נשאר דולק כשהאפליקציה פתוחה', type: 'choice', def: '0', options: [['0', 'לפי הטלפון'], ['5', '5 דק׳'], ['10', '10 דק׳'], ['30', 'חצי שעה']]},
];
function pref(config, k) { const p = PREFS.find(x => x.k === k); return config && config[k] != null ? config[k] : p ? p.def : undefined; }

/* ---------- המרכז: מה יש במאגר, ומה מתוך זה האפליקציה קוראת ----------
   רשימת הפרויקטים נטענת משם. אין שם של פרויקט בקוד, כי הקוד ציבורי. */
const REPO = {owner: 'nadavbenmenan', name: 'merkaz', branch: 'main'};
const SELF = 'ozer', LIST_FILE = 'פרויקטים.json', IDEAS_DIR = 'פיתוח';
const API = `https://api.github.com/repos/${REPO.owner}/${REPO.name}`;
const repoUrl = path => `${API}/contents/${encodeURIComponent(path).replace(/%2F/g, '/')}`;

const str = v => typeof v === 'string' ? v : v == null ? '' : typeof v === 'object' ? '' : String(v);
const strList = l => (Array.isArray(l) ? l : l ? [l] : []).map(str).map(s => s.trim()).filter(Boolean);
const okPath = p => typeof p === 'string' && !!p && !/(^|\/)\.\.?(\/|$)|^\/|\\/.test(p);
const httpsUrl = u => /^https:\/\/[^\s"'<>]+$/.test(str(u)) ? u : '';
/** הרשימה מהמרכז, אחרי ניקוי. שורה בלי מזהה או עם נתיב לא תקין לא נכנסת */
function projectsClean(raw) {
  const seen = new Set();
  return (raw && Array.isArray(raw.projects) ? raw.projects : []).filter(p => p && /^[\w-]+$/.test(str(p.id)) && okPath(p.path) && !seen.has(p.id) && seen.add(p.id))
    .map(p => ({id: p.id, name: str(p.name) || p.id, group: str(p.group) || 'אחר', path: p.path, chat: str(p.chat), place: str(p.place),
      app: httpsUrl(p.links && p.links.app), pkg: str(p.links && p.links.pkg), notes: str(p.notes), storage: str(p.storage)}));
}
function statusClean(s) {
  s = s && typeof s === 'object' ? s : {};
  return {state: str(s.state) || 'לא דווח', updated: isFinite(Date.parse(s.updated)) ? s.updated : '', summary: str(s.summary), done: strList(s.last_done), next: strList(s.next).join('\n'),
    waiting: strList(s.waiting_nadav), blocked: strList(s.blocked), live: str(s.version_live), ready: str(s.version_waiting),
    log: (Array.isArray(s.log) ? s.log : []).filter(x => x && x.text).map(x => ({at: str(x.at), text: str(x.text)}))};
}
const MSG_STATES = {'חדש': {t: 'נשלחה', c: 'accent'}, 'בטיפול': {t: 'בטיפול', c: 'accent'}, 'מחכה לנדב': {t: 'מחכה לך', c: 'amber'}, 'בוצע': {t: 'בוצעה', c: 'ok'}, 'נדחה': {t: 'נדחתה', c: 'red'}};
function msgClean(m, path) {
  if (!m || typeof m !== 'object' || !m.to) return null;
  return {path, from: str(m.from), to: str(m.to), type: str(m.type), title: str(m.title), body: str(m.body), nadav: str(m.nadav), created: str(m.created), state: MSG_STATES[m.state] ? m.state : 'חדש',
    reply: str(m.reply), updated: str(m.updated), oid: str(m.oid), mine: m.via === SELF};
}
const ideaClean = (x, path) => x && x.title ? {path, project: str(x.project), title: str(x.title), problem: str(x.problem), idea: str(x.idea), effort: str(x.effort), state: str(x.state) || 'חדש', created: str(x.created)} : null;

/** מה לקרוא מעץ הקבצים של המאגר: רשימה, סטטוסים, תיבות, רעיונות, עצירה וסוכנים. כל השאר לא יורד לטלפון */
function wanted(tree, projects) {
  const dirs = projects.map(p => p.path), self = projects.find(p => p.id === SELF);
  return (tree || []).filter(f => f && f.type === 'blob' && /\.json$/.test(f.path) && (f.path === LIST_FILE || f.path === DIGEST_FILE || f.path.startsWith(IDEAS_DIR + '/')
    || (self && (f.path === stopPath(self) || f.path === agentsPath(self)))
    || dirs.some(d => f.path === d + '/סטטוס.json' || f.path.startsWith(d + '/תיבה/')))).map(f => ({path: f.path, sha: f.sha}));
}
const DIGEST_FILE = 'פגישה/אחרונה.json';
const stopPath = self => self.path + '/עצירה.json', agentsPath = self => self.path + '/סוכנים.json';
/** files: {נתיב: {sha, data}} ← תצוגה אחת של כל המרכז */
function hubView(files) {
  const get = p => files && files[p] ? files[p].data : null, projects = projectsClean(get(LIST_FILE)), self = projects.find(p => p.id === SELF);
  const V = {projects, status: {}, msgs: [], ideas: [], stop: null, agents: [], digest: digestClean(get(DIGEST_FILE))};
  for (const p of projects) V.status[p.id] = statusClean(get(p.path + '/סטטוס.json'));
  for (const path of Object.keys(files || {})) {
    if (path.startsWith(IDEAS_DIR + '/')) { const x = ideaClean(get(path), path); if (x) V.ideas.push(x); continue; }
    const p = projects.find(q => path.startsWith(q.path + '/תיבה/')); if (!p) continue;
    const m = msgClean(get(path), path); if (m && m.to === p.id) V.msgs.push(m);
  }
  V.msgs.sort((a, b) => a.created < b.created ? -1 : a.created > b.created ? 1 : a.path < b.path ? -1 : 1);
  V.ideas.sort((a, b) => a.created < b.created ? 1 : -1);
  if (self) { V.stop = get(stopPath(self)); V.agents = agentsClean(get(agentsPath(self))); }
  return V;
}
const stopOn = V => !!(V && V.stop && V.stop.on);

/* ---------- הסוכנים: מי מטפל בכל פרויקט, ומתי ---------- */
function agentsClean(raw) {
  return (raw && Array.isArray(raw.agents) ? raw.agents : []).filter(a => a && /^[\w-]+$/.test(str(a.id))).map(a => ({id: a.id, name: str(a.name) || a.id, chats: strList(a.chats), at: validTime(a.at) ? a.at : '', pc: !!a.pc, active: !!a.active, stops: !!a.stops, release: !!a.release}));
}
const agentOf = (V, p) => p && V.agents.find(a => a.chats.includes(p.chat)) || null;
/** מתי ההודעה תטופל, במילים. לא מבטיחים מה שלא קורה: סוכן שלא הופעל כתוב כך */
function whenRuns(V, p) {
  const a = agentOf(V, p);
  if (stopOn(V)) return 'הסוכנים בעצירה';
  if (!a) return 'כשפותחים את הצ׳אט של הפרויקט';
  if (!a.active) return 'הסוכן עוד לא הופעל';
  return a.pc ? 'כשהמחשב נדלק' : a.at ? 'הלילה ב-' + a.at : 'בריצה הבאה';
}
/** "עכשיו" אפשרי רק לסוכן פעיל בענן שחובר בטלפון */
const canNow = (V, p, keys) => { const a = agentOf(V, p); return !!(a && a.active && !a.pc && keys && keys[a.id] && !stopOn(V)); };
/** כתובת ההפעלה של משימת ענן. רק כתובת של Anthropic, כדי שהמפתח לא יישלח למקום אחר */
const fireUrlOk = u => /^https:\/\/api\.anthropic\.com\/v1\/claude_code\/routines\/[\w-]+\/fire$/.test(String(u || '').trim());

/* ---------- הודעה לפרויקט ---------- */
const SECRET = /gh[pousr]_[A-Za-z0-9]{20,}|github_pat_[A-Za-z0-9_]{20,}|sk-ant-[A-Za-z0-9-]{10,}|AIza[\w-]{30,}|-----BEGIN [A-Z ]*PRIVATE KEY|(?:סיסמה|סיסמא|קוד סודי|password|passwd)\s*(?:היא|הוא|is)?\s*[:=]\s*\S{4,}/i;
const hasSecret = t => SECRET.test(String(t || ''));
/** שחרור ופרסום לא עוברים דרך התיבה (כללי המרכז): מזהירים לפני השליחה */
const asksRelease = t => /(^|[\s"'.,])(ל|ת|ש)?(שחרר|שחררי|פרסם|פרסמי)(?=$|[\s"'.,!?])|להעלות לאוויר/.test(String(t || ''));
/** 2026-12-30T23:18:05+02:00 */
function isoIL(ms) {
  const L = localParts(ms, TZ_IL), off = Math.round(tzOffset(ms, TZ_IL) / MIN);
  return `${L.date}T${L.time}:${pad(Math.floor(ms / SEC) % 60)}${off < 0 ? '-' : '+'}${pad(Math.floor(Math.abs(off) / 60))}:${pad(Math.abs(off) % 60)}`;
}
const oneLine = (t, n) => { t = String(t || '').replace(/\s+/g, ' ').trim(); return t.length > (n || 70) ? t.slice(0, (n || 70) - 1).trim() + '…' : t; };
/** גוף ההודעה לפי הכללים: הסוכן הראשי שולח, והמילים של נדב ב-nadav */
function msgBuild(to, o, ms) {
  return {from: 'merkaz', to, type: 'פקודה', title: oneLine(o.title || o.text), body: String(o.body || o.text).trim(), nadav: String(o.nadav || o.text).trim(), created: isoIL(ms), state: 'חדש', reply: null, updated: null, via: SELF, oid: o.oid || ''};
}
const msgPath = (p, ms) => `${p.path}/תיבה/${isoIL(ms).slice(0, 19).replace('T', '_').replace(/:/g, '-')}_merkaz.json`;
const fileText = o => JSON.stringify(o, null, 2) + '\n';

/** מה שממתין לשליחה, לפי הסדר */
const outWaiting = out => live(out).filter(x => x.state === 'wait').sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
/** השיחה מול פרויקט: מה שבמרכז, ובסוף מה שעוד בטלפון */
function thread(V, out, pid) {
  const inRepo = V.msgs.filter(m => m.to === pid && (m.type === 'פקודה' || m.mine)), have = new Set(inRepo.map(m => m.oid).filter(Boolean));
  const mine = live(out).filter(x => x.kind === 'msg' && x.pid === pid && !have.has(x.id) && x.state !== 'sent').sort((a, b) => a.at - b.at)
    .map(x => ({local: x.id, to: pid, nadav: x.text, title: x.title || x.text, body: x.body || x.text, created: isoIL(x.at), state: x.state === 'err' ? 'שגיאה' : 'בטלפון', err: x.err || '', reply: '', updated: '', mine: true}));
  return inRepo.concat(mine);
}
const msgBusy = (V, pid) => V.msgs.some(m => m.to === pid && m.type === 'פקודה' && (m.state === 'חדש' || m.state === 'בטיפול'));

/* ---------- "מחכה לך" ---------- */
const hash = s => { let h = 5381; for (const c of String(s)) h = (h * 33 ^ c.codePointAt(0)) >>> 0; return h.toString(36); };
/** שורה שהיא אישור שחרור: פותחים את המקום שבו משחררים, ולא מסמנים "טופל" */
const isRelease = t => /^(ל)?שחרר(?=$|[\s:(])|(אישור|לאשר|מוכנ\S*)[^:]{0,12} (ל?שחרר|ל?שחרור)(?=$|[\s:,.?])|\? ?לשחרר|לשחרר\?/.test(String(t || '').trim());
/** סוג השורה: release = אישור שחרור, ok = אישור לבצע, ask = שאלה או החלטה, self = רק נדב יכול לעשות (בדיקה בטלפון, התקנה) */
const waitKind = t => { const s = String(t || '').trim(); return isRelease(s) ? 'release' : /^(אישור ל|לאשר )/.test(s) ? 'ok' : /^(החלט|להחליט|האם|לבחור|לקבוע|איזה|איזו|מה |איך |שאלה)|\?$/.test(s) ? 'ask' : 'self'; };
/** על איזה פרויקט השורה: שם של פרויקט אחר שכתוב בה, אחרת הפרויקט שכתב אותה */
const waitTarget = (V, p, t) => V.projects.filter(q => q.id !== p.id && q.name.length > 2 && (' ' + t + ' ').includes(' ' + q.name + ' ')).sort((a, b) => b.name.length - a.name.length)[0] || p;
/** השורה מבקשת לשחרר גרסה שכבר באוויר (הסטטוס לא עודכן) */
function releasedAlready(V, p, t) {
  const n = /(?:בנייה|בניה|גרסה|גרסת|build|v)[ -]?(\d+)(?![.\d])/i.exec(t), l = /^v?(\d+)$/i.exec(String(V.status[p.id].live || '').trim());
  return !!(n && l && +l[1] >= +n[1]);
}
/** acts: מה כבר עשיתי ({id, act: done|reply|later, until}). שורה שהוסרה מהסטטוס נעלמת לבד */
function waiting(V, acts, now) {
  const A = new Map(live(acts).map(a => [a.id, a])), show = [], self = [], sent = [], later = [];
  const add = x => { const a = A.get(x.id);
    if (a && a.act === 'later') { if (a.until > now) later.push(Object.assign({until: a.until}, x)); else (x.kind === 'self' ? self : show).push(x); }
    else if (a) sent.push(Object.assign({act: a.act, oid: a.oid || '', sentAt: a.at || 0}, x)); else (x.kind === 'self' ? self : show).push(x); };
  for (const m of V.msgs) if (m.state === 'מחכה לנדב') { const p = V.projects.find(q => q.id === m.to); if (p) add({id: 'm:' + hash(m.path + m.updated), pid: p.id, name: p.name, text: m.reply || m.title, about: m.title, at: Date.parse(m.updated || m.created) || 0, msg: true, release: false, kind: 'ask', target: p.id}); }
  for (const p of V.projects) { const s = V.status[p.id]; if (s.state === 'הסתיים' && !s.waiting.length) continue;
    s.waiting.forEach((t, i) => { const kind = waitKind(t), to = kind === 'release' ? waitTarget(V, p, t) : p; if (kind === 'release' && releasedAlready(V, to, t)) return;
      add({id: p.id + ':' + hash(t), pid: p.id, name: to.name, text: t, at: Date.parse(s.updated) || 0, i, msg: false, release: kind === 'release', kind, target: to.id}); }); }
  const rank = x => x.msg ? 0 : x.release ? 1 : x.kind === 'ok' ? 2 : 3;
  for (const l of [show, self]) l.sort((a, b) => rank(a) - rank(b) || b.at - a.at || (a.pid === b.pid ? a.i - b.i : a.pid < b.pid ? -1 : 1));
  later.sort((a, b) => a.until - b.until);
  return {show, self, sent, later};
}
/** ההודעה שנשלחת לסוכן. act: yes = אישור, no = לא מאשר, done = עשיתי, reply = תשובה במילים. ההודעה כוללת בדיוק את השורה שאושרה */
function answerMsg(x, act, words) {
  const q = oneLine(x.text, 400), T = {yes: 'אישור: ', no: 'לא מאשר: ', done: 'טופל: ', reply: 'תשובה: '}[act], shown = x.q && x.q !== x.text ? `\nהשאלה שהוצגה לנדב בסיכום הלילה: "${oneLine(x.q, 300)}"${x.why ? ' ' + oneLine(x.why, 400) : ''}` : '', tail = shown + (x.loose ? '\nזה הופיע בסיכום הלילה. אם יש שורה מתאימה ב-"waiting_nadav", להוריד אותה.' : x.msg ? '\nזו תשובה להודעה: ' + oneLine(x.about, 120) : `\nאחר כך להוריד את השורה מ-"waiting_nadav" בסטטוס${x.target && x.target !== x.pid ? ' (היא רשומה בפרויקט ' + x.pid + ')' : ''}.`);
  return {title: T + oneLine(x.text, 60), nadav: words || {yes: 'מאשר: ', no: 'לא מאשר: ', done: 'סימנתי כטופל: '}[act] + q,
    body: {yes: `נדב לחץ "אישור" באפליקציה על: "${q}". לבצע בדיוק את זה, ולא יותר.${x.release ? ' זה אישור לשחרר את הגרסה הזו בלבד, ורק אם הבדיקות עוברות.' : ''}`, no: `נדב לא מאשר: "${q}". לא לבצע.`, done: `נדב סימן שזה טופל: "${q}".`, reply: `תשובה של נדב על "${q}":\n${words}`}[act] + tail};
}
/* ---------- סיכום פגישת הלילה: `פגישה/אחרונה.json` ---------- */
const LIGHTS = {'אדום': {c: 'red', r: 0}, 'צהוב': {c: 'amber', r: 1}, 'ירוק': {c: 'ok', r: 2}, 'אפור': {c: '', r: 3}}, DIGEST_OLD = 36;
function digestClean(g) {
  if (!g || typeof g !== 'object' || !isFinite(Date.parse(g.at))) return null;
  const list = (l, f) => (Array.isArray(l) ? l : []).map(f).filter(Boolean);
  return {at: Date.parse(g.at), headline: str(g.headline), todo: strList(g.todo), gaps: strList(g.gaps),
    decisions: list(g.decisions, x => x && str(x.q) ? {project: str(x.project), q: str(x.q), why: str(x.why), rec: str(x.rec), waiting: str(x.waiting)} : null),
    tests: list(g.tests, x => x && str(x.text) ? {project: str(x.project), text: str(x.text)} : null),
    projects: list(g.projects, x => x && str(x.id) ? {id: str(x.id), light: LIGHTS[x.light] ? x.light : 'אפור', now: str(x.now), changed: str(x.changed), checked: x.checked !== false} : null),
    agents: list(g.agents, x => x && str(x.name) ? {name: str(x.name), last: str(x.last), result: str(x.result)} : null)};
}
/** הסימונים שעוד נחוצים: כל עוד הפריט מופיע בסיכום האחרון, זוכרים שטופל */
function homeIds(V) {
  const g = V.digest, own = V.projects.some(p => p.id === 'merkaz') ? 'merkaz' : SELF, d = (pid, t) => 'd:' + hash(pid + ':' + t);
  return !g ? [] : [...g.decisions.flatMap(x => [x.project + ':' + hash(x.waiting || x.q), d(x.project, x.waiting || x.q)]), ...g.todo.map(t => d(own, t)), ...g.tests.map(x => d(x.project, x.text))];
}
/** מסך "היום" לפי הסיכום. W = תוצאה של waiting. אין סיכום: null, והמסך נשאר לפי "מחכה לך".
    אישור תמיד הולך עם השורה המדויקת שבסטטוס, ולא רק עם הניסוח של הסיכום */
function home(V, W, acts, now) {
  const g = V.digest; if (!g) return null;
  const A = new Map(live(acts).map(a => [a.id, a])), P = id => V.projects.find(p => p.id === id), used = new Set(), decide = [];
  const find = (l, d, t) => l.find(x => !used.has(x.id) && x.pid === d.project && (x.text === t || x.msg && x.about === t));
  const loose = (pid, text, kind) => { const p = P(pid), rel = kind === 'ask' && isRelease(text), to = rel ? waitTarget(V, p, text) : p; return {id: 'd:' + hash(pid + ':' + text), pid, name: to.name, text, at: g.at, msg: false, release: rel, kind, target: to.id, loose: true}; };
  for (const d of g.decisions) {
    const p = P(d.project); if (!p) continue;
    const t = d.waiting || d.q, more = {q: d.q, why: d.why, rec: d.rec}, x = find([...W.show, ...W.self], d, t), s = !x && find(W.sent, d, t);
    if (x || s) { used.add((x || s).id); decide.push(Object.assign({}, x || s, more, s ? {isSent: true} : {})); continue; }
    if (find(W.later, d, t)) continue;
    const st = V.status[p.id], a = A.get(p.id + ':' + hash(t)) || A.get('d:' + hash(p.id + ':' + t));
    if (a && a.act !== 'later') { const y = loose(p.id, t, 'ask'); decide.push(Object.assign(y, more, {id: a.id, act: a.act, oid: a.oid || '', isSent: true})); continue; }
    if (a || st.waiting.includes(t) || Date.parse(st.updated) > g.at) continue;      // נדחתה, כבר באוויר, או שירדה מהסטטוס אחרי הפגישה
    decide.push(Object.assign(loose(p.id, t, 'ask'), more));
  }
  // שחרור מוצג תמיד. שאלה של סוכן: רק אם נשאלה אחרי הפגישה, כי הישנות כבר עברו בה
  for (const x of W.show) if (!used.has(x.id) && (x.release || x.msg && x.at > g.at)) { used.add(x.id); decide.push(x); }
  const mark = x => { const a = A.get(x.id); return a && a.act !== 'later' && (a.at || 0) > g.at ? Object.assign({act: a.act, oid: a.oid || ''}, x, {isSent: true}) : x; };
  const own = P('merkaz') ? 'merkaz' : SELF, todo = P(own) ? g.todo.map(t => mark(Object.assign(loose(own, t, 'self'), {name: ''}))) : [];
  const tests = g.tests.filter(x => P(x.project)).map(x => mark(loose(x.project, x.text, 'self')));
  const rows = V.projects.map(p => { const d = g.projects.find(x => x.id === p.id), light = d ? d.light : 'אפור'; return {id: p.id, name: p.name, group: p.group, light, c: LIGHTS[light].c, r: LIGHTS[light].r, now: d && d.now || V.status[p.id].summary, changed: d ? d.changed : '', open: W.show.filter(x => x.pid === p.id).length}; });
  const groups = byGroup(rows.filter(x => x.light !== 'אפור')).map(y => ({name: y.name, items: y.items.slice().sort((a, b) => a.r - b.r)}));
  return {at: g.at, old: now - g.at > DIGEST_OLD * HOUR, headline: g.headline, decide, todo, tests, groups, quiet: rows.filter(x => x.light === 'אפור'), gaps: g.gaps, agents: g.agents, sent: W.sent.filter(x => !used.has(x.id)), later: W.later};
}
/** מה קורה עם אישור שנשלח, במילים */
function sentState(V, x, out) {
  const m = x.oid && V.msgs.find(y => y.oid === x.oid), o = x.oid && live(out || []).find(y => y.id === x.oid), p = V.projects.find(y => y.id === (x.target || x.pid));
  if (m) return m.state === 'חדש' ? {t: 'נשלח. יבוצע: ' + whenRuns(V, p), c: ''} : m.state === 'בטיפול' ? {t: 'הסוכן עובד על זה', c: 'accent'} : {t: MSG_STATES[m.state].t + (m.reply ? '. ' + oneLine(m.reply, 140) : ''), c: m.state === 'בוצע' ? 'ok' : 'red'};
  if (o && o.state === 'err') return {t: 'לא נשלח: ' + (o.err || 'שגיאה'), c: 'red'};
  return o && o.state !== 'sent' ? {t: 'מחכה לשליחה', c: ''} : {t: 'נשלח, מחכה לעדכון של הסוכן', c: ''};
}
/** האם "אישור" על שחרור באמת יתבצע: רק כשנדב הרשה לסוכן הזה לשחרר (release בסוכנים.json) */
const canRelease = (V, p) => { const a = agentOf(V, p); return !!(a && a.active && a.release); };

/* ---------- מצב הפרויקט ---------- */
const STALE_DAYS = 14;
const isStale = (s, now) => !!s.updated && !['מוקפא', 'הסתיים'].includes(s.state) && now - Date.parse(s.updated) > STALE_DAYS * DAY;
/** התגית בכרטיס: מה הכי חשוב לדעת */
function cardTag(V, p, acts, now) {
  const s = V.status[p.id];
  if (!s.updated && s.state === 'לא דווח') return {t: 'לא דווח', c: ''};
  if (isStale(s, now)) return {t: 'ישן', c: 'red'};
  if (msgBusy(V, p.id)) return {t: 'הודעה בטיפול', c: 'accent'};
  if (s.blocked.length) return {t: 'תקוע', c: 'red'};
  if (waiting(V, acts, now).show.some(x => x.pid === p.id)) return {t: 'מחכה לך', c: 'amber'};
  return {t: s.state, c: ''};
}
const GROUPS = ['ניהול אישי', 'עבודה', 'פרטי', 'תשתית'];
/** הקבוצות לפי הסדר, ומה שבלי קבוצה מוכרת בסוף */
function byGroup(projects) {
  const names = [...GROUPS, ...new Set(projects.map(p => p.group).filter(g => !GROUPS.includes(g)))];
  return names.map(g => ({name: g, items: projects.filter(p => p.group === g)})).filter(g => g.items.length);
}
/** למי אפשר לשלוח: כל פרויקט שלא הסתיים */
const recipients = V => V.projects.filter(p => V.status[p.id].state !== 'הסתיים');
/** שמות אפשריים של חבילת האנדרואיד, לפי כתובת האפליקציה. links.pkg קובע אם קיים */
function appPkgs(p) {
  if (/^[a-z][\w]*(\.[\w]+)+$/i.test(p.pkg || '')) return [p.pkg];
  const m = /^https:\/\/nadavbenmenan\.github\.io\/([\w-]+)\/?$/.exec(p.app || ''); if (!m) return [];
  return [...new Set([m[1].replace(/-/g, ''), m[1].replace(/-/g, '_')])].map(x => 'io.github.nadavbenmenan.' + x);
}

/* ---------- מה קרה ---------- */
/** מ-24 השעות האחרונות: שורה אחת לפרויקט. תשובה לפקודה קודמת לשורה מהיומן */
function lastDay(V, now) {
  const out = [], today = todayIL(now), yest = addDays(today, -1);
  for (const p of V.projects) {
    const s = V.status[p.id], m = V.msgs.filter(x => x.to === p.id && x.reply && now - Date.parse(x.updated) < DAY && now >= Date.parse(x.updated) - HOUR).pop();
    if (m) { out.push({pid: p.id, name: p.name, text: oneLine(m.reply, 140), at: Date.parse(m.updated)}); continue; }
    const l = s.log[0]; if (l && s.updated && now - Date.parse(s.updated) < DAY && l.at.slice(0, 10) >= yest) out.push({pid: p.id, name: p.name, text: oneLine(l.text, 140), at: Date.parse(s.updated)});
  }
  return out.sort((a, b) => b.at - a.at);
}
/** יומן הפעולות: מה שהסוכנים דיווחו, ומה שעשיתי מהטלפון. החדש קודם */
function activity(V, acts, pid) {
  const out = [], nm = Object.fromEntries(V.projects.map(p => [p.id, p.name]));
  for (const p of V.projects) for (const l of V.status[p.id].log) out.push({day: l.at.slice(0, 10), at: 0, pid: p.id, who: 'סוכן', text: l.text});
  for (const m of V.msgs) if (m.reply && m.updated) out.push({day: todayIL(Date.parse(m.updated) || 0), at: Date.parse(m.updated) || 0, pid: m.to, who: 'סוכן', text: (MSG_STATES[m.state] || {}).t + ': ' + oneLine(m.title, 60) + '. ' + oneLine(m.reply, 220)});
  for (const a of live(acts)) out.push({day: todayIL(a.at), at: a.at, pid: a.pid || '', who: 'אני', text: a.text, eid: a.eid || 0, id: a.id});
  return out.filter(x => /^\d{4}-\d\d-\d\d$/.test(x.day) && (!pid || x.pid === pid)).map(x => Object.assign(x, {name: nm[x.pid] || ''}))
    .sort((a, b) => a.day < b.day ? 1 : a.day > b.day ? -1 : b.at - a.at);
}
/** תשובות שעוד לא ראיתי: {מזהה: כמה} */
function unread(V, seen) {
  const n = {};
  for (const m of V.msgs) if (m.reply && m.mine && (Date.parse(m.updated) || 0) > ((seen || {})[m.to] || 0)) n[m.to] = (n[m.to] || 0) + 1;
  return n;
}

/* ---------- יומן ---------- */
/** האירועים של יום אחד, עם סימון התנגשות. אירוע של יום שלם נשמר ב-UTC, ולא נחשב להתנגשות */
function dayEvents(events, date) {
  const a = zonedMs(date, '00:00', TZ_IL), b = zonedMs(addDays(date, 1), '00:00', TZ_IL), ua = Date.parse(date + 'T00:00:00Z'), seen = new Set();
  const L = (events || []).filter(e => e && (e.allDay ? e.begin < ua + DAY && Math.max(e.end, e.begin + 1) > ua : e.begin < b && (e.end > a || (e.end === e.begin && e.begin >= a))))
    .filter(e => { const k = [e.title, e.begin, e.end].join('|'); return !seen.has(k) && seen.add(k); })   // אותו אירוע בשני יומנים
    .map(e => Object.assign({}, e, {clash: false})).sort((x, y) => (y.allDay ? 1 : 0) - (x.allDay ? 1 : 0) || x.begin - y.begin || x.end - y.end);
  const T = L.filter(e => !e.allDay);
  for (let i = 0; i < T.length; i++) for (let j = i + 1; j < T.length; j++) if (T[i].begin < T[j].end && T[j].begin < T[i].end) T[i].clash = T[j].clash = true;
  return L;
}
/** להיום: רק מה שעוד לא נגמר */
const upcoming = (events, date, now) => dayEvents(events, date).filter(e => e.allDay || e.end > now || e.begin > now);
function durText(ms) { const m = Math.round(ms / MIN); return m <= 0 ? '' : m === 30 ? 'חצי שעה' : m === 60 ? 'שעה' : m === 90 ? 'שעה וחצי' : m === 120 ? 'שעתיים' : m < 60 ? m + ' דק׳' : m % 60 ? minText(m) : m / 60 + ' שעות'; }

/* ---------- הזמנה בוואטסאפ ---------- */
const INVITES = {
  shop: {name: 'רשימת קניות', text: list => `היי, מזמין אותך לרשימת הקניות שלנו.\nלהתקנה: https://nadavbenmenan.github.io/mesimot/kniyot.apk?v=1.0` + (list ? `\nאחרי ההתקנה לוחצים "התחברות" וכותבים: ${list}` : '')},
  cook: {name: 'מתכונים', text: () => 'היי, הנה אפליקציית המתכונים.\nלאתר ולהתקנה: https://nadavbenmenan.github.io/matkonim/'},
};
const waUrl = t => 'https://wa.me/?text=' + encodeURIComponent(t);

/** מה לא נכנס למראה ולגיבוי: אסימונים, ועותק המרכז (יורד מחדש) */
const isPrivateKey = (k, pfx) => k.startsWith(pfx + 'אסימון') || k === pfx + 'מרכז';
const ago = (ms, now) => { const m = Math.floor((now - ms) / MIN); return !ms ? '' : m < 1 ? 'עכשיו' : m === 1 ? 'לפני דקה' : m < 60 ? `לפני ${m} דקות` : m < 120 ? 'לפני שעה' : m < 1440 ? `לפני ${Math.floor(m / 60)} שעות` : m < 2880 ? 'אתמול' : `לפני ${Math.floor(m / 1440)} ימים`; };
const greet = h => h < 5 ? 'לילה טוב' : h < 12 ? 'בוקר טוב' : h < 17 ? 'צהריים טובים' : h < 21 ? 'ערב טוב' : 'לילה טוב';

return {
  SEC, pad, clamp, uid, nowIso, stamp, num, mergeById, live, TZ_IL, tzOffset, zonedMs, localParts, todayIL, addDays, daysBetween, DAY_NAMES, HE_MONTHS, weekday, dayShort, dayLong, validTime, weekStart, minText, mmss, b64encode, b64decode, PREFS, pref, REPO, SELF, API, repoUrl, str, strList, okPath, httpsUrl, projectsClean, statusClean, MSG_STATES, msgClean, ideaClean, wanted, stopPath, hubView, stopOn, agentsClean, agentOf, whenRuns, canNow, fireUrlOk, SECRET, hasSecret, asksRelease, isoIL, oneLine, msgBuild, msgPath, fileText, outWaiting, thread, msgBusy, hash, isRelease, waitKind, waitTarget, releasedAlready, sentState, canRelease, waiting, answerMsg, DIGEST_FILE, digestClean, home, homeIds, LIGHTS, STALE_DAYS, isStale, cardTag, GROUPS, byGroup, recipients, appPkgs, lastDay, activity, unread, dayEvents, upcoming, durText, INVITES, waUrl, isPrivateKey, ago, greet, MIN, LIST_FILE, agentsPath, HOUR, DAY, IDEAS_DIR,
};
});
