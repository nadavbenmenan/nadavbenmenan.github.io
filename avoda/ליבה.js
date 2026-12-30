/* ליבה של "חיפוש עבודה": כל החישובים, בלי תלות בדפדפן.
   הדף טוען כ-window.ליבה (בדף: ל.xxx), והבדיקות ב-Node עם require.
   חלקים: עזר · זמן · הגדרות · משרות (חפיסה, החלטות, ביטול) · חברות (כבר הגשת) · הגשות · סטטיסטיקה · מקורות · קו"ח · סוכן · סנכרון.
   אין כאן שום נתון אישי: המשרות, ההגשות והמקורות מגיעים מהמאגר הפרטי, לא מהקוד. */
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

/* ---------- הגדרות ---------- */
const PREFS = [
  {k: 'morningOn', label: '🌅 תזכורת בוקר לעבור על המשרות החדשות', type: 'toggle', def: true},
  {k: 'morningAt', label: 'שעת תזכורת הבוקר', type: 'time', def: '07:30'},
  {k: 'ignoreDays', label: 'משרה שלא נגעתי בה נחשבת "התעלמות" אחרי', type: 'choice', def: 14, options: [[7, 'שבוע'], [14, 'שבועיים'], [30, 'חודש']]},
  {k: 'swipeAsk', label: 'אחרי ✓ (ימינה) לשאול "הגשת?" כשחוזרים', type: 'toggle', def: true},
  {k: 'noReason', label: 'אחרי ✕ (שמאלה) להציע סיבה (לא חובה)', type: 'toggle', def: true},
];
function pref(config, k) { const p = PREFS.find(x => x.k === k); return config && config[k] != null ? config[k] : p ? p.def : undefined; }

/* =====================================================================
   משרות: מה שהסוכן מצא (משרות.json במאגר הפרטי). הטלפון קורא בלבד, ומחליט עליהן (החלטות.json)
   ===================================================================== */
/** התחומים: שורה לכל אחד בבית, ופס בראש מצב הטינדר. הסדר כאן = הסדר במסך */
const DOMAINS = [
  {k: 'ba', name: 'ניתוח מערכות / BA', short: 'ניתוח מערכות', ic: '🧩'},
  {k: 'data', name: 'Data', short: 'Data', ic: '📊'},
  {k: 'bi', name: 'BI', short: 'BI', ic: '📈'},
  {k: 'pm', name: 'פרויקטים', short: 'פרויקטים', ic: '🗂️'},
  {k: 'other', name: 'אחר', short: 'אחר', ic: '💼'},
];
const domainName = k => (DOMAINS.find(d => d.k === k) || DOMAINS[DOMAINS.length - 1]).name;
/** תחום לפי טקסט (תפקיד או גרסת קו"ח), כשהסוכן לא כתב תחום או בהגשה ידנית */
function domainOf(text) {
  const t = String(text || '').toLowerCase();
  if (/\bbi\b|business intelligence|power ?bi|tableau|qlik|בי ?איי/.test(t)) return 'bi';
  if (/system analyst|business analyst|\bba\b|מנתח|מנתחת|ניתוח מערכות|אפיון|אנליסט(ית)? עסקי/.test(t)) return 'ba';
  if (/data|נתונים|דאטה|analyst|אנליסט/.test(t)) return 'data';
  if (/project|pmo|program|פרויקט|פרוייקט|תוכניות/.test(t)) return 'pm';
  return 'other';
}
/** תחום תקין מתוך הרשימה הנוכחית (גם כשהסוכן החליף את רשימת התחומים) */
function domainFix(k, text) {
  if (DOMAINS.some(d => d.k === k)) return k;
  const g = domainOf(text);
  return DOMAINS.some(d => d.k === g) ? g : DOMAINS[DOMAINS.length - 1].k;
}
/* ---------- הגדרות תצוגה שהסוכן משנה לפי בקשה בפידבק (סוכן.json ← app), מ-v3 ---------- */
const APP_DEF = {freshDays: 7, oldDays: 21, lowMatch: 40, perDay: 1.5, hide: [], notice: '', domains: null};
const CARD_FIELDS = ['location', 'exp', 'level', 'skills', 'salary', 'cv', 'source'];
const DOMAINS0 = DOMAINS.map(d => Object.assign({}, d));
let CFG = Object.assign({}, APP_DEF);
function appCfgClean(a) {
  a = a && typeof a === 'object' ? a : {};
  const n = (v, lo, hi, d) => Number.isFinite(+v) && v !== '' && v !== null ? clamp(+v, lo, hi) : d;
  const doms = (Array.isArray(a.domains) ? a.domains : []).filter(d => d && d.k && d.name).map(d => ({k: String(d.k), name: String(d.name), short: String(d.short || d.name), ic: String(d.ic || '💼')}));
  return {
    freshDays: n(a.freshDays, 0, 60, APP_DEF.freshDays), oldDays: n(a.oldDays, 1, 120, APP_DEF.oldDays),
    lowMatch: n(a.lowMatch, 0, 100, APP_DEF.lowMatch), perDay: n(a.perDay, 0, 10, APP_DEF.perDay),
    hide: (Array.isArray(a.hide) ? a.hide : []).filter(x => CARD_FIELDS.includes(x)), notice: String(a.notice || ''),
    domains: doms.length >= 2 ? doms : null,
  };
}
/** מחליף את ההגדרות הפעילות (ואת רשימת התחומים במקום, כי כולם מחזיקים את אותו מערך) */
function setAppCfg(a) {
  CFG = appCfgClean(a);
  DOMAINS.splice(0, DOMAINS.length, ...(CFG.domains || DOMAINS0).map(d => Object.assign({}, d)));
  return CFG;
}
const appCfg = () => CFG;
/** גיל המשרה בימים: מתאריך הפרסום, ואם אין, ממתי שהסוכן מצא אותה */
function jobAgeDays(j, now) {
  const t = Date.parse(j.postedAt || j.foundAt || '');
  return isNaN(t) ? 0 : Math.max(0, ((now == null ? Date.now() : now) - t) / DAY);
}
/** הדירוג: התאמה פחות קנס על כל יום אחרי freshDays. ישנה מ-oldDays או התאמה מתחת ל-lowMatch: בסוף */
function jobRank(j, now, cfg) {
  cfg = cfg || CFG;
  const age = jobAgeDays(j, now);
  return {tail: age > cfg.oldDays || j.match < cfg.lowMatch, score: j.match - Math.max(0, age - cfg.freshDays) * cfg.perDay, age};
}
/** צבע הכרטיס לפי אחוז התאמה (אושר בעיצוב): 85+ ירוק, 70–84 טורקיז, 55–69 ענבר, מתחת אפור */
const BANDS = [
  {k: 'g85', min: 85, name: '85%+', c: '#166534'},
  {k: 'g70', min: 70, name: '70–84%', c: '#0F766E'},
  {k: 'g55', min: 55, name: '55–69%', c: '#B45309'},
  {k: 'g0', min: -1, name: 'מתחת ל-55%', c: '#4B5563'},
];
const bandOf = m => BANDS.find(b => (+m || 0) >= b.min) || BANDS[3];
const LEVELS = {junior: 'ג׳וניור', mid: 'מנוסה', senior: 'בכיר', 'junior-mid': 'ג׳וניור–מנוסה', 'mid-senior': 'מנוסה–בכיר'};
const levelName = l => LEVELS[l] || l || '';
/** ניסיון נדרש: "1–2" / "3+" / "" */
function expText(e) {
  if (!e || (e.min == null && e.max == null)) return '';
  if (e.max == null) return e.min + '+';
  if (e.min == null || e.min === e.max) return String(e.max);
  return e.min + '–' + e.max;
}
/** קבוצת ניסיון לסטטיסטיקה */
function expBand(e) {
  const m = e && e.min != null ? +e.min : e && e.max != null ? +e.max : null;
  if (m == null || !isFinite(m)) return 'לא צוין';
  return m <= 1 ? '0–1 שנים' : m <= 3 ? '2–3 שנים' : '4+ שנים';
}
const cvFlag = lang => lang === 'en' ? '🇺🇸' : '🇮🇱';
/** הגרסה המומלצת בקצרה: "BA 🇺🇸" */
function cvShort(cv) {
  if (!cv || !cv.role) return '';
  const r = String(cv.role).replace('Business Analyst', 'BA').replace('Data Analyst', 'Data').replace('BI System Analyst', 'BI SA').replace('BI Analyst', 'BI').replace('Project Manager', 'PM').replace('Marketing Data & AI Analyst', 'Mkt AI').replace('Marketing Analyst', 'Mkt');
  return r + (cv.lang ? ' ' + cvFlag(cv.lang) : '');
}
const MODES = {office: 'משרד', hybrid: 'היברידי', remote: 'מהבית'};
const modeName = m => MODES[m] || m || '';
const SOURCE_KINDS = {site: '🌐 אתרים', agency: '🏢 חברות השמה', company: '🏭 חברות', facebook: '👥 פייסבוק', whatsapp: '💬 וואטסאפ', gov: '🏛️ ממשלה', other: '🔗 אחר'};

/** בלי תווי כיוון נסתרים (RLM/LRM וכו') שמבלבלים את התצוגה: "Proceed‏" ← "Proceed". מ-v12 */
const inv = t => String(t || '').replace(/[\u200e\u200f\u202a-\u202e\u2066-\u2069]/g, '').trim();
/** ניקוי קובץ המשרות מהסוכן: רק רשומות תקינות, ושדות בצורה שהדף מצפה לה */
function jobsClean(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const items = (Array.isArray(raw.items) ? raw.items : []).filter(j => j && j.id && (j.title || j.titleHe)).map(j => ({
    id: String(j.id), title: inv(j.title || j.titleHe || ''), titleHe: j.titleHe ? inv(j.titleHe) : '',
    company: inv(j.company || ''), location: String(j.location || ''), mode: j.mode || '',
    domain: domainFix(j.domain, (j.title || '') + ' ' + (j.titleHe || '')),
    match: clamp(Math.round(+j.match || 0), 0, 100), exp: j.exp && typeof j.exp === 'object' ? j.exp : null, level: j.level || '',
    skills: (Array.isArray(j.skills) ? j.skills : []).filter(s => s && s.n).slice(0, 5).map(s => ({n: String(s.n), ok: !!s.ok})),
    salary: j.salary ? String(j.salary) : '', cv: j.cv && j.cv.role ? {role: String(j.cv.role), lang: j.cv.lang === 'en' ? 'en' : 'he'} : null,
    source: String(j.source || ''), url: String(j.url || ''), postedAt: j.postedAt || '', foundAt: j.foundAt || '',
    lang: j.lang === 'en' ? 'en' : 'he', why: String(j.why || ''), missing: String(j.missing || ''), desc: String(j.desc || ''),
    reqs: (Array.isArray(j.reqs) ? j.reqs : []).map(String), stage: j.stage || '', paid: !!j.paid,
  }));
  return {v: 1, updatedAt: raw.updatedAt || '', run: raw.run && typeof raw.run === 'object' ? raw.run : null, items};
}

/** קישור ההגשה: באתרים שבהם הטופס מוסתר מאחורי כפתור, ישר לטופס. מ-v6: Secret Tel Aviv ← ?form=apply */
function applyUrl(u) {
  u = String(u || '');
  if (/^https?:\/\/jobs\.secrettelaviv\.com\/job\/[^?#]+\/?$/.test(u)) return u + '?form=apply#wpjb-scroll';
  return u;
}
/* ---------- מילוי טופס הגשה (מ-v7): אתרים עם טופס פשוט (בלי כניסה לחשבון) נפתחים בתוך האפליקציה,
   השדות מתמלאים מ"פרטים להגשה" וקו"ח המומלצים מצורפים. נדב בודק ולוחץ שליחה בעצמו ---------- */
/* נבדקו 18.12.2026 (דף משרה אמיתי מכל אתר): טופס עם שדה קו"ח, בלי כניסה לחשבון. דרושים IL ו-AllJobs: רק עם חשבון, לא כאן */
const FORM_SITES = [
  {k: 'stla', name: 'Secret Tel Aviv', test: /^https?:\/\/jobs\.secrettelaviv\.com\/job\//, lang: 'en'},
  {k: 'elad', name: 'אלעד מערכות', test: /^https?:\/\/careers\.eladsoft\.com\/jobs\//},
  {k: 'dialog', name: 'דיאלוג', test: /^https?:\/\/(www\.)?dialog\.co\.il\/.*jobpage/i},
  {k: 'matrix', name: 'מטריקס', test: /^https?:\/\/(www\.)?matrix\.co\.il\/jobs\//},
  {k: 'aman', name: 'אמן', test: /^https?:\/\/(www\.)?aman\.co\.il\/careers\//},
  {k: 'nisha', name: 'נישה', test: /^https?:\/\/(www\.)?nisha\.co\.il\/job\//},
  {k: 'gotfriends', name: 'Gotfriends', test: /^https?:\/\/(www\.)?gotfriends\.co\.il\/jobslobby\//},
];
const formSite = u => FORM_SITES.find(f => f.test.test(String(u || ''))) || null;
const ME_FIELDS = [['first', 'שם פרטי'], ['last', 'שם משפחה'], ['firstEn', 'שם פרטי באנגלית'], ['lastEn', 'שם משפחה באנגלית'], ['email', 'מייל'], ['phone', 'טלפון']];
function meClean(m) {
  m = m && typeof m === 'object' ? m : {};
  const o = {}; for (const [k] of ME_FIELDS) o[k] = String(m[k] || '').trim();
  return o;
}
const meOk = m => ['first', 'last', 'email', 'phone'].every(k => !!meClean(m)[k]);
/** הפרטים: מהמאגר הפרטי (פרטים.json), ומה שנדב שינה בטלפון גובר */
function meMerge(repo, local) {
  const a = meClean(repo), b = meClean(local), o = {};
  for (const [k] of ME_FIELDS) o[k] = b[k] || a[k];
  return o;
}
/** איזו גרסה לצרף: המומלצת בכרטיס, בשפה שהאתר דורש אם יש כזו */
function formCv(job, cvs) {
  const role = job && job.cv && job.cv.role; if (!role) return null;
  const r = (cvs || []).find(x => x.role === role); if (!r) return null;
  const want = (formSite(job.url) || {}).lang || job.cv.lang || 'he';
  const lang = r[want] ? want : r.he ? 'he' : r.en ? 'en' : null;
  return lang ? {role, lang, path: r[lang].path, name: r[lang].name} : null;
}
/** רץ בתוך דף האתר (לא בדף שלנו): ממלא שדות ריקים לפי התווית, מצרף קובץ, ומדווח. בלי תלות בשום דבר מבחוץ */
function formFill(doc, me, cv) {
  const W = doc.defaultView, out = [], norm = t => String(t || '').toLowerCase().replace(/\s+/g, ' ');
  const labelOf = el => labelTxt(el) + ' ' + norm((el.name || '') + ' ' + (el.id || ''));
  const labelTxt = el => {
    let t = '';
    if (el.id) { const l = doc.querySelector('label[for="' + (W.CSS && W.CSS.escape ? W.CSS.escape(el.id) : el.id) + '"]'); if (l) t += ' ' + l.textContent; }
    const pl = el.closest('label'); if (pl) t += ' ' + pl.textContent;
    if (!t.trim()) { let a = el.parentElement; for (let i = 0; i < 3 && a; i++, a = a.parentElement) { const l = a.querySelector('label'); if (l && a.querySelectorAll('input,textarea,select').length === 1) { t += ' ' + l.textContent; break; } } }
    return norm(t + ' ' + (el.getAttribute('placeholder') || '') + ' ' + (el.getAttribute('aria-label') || ''));
  };
  // שם בעברית אם השדה בעברית (תווית/placeholder), אחרת באנגלית. בלי תווית: לפי שפת הדף
  const pageHe = /^he|^iw/i.test(doc.documentElement.lang || '') || (doc.documentElement.dir || doc.body && doc.body.dir || '').toLowerCase() === 'rtl';
  const isHe = el => { const t = labelTxt(el); return /[\u0590-\u05FF]/.test(t) ? true : /[a-z]/.test(t) ? false : pageHe; };
  const RULES = [
    ['first', /first.?name|given.?name|(^|[^a-z])fname|שם פרטי/],
    ['last', /last.?name|family.?name|surname|(^|[^a-z])lname|שם משפחה/],
    ['email', /e-?mail|מייל|דוא"?ל|דואר אלקטרוני/],
    ['phone', /phone|mobile|cell|טלפון|נייד/],
    ['full', /full.?name|your.?name|applicant.?name|\bname\b|שם מלא|^ *שם *$/],
  ];
  const en = {first: me.firstEn || me.first, last: me.lastEn || me.last};
  const VAL = he => ({first: he ? me.first : en.first, last: he ? me.last : en.last, email: me.email, phone: me.phone,
    full: ((he ? me.first : en.first) + ' ' + (he ? me.last : en.last)).trim()});
  const set = (el, v) => {
    const P = el.tagName === 'TEXTAREA' ? W.HTMLTextAreaElement.prototype : W.HTMLInputElement.prototype;
    Object.getOwnPropertyDescriptor(P, 'value').set.call(el, v);
    el.dispatchEvent(new W.Event('input', {bubbles: true})); el.dispatchEvent(new W.Event('change', {bubbles: true}));
  };
  // רק בטפסים שיש בהם שדה קובץ (טופס ההגשה), לא בחיפוש, בכניסה לחשבון או ב"צור קשר". אין טופס כזה: כל הדף
  const scopes = [...doc.querySelectorAll('form')].filter(fm => fm.querySelector('input[type=file]'));
  const pick = sel => scopes.length ? scopes.flatMap(fm => [...fm.querySelectorAll(sel)]) : [...doc.querySelectorAll(sel)];
  const TRAP = /leave this field blank|honeypot|website|url|linkedin|otp|captcha|search|חיפוש|keyword|משרה|password|סיסמ/;
  const ins = pick('input:not([type=hidden]):not([type=checkbox]):not([type=radio]):not([type=submit]):not([type=button]):not([type=file]):not([type=url]):not([type=password]):not([type=search])').filter(el => !el.disabled && !el.readOnly && !TRAP.test(labelOf(el)));
  const used = new Set();
  for (const el of ins) {
    const t = labelOf(el), ty = (el.type || '').toLowerCase();
    let k = ty === 'email' ? 'email' : ty === 'tel' ? 'phone' : null;
    if (!k) for (const [kk, re] of RULES) if (re.test(t)) { k = kk; break; }
    const v = k ? VAL(isHe(el))[k] : '';
    if (!k || !v) continue;
    if (k === 'full' && (used.has('first') || used.has('last'))) continue;
    if (!el.value) set(el, v);
    if (el.value === v) { used.add(k); if (!out.includes(k)) out.push(k); }
  }
  if (cv && cv.b64) {
    const all = [...doc.querySelectorAll('input[type=file]')], cvLike = all.filter(el => /cv|resume|קורות|קו"?ח|curriculum|file/.test(labelOf(el)));
    const targets = cvLike.length ? cvLike : all.length === 1 ? all : [];
    let ok = false;
    for (const f of targets) {
      if (f.files && f.files.length) { ok = true; continue; }
      try {
        const bin = W.atob(cv.b64), u8 = new W.Uint8Array(bin.length); for (let i = 0; i < bin.length; i++) u8[i] = bin.charCodeAt(i);
        const dt = new W.DataTransfer(); dt.items.add(new W.File([u8], cv.name || 'CV.pdf', {type: 'application/pdf'}));
        f.files = dt.files; f.dispatchEvent(new W.Event('input', {bubbles: true})); f.dispatchEvent(new W.Event('change', {bubbles: true}));
      } catch (e) { }
      if (f.files && f.files.length) ok = true;
    }
    if (ok) out.push('cv');
  }
  for (const fm of doc.querySelectorAll('form')) {
    if (fm.dataset.avoda || !fm.querySelector('input[type=file]')) continue;
    fm.dataset.avoda = '1';
    fm.addEventListener('submit', () => { try { W.AvodaForm && W.AvodaForm.submitted(); } catch (e) { } W.__avodaSubmitted = true; });
  }
  try { W.AvodaForm && W.AvodaForm.filled(out.join(',')); } catch (e) { }
  return out;
}
/** הסקריפט שהדפדפן שבתוך האפליקציה מריץ בכל דף: ממלא, ומנסה שוב כמה פעמים (טפסים שנטענים מאוחר) */
function formFillJs(me, cv) {
  return '(function(){var me=' + JSON.stringify(meClean(me)) + ',cv=' + JSON.stringify(cv || null) + ',n=0;var f=' + formFill.toString() +
    ';function go(){try{f(document,me,cv);}catch(e){} if(++n<8)setTimeout(go,900);} go();})();';
}
const FILLED_NAMES = {first: 'שם פרטי', last: 'שם משפחה', full: 'שם', email: 'מייל', phone: 'טלפון', cv: 'קו"ח'};

/* ---------- החלטות על משרות: apply (✓ הוגש), no (✕), skip (⏭), save (🔖), open (✓ נפתח, עוד לא ענה "הגשת?") ---------- */
const ACTS = {apply: {ic: '✓', name: 'הוגש'}, no: {ic: '✕', name: 'הוסר'}, skip: {ic: '⏭', name: 'דולג'}, save: {ic: '🔖', name: 'נשמר'}, open: {ic: '↗', name: 'נפתח'}};
const decisionOf = (decisions, jobId) => live(decisions).find(d => d.id === jobId) || null;
function decMap(decisions) { const m = new Map(); for (const d of live(decisions)) m.set(d.id, d); return m; }
/** החפיסה: משרות שעוד לא החלטתי עליהן (או שמורות, ב"שמורות"), בתחום.
 *  מ-v4: רק לפי אחוז התאמה, מהגבוה לנמוך (בתיקו: החדשה קודם). משרה שאי אפשר להגיש אליה בלי תשלום (paid, למשל AllJobs VIP) לא מוצגת */
/** סיווגים מחוץ ל"פנויות" (מ-v16): חברה שכבר הגשתי אליה, דרישת ניסיון גבוהה משלי, משרד רחוק (רק היברידי/מהבית נכנס מהסוכן).
 *  משרה בסיווג לא נספרת ב"מחכות" ולא בשורות התחומים, ויש לה שורה משלה */
const CLASSES = [
  {k: 'applied', name: 'חברות שכבר הגשתי אליהן', short: '📮 הגשתי', ic: '📮'},
  {k: 'exp', name: 'דורשות יותר ניסיון', short: '🧭 ניסיון', ic: '🧭'},
  {k: 'far', name: 'רחוק (היברידי)', short: '🚗 רחוק', ic: '🚗'},
];
const FAR_RX = /חיפה|קריות|קריית אתא|קריית ביאליק|נהריה|תפן|חדרה|קיסריה|ירושלים|בית שמש|מבשרת|באר שבע|אשדוד|אשקלון|כרמיאל|עכו|יוקנעם|נצרת|עפולה|טבריה|צפת|אילת/g;
const NEAR_RX = /תל אביב|ת"א|גוש דן|מרכז|פתח תקו|ראשון|ראש העין|לוד|רמלה|שוהם|איירפורט|שדה התעופה|הרצליה|כפר סבא|רעננה|הוד השרון|רמת השרון|השרון|רמת גן|גבעתיים|בני ברק|חולון|בת ים|אור יהודה|יהוד|מודיעין|נתניה|רחובות|נס ציונה|שפלה|יקום|בית דגן|באר יעקב|גבעת שמואל|כוכב יאיר|עטרות/;
/** רחוק: יש במיקום מקום רחוק, ואין בו אף מקום במרכז */
function isFar(j) {
  const l = String((j && j.location) || '');
  return !!l.match(FAR_RX) && !NEAR_RX.test(l.replace(FAR_RX, ''));
}
/** הסיווג של משרה: 'applied' / 'exp' / 'far' / '' (פנויה). applied = פונקציה job → האם כבר הגשתי לחברה */
function jobClass(j, applied) {
  if (applied && applied(j)) return 'applied';
  if (j.exp && j.exp.ok === false) return 'exp';
  if (isFar(j)) return 'far';
  return '';
}
function deckView(jobs, decisions, o) {
  o = o || {};
  const dm = decMap(decisions), isCls = CLASSES.some(c => c.k === o.domain);
  return (jobs || []).filter(j => {
    const d = dm.get(j.id);
    if (j.paid) return false;
    if (o.source && j.source !== o.source) return false;
    if (o.saved) return d && d.act === 'save';
    if (d && d.act !== 'open') return false;
    const c = jobClass(j, o.applied);
    if (isCls) return c === o.domain;
    if (c) return false;
    return !o.domain || o.domain === 'all' || j.domain === o.domain;
  }).map(j => [j, jobAgeDays(j, o.now)]).sort(([a, ga], [b, gb]) => (b.match - a.match) || (ga - gb) || (a.id < b.id ? -1 : 1)).map(x => x[0]);
}
/** הבית במצב השורות: שורה לכל תחום שיש בו משרות, ואז "הכול" ו"שמורות להמשך" */
function homeRows(jobs, decisions, now, source, applied) {
  const rows = DOMAINS.map(d => Object.assign({}, d, {list: deckView(jobs, decisions, {domain: d.k, now, source, applied})})).filter(r => r.list.length);
  const all = deckView(jobs, decisions, {domain: 'all', now, source, applied}), saved = deckView(jobs, decisions, {saved: true, now, source});
  if (all.length && rows.length > 1) rows.push({k: 'all', name: 'הכול', short: 'הכול', ic: '🗃️', list: all});
  for (const c of CLASSES) { const list = deckView(jobs, decisions, {domain: c.k, now, source, applied}); if (list.length) rows.push(Object.assign({cls: true}, c, {list})); }
  if (saved.length) rows.push({k: 'saved', name: 'שמורות להמשך', short: 'שמורות', ic: '🔖', list: saved});
  return rows;
}
/** סינון לפי אתר (מ-v8): כמה משרות מחכות מכל מקור, מהגדול לקטן. form = יש בו מילוי טופס אוטומטי */
function sourceCounts(jobs, decisions, applied) {
  const m = new Map();
  for (const j of deckView(jobs, decisions, {domain: 'all', applied})) {
    const k = j.source || 'אחר', x = m.get(k) || {name: k, n: 0, form: false};
    x.n++; if (formSite(j.url)) x.form = true; m.set(k, x);
  }
  return [...m.values()].sort((a, b) => b.n - a.n || a.name.localeCompare(b.name));
}
/** החלטה חדשה + רשומת "ביטול" לערימת הקודם: מה היה לפני (או כלום) */
function decide(decisions, jobId, act, extra, at) {
  const prev = decisionOf(decisions, jobId);
  const rec = stamp(Object.assign({id: jobId, act, at: nowIso(at), deleted: false}, extra || {}), at);
  return {rec, undo: {jobId, prev: prev ? Object.assign({}, prev) : null, act, at: nowIso(at)}};
}
/** ביטול פעולה מהערימה: מחזיר את רשומת ההחלטה הקודמת (או מחיקה) */
function undoRec(u, at) {
  if (!u) return null;
  return u.prev ? stamp(Object.assign({}, u.prev, {deleted: false}), at) : stamp({id: u.jobId, act: u.act, deleted: true}, at);
}

/* ---------- חברות: זיהוי "כבר הגשת", גם בשם אחר או בתרגום ---------- */
const CO_STOP = /\b(ltd|inc|llc|corp|co|group|limited|technologies|technology|tech|systems|solutions|israel|il|the)\b|בע"?מ|בעמ|קבוצת|ישראל|טכנולוגיות|מערכות|פתרונות/g;
function companyKey(name) {
  let s = String(name || '').toLowerCase().replace(/[֑-ׇ]/g, '').replace(/[ךםןףץ]/g, c => ({ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ'})[c]);
  s = s.replace(/[״"׳'`]/g, '').replace(CO_STOP, ' ').replace(/[^\p{L}\p{N}]+/gu, '');
  return s || String(name || '').toLowerCase().replace(/\s+/g, '');
}
/** איחוד כינויים: זוגות [א, ב] שאישרתי (או שהסוכן מצא ואישרתי) → כל השמות של אותה חברה לאותו מפתח */
function aliasRoot(aliases) {
  const p = new Map(), f = k => { while (p.has(k) && p.get(k) !== k) k = p.get(k); return k; };
  for (const a of aliases || []) {
    if (!a || a.deleted || a.no) continue;
    const x = f(companyKey(a.a)), y = f(companyKey(a.b));
    if (x !== y) p.set(x < y ? y : x, x < y ? x : y);
  }
  return name => f(companyKey(name));
}
/** כל ההגשות לחברה של המשרה. notSame: מזהי משרות שסימנתי "זו לא אותה חברה" */
function appliedTo(subs, company, aliases, opts) {
  opts = opts || {};
  if (!company || (opts.notSame && opts.notSame.has(opts.jobId))) return [];
  const root = opts.root || aliasRoot(aliases), k = root(company);
  return live(subs).filter(s => s.company && root(s.company) === k).sort((a, b) => (b.date || '').localeCompare(a.date || ''));
}
/** הצעות לאיחוד: שמות הגשות שנראים אותה חברה אבל לא אוחדו (הסוכן מוסיף גם תרגומים) */
function aliasHints(subs, aliases) {
  const root = aliasRoot(aliases), names = [...new Set(live(subs).map(s => s.company).filter(Boolean))], out = [];
  const done = new Set((aliases || []).filter(a => a && !a.deleted).map(a => [companyKey(a.a), companyKey(a.b)].sort().join('|')));
  for (let i = 0; i < names.length; i++) for (let j = i + 1; j < names.length; j++) {
    const a = names[i], b = names[j], ka = companyKey(a), kb = companyKey(b);
    if (root(a) === root(b) || done.has([ka, kb].sort().join('|'))) continue;
    if (ka.length >= 3 && kb.length >= 3 && (ka.includes(kb) || kb.includes(ka))) out.push({a, b});
  }
  return out;
}

/* =====================================================================
   הגשות (הגשות.json במאגר הפרטי, והטלפון כותב)
   ===================================================================== */
const STATUSES = [
  {k: 'sent', name: 'נשלח', cls: 'w'}, {k: 'wait', name: 'בהמתנה', cls: 'w'}, {k: 'interview', name: 'ראיון', cls: 'i'},
  {k: 'rejected', name: 'נדחה', cls: 'r'}, {k: 'offer', name: 'התקבל', cls: 'g'},
];
const statusOf = k => STATUSES.find(s => s.k === k) || STATUSES[0];
/** תגובה = כל מה שאחרי "נשלח/בהמתנה" */
const responded = s => ['interview', 'rejected', 'offer'].includes(s && s.status);
function subsView(subs, o) {
  o = o || {};
  const q = String(o.q || '').trim().toLowerCase();
  return live(subs).filter(s => (!o.status || o.status === 'all' || s.status === o.status)
    && (!q || [s.company, s.role, s.cv && s.cv.role, s.notes, s.source].some(x => String(x || '').toLowerCase().includes(q))))
    .sort((a, b) => (b.date || '').localeCompare(a.date || '') || (b.updatedAt || '').localeCompare(a.updatedAt || ''));
}
/** 13 ההגשות מהמעקב הישן (קוח/מעקב הגשות/הגשות.json) → הגשות באפליקציה */
const OLD_STATUS = {'נשלח': 'sent', 'בהמתנה': 'wait', 'ראיון': 'interview', 'נדחה': 'rejected', 'התקבל': 'offer'};
function migrateOld(list) {
  return (Array.isArray(list) ? list : []).filter(r => r && r.id && r['חברה']).map(r => ({
    id: 'old-' + r.id, company: String(r['חברה']), companyAlt: [r['שם_עברית'], r['שם_אנגלית']].filter(Boolean),
    role: String(r['תפקיד'] || ''), cv: r['גרסה'] ? {role: String(r['גרסה']), lang: ''} : null,
    status: OLD_STATUS[r['סטטוס']] || 'sent', date: /^\d{4}-\d{2}-\d{2}$/.test(r['תאריך'] || '') ? r['תאריך'] : '',
    url: String(r['קישור'] || ''), notes: String(r['הערות'] || ''), source: 'מעקב ישן', jobId: '', domain: domainOf((r['תפקיד'] || '') + ' ' + (r['גרסה'] || '')),
    updatedAt: (String(r['עודכן'] || '').replace(' ', 'T') || '2026-10-01T00:00') + ':00.000Z', deleted: false,
  }));
}
/** הגשה ממשרה (✓ "הגשתי") */
function subFromJob(job, at) {
  return {id: 'sub-' + job.id, company: job.company, role: job.titleHe || job.title, cv: job.cv ? Object.assign({}, job.cv) : null, status: 'sent',
    date: todayIL(at), url: job.url, notes: '', source: job.source, jobId: job.id, domain: job.domain, match: job.match, updatedAt: nowIso(at), deleted: false};
}

/* =====================================================================
   סטטיסטיקה
   ===================================================================== */
/** מה קרה לכל משרה: apply/no/skip/save/ignored (לא נגעתי X ימים)/new (עוד לא) */
function jobOutcome(job, dm, now, ignoreDays) {
  const d = dm.get(job.id);
  if (d && d.act !== 'open') return d.act;
  const t = Date.parse(job.foundAt || '') || 0;
  return t && (now - t) > (ignoreDays || 14) * DAY ? 'ignored' : 'new';
}
const STAGE_KEYS = ['apply', 'no', 'skip', 'save', 'ignored'];
const STAT_BY = {
  domain: {name: 'תחום', f: j => domainName(j.domain)},
  exp: {name: 'ניסיון נדרש', f: j => expBand(j.exp)},
  level: {name: 'רמה', f: j => levelName(j.level) || 'לא צוין'},
  source: {name: 'מקור', f: j => j.source || 'לא ידוע'},
  band: {name: 'אחוז התאמה', f: j => bandOf(j.match).name},
  lang: {name: 'שפת המשרה', f: j => j.lang === 'en' ? 'אנגלית' : 'עברית'},
};
/** שלב ההגשה: לכל קבוצה כמה הוגשו/הוסרו/דולגו/נשמרו/התעלמות (בלי "חדש") */
function stageStats(jobs, decisions, by, now, ignoreDays) {
  const dm = decMap(decisions), f = (STAT_BY[by] || STAT_BY.domain).f, m = new Map();
  const tot = {apply: 0, no: 0, skip: 0, save: 0, ignored: 0, new: 0, found: 0};
  for (const j of jobs || []) {
    const o = jobOutcome(j, dm, now, ignoreDays); tot[o]++; tot.found++;
    if (o === 'new') continue;
    const k = f(j); if (!m.has(k)) m.set(k, {label: k, apply: 0, no: 0, skip: 0, save: 0, ignored: 0, n: 0});
    const r = m.get(k); r[o]++; r.n++;
  }
  return {rows: [...m.values()].sort((a, b) => b.n - a.n || (a.label < b.label ? -1 : 1)), tot};
}
const ADV_BY = {
  cv: {name: 'גרסת קו"ח', f: s => s.cv && s.cv.role ? cvShort(s.cv) : 'לא צוין'},
  source: {name: 'מקור', f: s => s.source || 'לא ידוע'},
  domain: {name: 'תחום', f: s => domainName(s.domain || domainOf((s.role || '') + ' ' + (s.cv && s.cv.role || '')))},
};
/** שלב מתקדם: מההגשות, תגובה/ראיון/נדחה/הצעה לפי קבוצה, וזמן ממוצע עד תגובה */
function advStats(subs, by) {
  const f = (ADV_BY[by] || ADV_BY.cv).f, m = new Map(), L = live(subs);
  const tot = {n: L.length, resp: 0, interview: 0, rejected: 0, offer: 0, days: null};
  const gaps = [];
  for (const s of L) {
    const k = f(s); if (!m.has(k)) m.set(k, {label: k, n: 0, resp: 0, interview: 0, rejected: 0, offer: 0});
    const r = m.get(k); r.n++;
    if (responded(s)) { r.resp++; tot.resp++; }
    if (s.status === 'interview') { r.interview++; tot.interview++; }
    if (s.status === 'rejected') { r.rejected++; tot.rejected++; }
    if (s.status === 'offer') { r.offer++; tot.offer++; }
    if (responded(s) && s.date && s.respAt) gaps.push(daysBetween(s.date, s.respAt));
  }
  if (gaps.length) tot.days = Math.round(gaps.reduce((a, b) => a + b, 0) / gaps.length);
  return {rows: [...m.values()].sort((a, b) => b.n - a.n || (a.label < b.label ? -1 : 1)), tot};
}

/* =====================================================================
   מקורות: מה שהסוכן קורא לבד, ומה שאני עובר בעצמי (פייסבוק, וואטסאפ, אתרים שחוסמים)
   ===================================================================== */
function sourcesClean(raw) {
  const items = (raw && Array.isArray(raw.items) ? raw.items : []).filter(s => s && s.id && s.name).map(s => ({
    id: String(s.id), name: String(s.name), kind: SOURCE_KINDS[s.kind] ? s.kind : 'other', url: String(s.url || ''), area: String(s.area || ''),
    domain: String(s.domain || ''), access: s.access === 'agent' ? 'agent' : 'me', why: String(s.why || ''), last: s.last || null,
  }));
  return {v: 1, updatedAt: raw && raw.updatedAt || '', items};
}
/** מ-v3: "הסוכן קורא" = רק מקור שהסוכן באמת משך ממנו משרות בריצה האחרונה. כל השאר (גם מה שנפתח בלי משרות) = צריך לעבור */
const srcAccess = s => s.access === 'agent' && s.last && s.last.ok && +s.last.n > 0 ? 'agent' : 'me';
/** קבוצות לפי סוג, עם "עברתי" לכל מקור (visited: {id: 'YYYY-MM-DD'}). removed: מקורות שמחקתי */
function sourcesView(src, visited, access, date, removed) {
  const g = new Map(), rm = new Set(removed || []);
  for (const s of (src || []).filter(x => srcAccess(x) === access && !rm.has(x.id))) {
    if (!g.has(s.kind)) g.set(s.kind, {kind: s.kind, name: SOURCE_KINDS[s.kind], list: []});
    const v = visited && visited[s.id];
    g.get(s.kind).list.push(Object.assign({}, s, {visited: v || '', today: v === date}));
  }
  const order = Object.keys(SOURCE_KINDS);
  for (const x of g.values()) x.list.sort((a, b) => (a.today - b.today) || ((a.visited || '') < (b.visited || '') ? -1 : (a.visited || '') > (b.visited || '') ? 1 : 0) || a.name.localeCompare(b.name));
  return [...g.values()].sort((a, b) => order.indexOf(a.kind) - order.indexOf(b.kind));
}

/* =====================================================================
   קו"ח: מהמאגר הפרטי cv, תיקייה לכל תפקיד, עברית ואנגלית
   ===================================================================== */
const CV_ROOT = 'קוח מוכנים';
const CV_ICONS = {'Data Analyst': '📊', 'BI Analyst': '📈', 'BI System Analyst': '🧮', 'Business Analyst': '🧩', 'Marketing Analyst': '📣', 'Marketing Data & AI Analyst': '🤖', 'Project Manager': '🗂️'};
/** מרשימת הקבצים במאגר (נתיבים) → תפקידים עם קובץ עברית ואנגלית */
function cvList(paths) {
  const m = new Map();
  for (const p of paths || []) {
    const x = String(p.path || p); const parts = x.split('/');
    if (parts.length !== 3 || parts[0] !== CV_ROOT || !/\.pdf$/i.test(parts[2])) continue;
    const role = parts[1]; if (!m.has(role)) m.set(role, {role, ic: CV_ICONS[role] || '📄', he: null, en: null});
    const r = m.get(role), lang = /[֐-׿]/.test(parts[2]) ? 'he' : 'en';
    r[lang] = {path: x, size: p.size || 0, name: parts[2]};
  }
  const order = Object.keys(CV_ICONS);
  return [...m.values()].sort((a, b) => (order.indexOf(a.role) + 1 || 99) - (order.indexOf(b.role) + 1 || 99) || a.role.localeCompare(b.role));
}

/* =====================================================================
   מהטלפון לסוכן (מהטלפון.json): תשובות לשאלות, פידבק, הערות לגרסאות, "שכח", איחוד חברות, "עברתי", "לא אותה חברה"
   כל רשומה עם id ו-updatedAt, ומיזוג רגיל. הסוכן רק קורא את הקובץ הזה.
   ===================================================================== */
const NOTE_KINDS = ['answer', 'feedback', 'cvnote', 'forget', 'alias', 'visited', 'notsame', 'srcdel'];
const notesOf = (notes, kind) => live(notes).filter(n => n.kind === kind);
/** הסוכן (סוכן.json): שאלות פתוחות = כאלה שעוד לא עניתי עליהן */
function agentClean(raw) {
  const arr = k => (raw && Array.isArray(raw[k]) ? raw[k] : []).filter(x => x && x.id);
  return {
    v: 1, updatedAt: raw && raw.updatedAt || '', run: raw && raw.run && typeof raw.run === 'object' ? raw.run : null,
    questions: arr('questions').map(q => ({id: String(q.id), q: String(q.q || ''), opts: (Array.isArray(q.opts) ? q.opts : []).map(String), at: q.at || ''})),
    learned: arr('learned').map(x => ({id: String(x.id), text: String(x.text || ''), at: x.at || ''})),
    cvTips: arr('cvTips').map(x => ({id: String(x.id), role: String(x.role || ''), text: String(x.text || ''), at: x.at || ''})),
    aliases: arr('aliases').map(x => ({id: String(x.id), a: String(x.a || ''), b: String(x.b || ''), why: String(x.why || '')})),
    runs: arr('runs').slice(-20),
    imgDone: arr('imgDone').map(x => ({id: String(x.id), text: String(x.text || ''), added: +x.added || 0, at: x.at || ''})).slice(-20),
    replies: arr('replies').map(x => ({id: String(x.id), fid: String(x.fid || ''), text: String(x.text || ''), done: x.done !== false, at: x.at || ''})),
    app: appCfgClean(raw && raw.app),
  };
}
const openQuestions = (agent, notes) => (agent && agent.questions || []).filter(q => !live(notes).some(n => n.kind === 'answer' && n.qid === q.id));
const learnedView = (agent, notes) => (agent && agent.learned || []).filter(x => !live(notes).some(n => n.kind === 'forget' && n.lid === x.id));
/** כינויים פעילים: מה שהסוכן הציע ואישרתי, ומה שאיחדתי בעצמי */
function aliasesActive(agent, notes) {
  const ok = notesOf(notes, 'alias');
  const out = ok.filter(n => !n.no).map(n => ({a: n.a, b: n.b}));
  return out;
}
/** הצעות איחוד מהסוכן שעוד לא עניתי עליהן */
const aliasPending = (agent, notes) => (agent && agent.aliases || []).filter(x => !notesOf(notes, 'alias').some(n => n.sid === x.id));

/* ---------- ייצוא לאקסל ---------- */
function subsRows(subs) {
  return [['חברה', 'תפקיד', 'גרסה', 'שפה', 'סטטוס', 'תאריך', 'מקור', 'קישור', 'הערות'],
    ...subsView(subs).map(s => [s.company, s.role, s.cv && s.cv.role || '', s.cv && s.cv.lang ? (s.cv.lang === 'en' ? 'English' : 'עברית') : '', statusOf(s.status).name, s.date, s.source || '', s.url || '', s.notes || ''])];
}
function jobsRows(jobs, decisions, now, ignoreDays) {
  const dm = decMap(decisions), n = {apply: 'הוגש', no: 'הוסר', skip: 'דולג', save: 'נשמר', ignored: 'התעלמות', new: 'חדש'};
  return [['כותרת', 'חברה', 'תחום', 'התאמה', 'ניסיון', 'רמה', 'מקור', 'נמצאה', 'מה עשיתי', 'קישור'],
    ...(jobs || []).map(j => [j.titleHe || j.title, j.company, domainName(j.domain), j.match, expText(j.exp), levelName(j.level), j.source, String(j.foundAt || '').slice(0, 10), n[jobOutcome(j, dm, now, ignoreDays)], j.url])];
}
/** "לפני 6 שעות" / "אתמול" / "לפני 3 ימים" */
function ago(iso, now) {
  const t = Date.parse(iso || ''); if (!t) return '';
  const h = Math.floor(((now ?? Date.now()) - t) / HOUR);
  if (h < 1) return 'עכשיו'; if (h < 24) return h === 1 ? 'לפני שעה' : `לפני ${h} שעות`;
  const d = Math.floor(h / 24); return d === 1 ? 'אתמול' : `לפני ${d} ימים`;
}

/* ---------- סנכרון למאגר הפרטי (GitHub, Contents API) ----------
   הטלפון כותב: הגשות.json, החלטות.json, מהטלפון.json.  הסוכן כותב: משרות.json, סוכן.json, מקורות.json. */
/* מ-v17: הנתונים במאגר cv, בתיקייה "חיפוש עבודה/נתונים" (קודם: מאגר נפרד avoda-data) */
const REPO = {owner: 'nadavbenmenan', name: 'cv', branch: 'main', root: 'חיפוש עבודה/נתונים', flow: 'avoda.yml'};
const CV_REPO = {owner: 'nadavbenmenan', name: 'cv', branch: 'main'};
const repoUrl = (path, repo) => `https://api.github.com/repos/${(repo || REPO).owner}/${(repo || REPO).name}/contents/${encodeURIComponent(((repo || REPO).root ? (repo || REPO).root + '/' : '') + path).replace(/%2F/g, '/')}`;
const fileOut = (items, at) => ({v: 1, at: nowIso(at), items: mergeById(items, []).sort((a, b) => a.id < b.id ? -1 : 1)});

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

return {
  SEC, MIN, HOUR, DAY, pad, clamp, uid, nowIso, stamp, num, mergeById, live,
  TZ_IL, tzOffset, zonedMs, localParts, todayIL, addDays, daysBetween, DAY_NAMES, HE_MONTHS, weekday, dayShort, dayLong, validTime, weekStart, minText, mmss,
  PREFS, pref,
  DOMAINS, domainName, domainOf, domainFix, APP_DEF, CARD_FIELDS, appCfgClean, setAppCfg, appCfg, jobAgeDays, jobRank, BANDS, bandOf, LEVELS, levelName, expText, expBand, cvFlag, cvShort, MODES, modeName, SOURCE_KINDS,
  jobsClean, inv, applyUrl, sourceCounts, FORM_SITES, formSite, ME_FIELDS, meClean, meOk, meMerge, formCv, formFill, formFillJs, FILLED_NAMES, ACTS, decisionOf, decMap, deckView, homeRows, CLASSES, isFar, jobClass, decide, undoRec,
  companyKey, aliasRoot, appliedTo, aliasHints,
  STATUSES, statusOf, responded, subsView, migrateOld, subFromJob,
  jobOutcome, STAGE_KEYS, STAT_BY, stageStats, ADV_BY, advStats,
  sourcesClean, srcAccess, sourcesView, CV_ROOT, CV_ICONS, cvList,
  NOTE_KINDS, notesOf, agentClean, openQuestions, learnedView, aliasesActive, aliasPending,
  subsRows, jobsRows, ago,
  REPO, CV_REPO, repoUrl, b64encode, b64decode, fileOut,
};
});
