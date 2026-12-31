/* ליבה של "כושר": כל החישובים, בלי תלות בדפדפן.
   הדף טוען כ-window.ליבה (בדף: ל.xxx), והבדיקות ב-Node עם require.
   חלקים: עזר · זמן · הגדרות · תרגילים · תוכנית לפי ימים · יומן (מה עשיתי) · מצב אימון · התקדמות · ייבוא רכיבות · סנכרון (מאגר פרטי).
   אין כאן שום פרט רפואי: התוכנית וההיסטוריה מגיעות מהמאגר הפרטי, לא מהקוד. */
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

/* ---------- הגדרות (מהתבנית ומאופניים: קול, מסך, מוזיקה) ---------- */
const PREFS = [
  // קול (כמו באופניים): אפשר לכבות הכול. כבוי בדיפולט בכושר (הלוגיקה שאושרה 13.12.2026)
  {k: 'voice', label: '🔊 הקראה באימון ("סדרה 2", "מנוחה נגמרה"). כבוי = שקט לגמרי. המוזיקה רק מונמכת לרגע', type: 'toggle', def: false},
  {k: 'voiceVol', label: '🔉 עוצמת הקול', type: 'range', def: 7, min: 1, max: 10},
  {k: 'voiceRate', label: 'מהירות הדיבור', type: 'choice', def: '1.4', options: [['0.9', 'איטי'], ['1.15', 'רגיל'], ['1.4', 'מהיר'], ['1.7', 'מהיר מאוד'], ['2', 'הכי מהיר']]},
  {k: 'voicePitch', label: 'גובה הקול', type: 'choice', def: '1', options: [['0.8', 'נמוך'], ['1', 'רגיל'], ['1.2', 'גבוה']]},
  {k: 'voicePick', label: 'סוג הקול', type: 'voice', def: ''},
  {k: 'music', label: '🎵 מה מתנגן (ספוטיפיי וכו\') בפס למעלה, עם ⏮ ⏯ ⏭', type: 'toggle', def: true},
  {k: 'screenOn', label: '💡 המסך נשאר דולק כשהאפליקציה פתוחה', type: 'choice', def: '0', options: [['0', 'לפי הטלפון'], ['1', 'דקה'], ['5', '5 דק׳'], ['10', '10 דק׳'], ['30', 'חצי שעה'], ['60', 'שעה']]},
  // אימון
  {k: 'flow', label: '🔁 אימון ברצף: מפעילים פעם אחת והכול רץ לבד, עם חצי דקה הפסקה אחרי כל 3 דקות. כבוי = סדרה סדרה, עם לחיצה', type: 'toggle', def: true},
  {k: 'restSec', label: '⏱ זמן מנוחה בין סדרות (כשהאימון לא ברצף והתוכנית לא קובעת)', type: 'choice', def: 90, options: [[45, '45 שנ׳'], [60, 'דקה'], [90, 'דקה וחצי'], [120, '2 דק׳'], [180, '3 דק׳']]},
  {k: 'wkBeep', label: 'צפצופים ב-3 השניות שלפני כל סיום, ורטט', type: 'toggle', def: true},
  {k: 'morningOn', label: '🌅 תזכורת בוקר עם המטרות של היום', type: 'toggle', def: true},
  {k: 'morningAt', label: 'שעת תזכורת הבוקר', type: 'time', def: '07:30'},
  {k: 'eveningOn', label: '🌙 תזכורת ערב לסמן מה עשיתי (רק אם עוד לא סימנתי)', type: 'toggle', def: true},
  {k: 'eveningAt', label: 'שעת תזכורת הערב', type: 'time', def: '21:00'},
  {k: 'rideImport', label: '🚴 ייבוא רכיבות מאפליקציית האופניים', type: 'toggle', def: true},
];
/** עוצמה לפי שלב 1–10: עקומה, כך ש-1 הוא ממש לחישה ו-10 מלא. אותה נוסחה כמו Speech.volume בטלפון */
const voiceVolume = step => Math.pow(clamp(Math.round(+step || 7), 1, 10) / 10, 1.6);
function pref(config, k) { const p = PREFS.find(x => x.k === k); return config && config[k] != null ? config[k] : p ? p.def : undefined; }

/* ---------- סוגי מטרות ותרגילים ---------- */
const KINDS = {
  ride: {ic: '🚴', name: 'רכיבה'}, walk: {ic: '🚶', name: 'הליכה'}, strength: {ic: '🏋️', name: 'כוח'},
  core: {ic: '🧘', name: 'ליבה'}, mobility: {ic: '🤸', name: 'גמישות'}, ski: {ic: '⛷️', name: 'הכנה לסקי'},
  rest: {ic: '😴', name: 'מנוחה'}, other: {ic: '•', name: 'אחר'},
};
const kindOf = g => KINDS[g && g.kind] || KINDS.other;
/** ספריית התרגילים (כללית, בלי שום פרט אישי). fig = ציור הדמות (EXFIG בדף). sec = תרגיל בזמן (פלאנק). */
const EXERCISES = {
  breath: {name: 'נשימה סרעפתית', fig: 'breath', sec: true, desc: 'שוכבים על הגב, יד על הבטן. שאיפה לבטן, נשיפה ארוכה'},
  tilt: {name: 'הטיית אגן', fig: 'tilt', desc: 'על הגב, ברכיים כפופות. מצמידים את הגב התחתון לרצפה ומשחררים'},
  bridge: {name: 'גשר', fig: 'bridge', desc: 'על הגב, ברכיים כפופות. מרימים אגן עד קו ישר, יורדים לאט'},
  heel: {name: 'החלקת עקב', fig: 'heel', desc: 'על הגב. מחליקים עקב קדימה עד רגל ישרה, וחוזרים'},
  deadbug: {name: 'דדבאג', fig: 'deadbug', desc: 'על הגב, ידיים למעלה, ברכיים ב-90°. יד ורגל נגדיות יורדות, גב צמוד לרצפה'},
  deadbug1: {name: 'דדבאג קל', fig: 'deadbug1', desc: 'ברכיים ב-90°, עקב אחד יורד לרצפה בכל פעם. גב צמוד'},
  birddog: {name: 'ציפור-כלב', fig: 'birddog', desc: 'על ארבע. יד ורגל נגדיות מתארכות, גב ישר'},
  plank: {name: 'פלאנק', fig: 'plank', sec: true, desc: 'על האמות. גוף ישר, בטן מכווצת, נושמים'},
  sideplank: {name: 'פלאנק צד על הברכיים', fig: 'sideplankk', sec: true, desc: 'על האמה והברכיים, אגן למעלה'},
  pallof: {name: 'פאלוף (גומייה)', fig: 'pallof', desc: 'גומייה מהצד. דוחפים קדימה ומתנגדים לסיבוב'},
  sitstand: {name: 'קימה מכיסא', fig: 'sitstand', desc: 'יושבים וקמים בלי ידיים, לאט'},
  squat: {name: 'סקוואט', fig: 'squat', desc: 'רגליים ברוחב כתפיים, ישבן אחורה, גב ישר'},
  boxsquat: {name: 'סקוואט לכיסא', fig: 'boxsquat', desc: 'יורדים עד שנוגעים בכיסא, וקמים'},
  goblet: {name: 'סקוואט גביע', fig: 'goblet', desc: 'משקולת אחת צמודה לחזה. יורדים עמוק, גב ישר'},
  wallsit: {name: 'ישיבה על הקיר', fig: 'wallsit', sec: true, desc: 'גב צמוד לקיר, ברכיים ב-90°, מחזיקים'},
  lunge: {name: 'לאנג׳', fig: 'lunge', desc: 'צעד קדימה, ברך אחורית יורדת. מחליפים רגל'},
  revlunge: {name: 'לאנג׳ אחורה', fig: 'revlunge', desc: 'צעד אחורה, ברך יורדת. יד על הקיר אם צריך'},
  split: {name: 'סקוואט בולגרי', fig: 'split', desc: 'רגל אחורית על כיסא. יורדים ישר למטה'},
  sidelegs: {name: 'הרמת רגל לצד', fig: 'sidelegs', desc: 'שוכבים על הצד. רגל עליונה עולה לאט'},
  rdl: {name: 'דדליפט רומני', fig: 'rdl', desc: 'משקולות ביד, ברכיים רכות. ישבן אחורה, גב ישר'},
  inclinepush: {name: 'שכיבת סמיכה משופעת', fig: 'inclinepush', desc: 'ידיים על שולחן או ספה. גוף ישר'},
  kneepush: {name: 'שכיבת סמיכה על הברכיים', fig: 'kneepush', desc: 'על הברכיים, גוף ישר מהברך לראש'},
  pushup: {name: 'שכיבת סמיכה', fig: 'pushup', desc: 'גוף ישר, חזה כמעט נוגע ברצפה'},
  wallpush: {name: 'שכיבת סמיכה על הקיר', fig: 'wallpush', desc: 'ידיים על הקיר, גוף ישר'},
  bandrow: {name: 'חתירה עם גומייה', fig: 'bandrow', desc: 'מושכים מרפקים לאחור, שכמות יחד'},
  dbrow: {name: 'חתירה במשקולת', fig: 'dbrow', desc: 'יד וברך על הספה. מושכים משקולת למותן'},
  invrow: {name: 'חתירה הפוכה', fig: 'invrow', desc: 'מתחת לשולחן או מוט נמוך. מושכים חזה למעלה'},
  ohp: {name: 'לחיצת כתפיים בישיבה', fig: 'ohp', desc: 'משקולות לגובה הכתפיים, לוחצים למעלה'},
  ohps: {name: 'לחיצת כתפיים בעמידה', fig: 'ohps', desc: 'בטן מכווצת, לוחצים למעלה'},
  carry: {name: 'הליכת חקלאי', fig: 'carry', sec: true, desc: 'משקולת בכל יד, הולכים זקוף'},
  march: {name: 'הליכה במקום', fig: 'w-march', sec: true, desc: 'ברכיים עולות, ידיים זזות'},
  calf: {name: 'מתיחת שוק', fig: 'calf', sec: true, desc: 'ידיים על הקיר, עקב אחורי צמוד'},
  hipflex: {name: 'מתיחת מכופפי ירך', fig: 'hipflex', sec: true, desc: 'ברך אחורית למטה, אגן קדימה. בעדינות'},
  ham: {name: 'מתיחת ירך אחורית', fig: 's-ham', sec: true, desc: 'עקב קדימה, גב ישר, נשענים קדימה'},
  quad: {name: 'מתיחת ירך קדמית', fig: 's-quad', sec: true, desc: 'עקב לכיוון הישבן, יד על הקיר'},
  glute: {name: 'מתיחת ישבן', fig: 'glute', sec: true, desc: 'קרסול על הברך, נשענים קדימה'},
  chest: {name: 'מתיחת חזה', fig: 's-chest', sec: true, desc: 'יד על הקיר בגובה הכתף, מסתובבים ממנה לאט'},
  shoulder: {name: 'מתיחת כתף', fig: 'shoulder', sec: true, desc: 'יד ישרה מעבר לחזה, היד השנייה מושכת אותה אליך'},
  shift: {name: 'העברת משקל לצדדים', fig: 'shift', desc: 'תנוחה רחבה, משקל לרגל אחת ולשנייה'},
  skipose: {name: 'תנוחת סקי עם קפיצה קטנה', fig: 'skipose', desc: 'ברכיים כפופות, קפיצה קטנה ונחיתה רכה'},
  kneecirc: {name: 'מעגלי ברכיים', fig: 'kneecirc', desc: 'ידיים על הברכיים, מעגלים קטנים'},
  balance: {name: 'עמידה על רגל אחת', fig: 'balance', sec: true, desc: 'עומדים על רגל אחת. קשה יותר: עיניים עצומות'},
  twist: {name: 'סיבובי גו', fig: 'twist', desc: 'ידיים פתוחות, מסובבים את הגו לאט'},
};
const exOf = id => EXERCISES[id] || {name: id || 'תרגיל', fig: '', desc: ''};

/* ---------- תוכנית לפי ימים (מגיעה מהמאגר הפרטי. הסוכן מעדכן אותה כל בוקר) ----------
   plan = {v, surgery: 'YYYY-MM-DD', updatedAt, phases: [{id, name, from, to, desc}], milestones: [{date, icon, name}],
           changes: [{at, text}], days: [{date, title, phase, goals: [goal], note, by: 'agent' | 'me', changedAt}]}
   goal = {id, kind, title, target: {km, min, climb}, ex: [{id, sets, reps, sec, kg, rest, note}], note} */
const planDays = plan => (plan && Array.isArray(plan.days) ? plan.days : []).slice().sort((a, b) => a.date < b.date ? -1 : 1);
/** היום בתוכנית, או יום ריק (מנוחה) */
function planDay(plan, date) {
  const d = planDays(plan).find(x => x.date === date);
  return d || {date, title: '', goals: [], empty: true};
}
/** יום N מהניתוח (יום הניתוח = 0) */
const dayNum = (plan, date) => plan && plan.surgery ? daysBetween(plan.surgery, date) : null;
function phaseOf(plan, date) {
  return (plan && plan.phases || []).find(p => p.from <= date && date <= p.to) || null;
}
/** אבני דרך: הקרובה מהיום והלאה, וכמה ימים נשארו */
function nextMilestone(plan, date) {
  const m = (plan && plan.milestones || []).filter(x => x.date >= date).sort((a, b) => a.date < b.date ? -1 : 1)[0];
  return m ? Object.assign({}, m, {inDays: daysBetween(date, m.date)}) : null;
}
const isRestDay = day => !day || !(day.goals || []).some(g => g.kind !== 'rest');
/** טקסט קצר של יעד: "10 ק״מ · 45 דק׳", "3×10 · 6 ק״ג", "30 שנ׳" */
function targetText(g) {
  const t = g && g.target || {}, out = [];
  if (t.km) out.push(t.km + ' ק״מ');
  if (t.min) out.push(minText(t.min));
  if (t.climb) out.push('↑' + t.climb + ' מ׳');
  if (g && g.ex && g.ex.length) out.push(g.ex.length + ' תרגילים');
  return out.join(' · ');
}
function exTargetText(e) {
  const x = exOf(e.id), parts = [];
  parts.push((e.sets || 1) + '×' + (e.sec || x.sec ? (e.sec || 30) + ' שנ׳' : (e.reps || 10)));
  if (e.kg) parts.push(e.kg + ' ק״ג');
  return parts.join(' · ');
}
/** תיקון תוכנית שהגיעה מבחוץ (מהסוכן): מה שלא תקין יוצא, ולא מפיל את האפליקציה */
function planClean(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const okDate = s => /^\d{4}-\d{2}-\d{2}$/.test(String(s || ''));
  const days = (Array.isArray(raw.days) ? raw.days : []).filter(d => d && okDate(d.date)).map(d => ({
    date: d.date, title: String(d.title || ''), phase: d.phase || '', note: String(d.note || ''), by: d.by || '', changedAt: d.changedAt || '',
    goals: (Array.isArray(d.goals) ? d.goals : []).filter(g => g && g.kind).map((g, i) => ({
      id: String(g.id || d.date + '-' + (i + 1)), kind: KINDS[g.kind] ? g.kind : 'other', title: String(g.title || kindOf(g).name),
      target: {km: num(g.target?.km) || 0, min: num(g.target?.min) || 0, climb: num(g.target?.climb) || 0},
      ex: (Array.isArray(g.ex) ? g.ex : []).filter(e => e && e.id).map(e => ({id: String(e.id), sets: clamp(Math.round(num(e.sets) || 1), 1, 10),
        reps: num(e.reps) || 0, sec: num(e.sec) || 0, kg: num(e.kg) || 0, rest: num(e.rest) || 0, note: String(e.note || '')})),
      note: String(g.note || '')})),
  }));
  return {v: 1, flow: flowClean(raw.flow || FLOW), surgery: okDate(raw.surgery) ? raw.surgery : '', updatedAt: raw.updatedAt || '', days,
    phases: (raw.phases || []).filter(p => p && okDate(p.from) && okDate(p.to)), milestones: (raw.milestones || []).filter(m => m && okDate(m.date)),
    changes: (raw.changes || []).filter(c => c && c.text).slice(-60),
    checks: (raw.checks || []).filter(c => c && c.k && Array.isArray(c.opts)), signs: (raw.signs || []).map(String), note: String(raw.note || '')};
}
/** שינוי של יום בתוכנית מהטלפון (הזזה, החלפה, מנוחה, מטרה חדשה). מסומן by: 'me' כדי שהסוכן יידע */
function planSetDay(plan, day, at) {
  const days = planDays(plan).filter(d => d.date !== day.date);
  days.push(Object.assign({}, day, {by: 'me', changedAt: nowIso(at)}));
  return Object.assign({}, plan, {days: days.sort((a, b) => a.date < b.date ? -1 : 1), updatedAt: nowIso(at)});
}
/** מזיזים את המטרות של יום a ליום b (ו-b מקבל את של a): החלפה */
function planSwap(plan, a, b, at) {
  const A = planDay(plan, a), B = planDay(plan, b);
  let p = planSetDay(plan, Object.assign({}, A, {date: b, goals: (A.goals || []).map(g => Object.assign({}, g, {id: b + '-' + g.id.split('-').pop()}))}), at);
  p = planSetDay(p, Object.assign({}, B, {date: a, goals: (B.goals || []).map(g => Object.assign({}, g, {id: a + '-' + g.id.split('-').pop()}))}), at);
  return p;
}
function planMakeRest(plan, date, at) {
  const d = planDay(plan, date);
  return planSetDay(plan, Object.assign({}, d, {goals: [{id: date + '-r', kind: 'rest', title: 'מנוחה', target: {}, ex: [], note: ''}], title: d.title || 'מנוחה'}), at);
}
function planAddGoal(plan, date, goal, at) {
  const d = planDay(plan, date), goals = (d.goals || []).filter(g => g.kind !== 'rest');
  goals.push(Object.assign({target: {}, ex: [], note: ''}, goal, {id: goal.id || date + '-m' + Date.now().toString(36)}));
  return planSetDay(plan, Object.assign({}, d, {goals}), at);
}
function planRemoveGoal(plan, date, goalId, at) {
  const d = planDay(plan, date);
  return planSetDay(plan, Object.assign({}, d, {goals: (d.goals || []).filter(g => g.id !== goalId)}), at);
}

/* ---------- יומן: מה עשיתי בפועל (נשמר בטלפון, ועולה למאגר הפרטי בשביל הסוכן) ----------
   entry = {id: date, date, goals: {[goalId]: {done, km, min, climb, walkMin, reps, pain, effort, note, sets: [{ex, n, reps, kg, sec}], src}},
            note, check: {groin, testis, scar, bulge}, weight, updatedAt} */
const logEntry = (log, date) => live(log).find(e => e.id === date) || {id: date, date, goals: {}, note: '', check: {}};
function logSetGoal(log, date, goalId, patch, at) {
  const e = logEntry(log, date), g = Object.assign({}, e.goals[goalId] || {}, patch);
  return stamp(Object.assign({}, e, {goals: Object.assign({}, e.goals, {[goalId]: g}), t: Object.assign({}, e.t, {['g:' + goalId]: nowIso(at)})}), at);
}
const logPatch = (log, date, patch, at) => { const e = logEntry(log, date); return stamp(Object.assign({}, e, patch, {t: Object.assign({}, e.t, Object.fromEntries(Object.keys(patch).map(k => [k, nowIso(at)])))}), at); };
const goalLog = (log, date, goalId) => logEntry(log, date).goals[goalId] || null;
/** מצב יום: rest (מנוחה), done (הכול), part (חלק), miss (עבר ולא סומן), today, future */
function dayStatus(plan, log, date, today) {
  const d = planDay(plan, date), goals = (d.goals || []).filter(g => g.kind !== 'rest');
  const e = logEntry(log, date), done = goals.filter(g => e.goals[g.id]?.done).length;
  if (!goals.length) return 'rest';
  if (done === goals.length) return 'done';
  if (done > 0) return 'part';
  if (date < today) return 'miss';
  return date === today ? 'today' : 'future';
}
/** כאב/קושי הכי גבוה ביום (0–10), או null */
function dayPain(log, date) {
  const e = logEntry(log, date), v = Object.values(e.goals || {}).map(g => num(g.pain)).filter(x => x != null);
  return v.length ? Math.max(...v) : null;
}
/** סימני אזהרה: כאב/קושי 4 ומעלה, וכל תשובה בבדיקה היומית שמסומנת warn בתוכנית.
   מה בודקים כל יום (checks) ומה מסוכן מגיע מהתוכנית הפרטית, לא מהקוד:
   plan.checks = [{k, name, opts: [{v, label, warn}]}]. מחזיר רשימת הודעות קצרות */
const PAIN_WARN = 4;
function redFlags(log, date, plan) {
  const e = logEntry(log, date), out = [], p = dayPain(log, date);
  if (p != null && p >= PAIN_WARN) out.push('כאב/קושי ' + p + '/10: מחר קל יותר. אם לא עובר, לבדוק אצל רופא');
  for (const c of (plan && plan.checks) || []) {
    const o = (c.opts || []).find(x => x.v === (e.check || {})[c.k]);
    if (o && o.warn) out.push(c.name + ': ' + o.warn);
  }
  return out;
}
/** מה שהמשתמש שינה בתוכנית מהטלפון (overrides = {[date]: {day, at}}) גובר על היום שבתוכנית מהמאגר,
   עד שהסוכן מכניס אותו לתוכנית (changedAt של היום מאוחר מהשינוי) */
function planOverlay(plan, overrides) {
  const ov = Object.values(overrides || {}).filter(o => o && o.day && o.day.date);
  if (!ov.length) return plan;
  const days = new Map(planDays(plan).map(d => [d.date, d]));
  for (const o of ov) { const cur = days.get(o.day.date); if (!cur || (cur.changedAt || '') < o.at) days.set(o.day.date, Object.assign({}, o.day, {by: 'me', changedAt: o.at})); }
  return Object.assign({}, plan || {v: 1, days: []}, {days: [...days.values()].sort((a, b) => a.date < b.date ? -1 : 1)});
}
/** שינויים שהסוכן כבר הכניס לתוכנית יוצאים מהרשימה */
function overridesPrune(plan, overrides) {
  const out = {};
  for (const [k, o] of Object.entries(overrides || {})) { const d = planDays(plan).find(x => x.date === k); if (!d || (d.changedAt || '') < o.at) out[k] = o; }
  return out;
}

/* ---------- מצב אימון: תרגיל אחרי תרגיל, סדרה אחרי סדרה, מנוחה עם טיימר ----------
   st = {goal, date, i (תרגיל), n (סדרה, מ-1), phase: 'work' | 'rest' | 'done', endsAt, left, paused, startedAt, log: [{ex, n, reps, kg, sec}]}
   בתרגיל בזמן (פלאנק) גם העבודה היא ספירה לאחור. בתרגיל חזרות: לוחצים "✓ סדרה" ומתחילה מנוחה לבד. */
const wkEx = goal => (goal && goal.ex || []);
const wkIsTimed = e => !!(e && (e.sec || exOf(e.id).sec));
const wkWorkSec = e => e.sec || 30;
/* ---------- אימון ברצף (בקשת נדב 29.12.2026) ----------
   מפעילים פעם אחת. לכל סדרה זמן קבוע, ביניהן כמה שניות להתארגן, ואחרי כל כ-3 דקות הפסקה של חצי דקה.
   st.flow = {work, rest} (שניות), st.k = הקטע הנוכחי. phase: ready (מתארגנים) ← work ← rest (רק בסוף מקבץ) ← ... ← done */
/* אחרי התרגילים: מתיחות (cool, כל צד coolSec שניות), "נגמר", ועוד free מתיחות חופשיות של freeSec שניות (בקשת נדב 29.12.2026) */
const FLOW = {work: 180, rest: 30, cool: ['calf', 'ham', 'quad', 'hipflex', 'glute', 'shoulder', 'chest'], coolSec: 15, free: 10, freeSec: 15}, FLOW_END = 8, FLOW_READY = 5, FLOW_FIRST = 10, REP_SEC = 3, FLOW_LATE = 15 * SEC;
const flowClean = f => ({work: clamp(Math.round(num(f && f.work) || FLOW.work), 60, 900), rest: clamp(Math.round(num(f && f.rest) || FLOW.rest), 10, 180),
  cool: (f && Array.isArray(f.cool) ? f.cool : []).map(String).filter(id => EXERCISES[id]).slice(0, 20), coolSec: clamp(Math.round(num(f && f.coolSec) || 15), 5, 120),
  free: clamp(Math.round(num(f && f.free) || 0), 0, 30), freeSec: clamp(Math.round(num(f && f.freeSec) || 15), 5, 120)});
/** תרגילים שכל סדרה בהם היא צד אחד. מתיחות: שתי הסדרות אחת אחרי השנייה */
const STRETCH = ['calf', 'hipflex', 'ham', 'quad', 'glute', 'shoulder', 'chest'], SIDED = ['sideplank', ...STRETCH];
const bothSides = e => /כל (רגל|צד|יד)/.test(e.note || '');
/** הסדר: חימום (סדרה אחת) ומתיחות כמו שהם. תרגילי כוח שבאים ברצף: סבב מכולם, ואז עוד סבב, כדי שכל שריר ינוח בזמן האחרים.
    הפסקה בגבול בין סדרות הקרוב ביותר ל-work שניות. מחזיר [{i, n, sec, ready, side, both, rest}] */
function flowSegs(goal, flow) {
  const ex = wkEx(goal), f = flowClean(flow), segs = [], solo = e => (e.sets || 1) === 1 || STRETCH.includes(e.id);
  const add = (i, n) => { const e = ex[i], both = bothSides(e), one = wkIsTimed(e) ? wkWorkSec(e) : (e.reps || 10) * REP_SEC;
    segs.push({e, i, n, sec: both ? one * 2 : one, ready: segs.length ? FLOW_READY : FLOW_FIRST, both, side: !both && SIDED.includes(e.id) ? (n % 2 ? 'ימין' : 'שמאל') : '', rest: false}); };
  for (let i = 0; i < ex.length;) {
    if (solo(ex[i])) { for (let n = 1; n <= (ex[i].sets || 1); n++) add(i, n); i++; continue; }
    let j = i; while (j < ex.length && !solo(ex[j])) j++;
    const max = Math.max(...ex.slice(i, j).map(e => e.sets || 1));
    for (let n = 1; n <= max; n++) for (let k = i; k < j; k++) if (n <= (ex[k].sets || 1)) add(k, n);
    i = j;
  }
  let acc = 0;
  segs.forEach((s, k) => { const d = s.sec + s.ready; if (acc && acc + d - f.work > f.work - acc) { segs[k - 1].rest = true; acc = 0; } acc += d; });
  // מתיחות בסוף (לא במטרה שהיא כולה מתיחות), ואחרי "נגמר" המתיחות החופשיות
  if (goal && goal.kind !== 'mobility') for (const id of f.cool) { const sets = SIDED.includes(id) ? 2 : 1, e = {id, sets, sec: f.coolSec};
    for (let n = 1; n <= sets; n++) segs.push({e, i: -1, n, sec: f.coolSec, ready: FLOW_READY, both: false, side: sets > 1 ? (n % 2 ? 'ימין' : 'שמאל') : '', rest: false, cool: true}); }
  for (let n = 1; n <= f.free; n++) segs.push({e: {id: '', sets: f.free, sec: f.freeSec}, i: -1, n, sec: f.freeSec, ready: n === 1 ? FLOW_END : 0, both: false, side: '', rest: false, free: true});
  return segs;
}
/** כמה שניות כל האימון ברצף */
const flowSeconds = (goal, flow) => flowSegs(goal, flow).filter(s => !s.free).reduce((t, s) => t + s.sec + s.ready + (s.rest ? flowClean(flow).rest : 0), 0);
function flowGo(goal, st, k, start) {
  const segs = flowSegs(goal, st.flow), s = segs[Math.max(0, k)];
  if (!s) return Object.assign({}, st, {phase: 'done', endsAt: null, left: null, paused: false});
  return Object.assign({}, st, {k: Math.max(0, k), i: s.i, n: s.n, phase: 'ready', endsAt: start + s.ready * SEC, left: null, paused: false});
}
/** סוף הסדרה (הזמן נגמר, או "סיימתי"): נרשמת, ואז הפסקה או הסדרה הבאה */
function flowEnd(goal, st, actual, start) {
  const s = flowSegs(goal, st.flow)[st.k], e = s && s.e; if (!e) return flowGo(goal, st, 1e9, start);
  if (s.cool || s.free) return flowGo(goal, Object.assign({}, st, s.cool ? {cool: (st.cool || 0) + 1} : {free: (st.free || 0) + 1}), st.k + 1, start);
  const rec = Object.assign({ex: e.id, n: s.n}, wkIsTimed(e) ? {sec: wkWorkSec(e)} : {reps: e.reps || 10}, e.kg ? {kg: e.kg} : {}, actual || {});
  st = Object.assign({}, st, {log: st.log.filter(x => !(x.ex === e.id && x.n === s.n)).concat([rec])});
  return s.rest ? Object.assign({}, st, {phase: 'rest', endsAt: start + flowClean(st.flow).rest * SEC, left: null, paused: false}) : flowGo(goal, st, st.k + 1, start);
}
/** מקדם את הזמן בלי סחיפה. אם המכשיר ישן באמצע (איחור של יותר מ-15 שניות): עוצר ומחכה, ולא רושם סדרות שלא נעשו */
function flowTick(goal, st, now) {
  const events = [];
  while (!st.paused && st.phase !== 'done' && st.endsAt && now >= st.endsAt) {
    const at = st.endsAt, late = now - at > FLOW_LATE, segs = flowSegs(goal, st.flow);
    if (late && st.phase === 'work') { st = flowGo(goal, st, st.k, now); st = Object.assign({}, st, {paused: true, left: st.endsAt - now}); events.push({type: 'late'}); break; }
    if (st.phase === 'ready') { const s = segs[st.k]; if (!s) { st = flowGo(goal, st, 1e9, at); break; } st = Object.assign({}, st, {phase: 'work', endsAt: at + s.sec * SEC}); events.push({type: 'go'}); }
    else if (st.phase === 'work') { st = flowEnd(goal, st, null, at); events.push({type: st.phase === 'done' ? 'done' : st.phase === 'rest' ? 'break' : 'next'}); }
    else { st = flowGo(goal, st, st.k + 1, at); events.push({type: st.phase === 'done' ? 'done' : 'restEnd'}); }
    if (late && st.phase !== 'done') { const s = segs[st.k]; st = flowGo(goal, st, st.k, now); st = Object.assign({}, st, {paused: true, left: (s ? s.ready : FLOW_READY) * SEC}); events.push({type: 'late'}); break; }
  }
  return {st, events};
}
function wkStart(goal, date, now, flow) {
  if (flow && wkEx(goal).length) return flowGo(goal, {goal: goal.id, date, i: 0, n: 1, k: 0, flow: flowClean(flow), startedAt: now, log: []}, 0, now);
  const ex = wkEx(goal), e = ex[0];
  const st = {goal: goal.id, date, i: 0, n: 1, phase: ex.length ? 'work' : 'done', endsAt: null, left: null, paused: false, startedAt: now, log: []};
  if (e && wkIsTimed(e)) st.endsAt = now + wkWorkSec(e) * SEC;
  return st;
}
const restOf = (e, defRest) => e && e.rest ? e.rest : (+defRest || 90);
/** אחרי הסדרה (או הסדרה האחרונה של התרגיל): מנוחה, ואז הסדרה הבאה או התרגיל הבא. actual = {reps, kg, sec} */
function wkSetDone(goal, st, actual, now, defRest) {
  const ex = wkEx(goal), e = ex[st.i];
  if (!e || st.phase === 'done') return st;
  if (st.flow) return flowEnd(goal, st, actual, now);
  const rec = Object.assign({ex: e.id, n: st.n}, actual || {});
  const log = st.log.filter(x => !(x.ex === e.id && x.n === st.n)).concat([rec]);
  const last = st.n >= (e.sets || 1) && st.i >= ex.length - 1;
  if (last) return Object.assign({}, st, {log, phase: 'done', endsAt: null, left: null, paused: false});
  return Object.assign({}, st, {log, phase: 'rest', endsAt: now + restOf(e, defRest) * SEC, left: null, paused: false});
}
/** מה הבא אחרי המנוחה */
function wkNextPos(goal, st) {
  if (st.flow) { const s = flowSegs(goal, st.flow)[st.k + 1]; return s ? {i: s.i, n: s.n, side: s.side, e: s.e, free: !!s.free} : null; }
  const ex = wkEx(goal), e = ex[st.i];
  if (st.n < (e.sets || 1)) return {i: st.i, n: st.n + 1};
  return st.i + 1 < ex.length ? {i: st.i + 1, n: 1} : null;
}
/** מקדם את הזמן. אירועים: restEnd (המנוחה נגמרה: צפצוף, "סדרה 2"), workEnd (תרגיל בזמן נגמר), soon (5 שניות לסוף המנוחה) */
function wkTick(goal, st, now, defRest) {
  if (st.flow) return flowTick(goal, st, now);
  const events = [];
  if (st.paused || st.phase === 'done' || !st.endsAt) return {st, events};
  if (st.phase === 'rest' && st.endsAt - now <= 5 * SEC && st.endsAt > now && !st.soon) { st = Object.assign({}, st, {soon: true}); events.push({type: 'soon'}); }
  if (now < st.endsAt) return {st, events};
  const ex = wkEx(goal);
  if (st.phase === 'rest') {
    const p = wkNextPos(goal, st);
    if (!p) return {st: Object.assign({}, st, {phase: 'done', endsAt: null}), events: [{type: 'done'}]};
    const e = ex[p.i];
    st = Object.assign({}, st, {i: p.i, n: p.n, phase: 'work', soon: false, endsAt: wkIsTimed(e) ? now + wkWorkSec(e) * SEC : null});
    events.push({type: 'restEnd', text: p.n > 1 ? 'סדרה ' + p.n : exOf(e.id).name});
    return {st, events};
  }
  // תרגיל בזמן נגמר: נרשם כסדרה, ומתחילה מנוחה
  const e = ex[st.i];
  st = wkSetDone(goal, st, {sec: wkWorkSec(e)}, now, defRest);
  events.push({type: 'workEnd'});
  if (st.phase === 'done') events.push({type: 'done'});
  return {st, events};
}
const wkPause = (st, now) => st.paused || !st.endsAt ? st : Object.assign({}, st, {paused: true, left: Math.max(0, st.endsAt - now)});
const wkResume = (st, now) => !st.paused ? st : Object.assign({}, st, {paused: false, endsAt: st.left != null ? now + st.left : st.endsAt, left: null});
/** דילוג על המנוחה (▶ עכשיו), או מעבר לתרגיל אחר: dir = 1 / -1 */
function wkSkipRest(goal, st, now) { if (st.flow) return flowGo(goal, st, st.k + 1, now); return st.phase === 'rest' ? wkTick(goal, Object.assign({}, st, {endsAt: now, paused: false}), now).st : st; }
function wkJump(goal, st, i, now) {
  const ex = wkEx(goal), j = clamp(i, 0, ex.length - 1), e = ex[j];
  if (!e) return st;
  if (st.flow) { const segs = flowSegs(goal, st.flow), open = segs.findIndex(s => s.i === j && !st.log.some(r => r.ex === e.id && r.n === s.n)); return flowGo(goal, st, open >= 0 ? open : segs.findIndex(s => s.i === j), now); }
  return Object.assign({}, st, {i: j, n: 1, phase: 'work', paused: false, left: null, soon: false, endsAt: wkIsTimed(e) ? now + wkWorkSec(e) * SEC : null});
}
/** +30 שניות מנוחה */
const wkAddRest = (st, sec) => st.phase !== 'rest' ? st : st.paused ? Object.assign({}, st, {left: (st.left || 0) + sec * SEC}) : Object.assign({}, st, {endsAt: st.endsAt + sec * SEC});
/** מה רואים: התרגיל, הסדרה, היעד, הזמן שנשאר (מנוחה או תרגיל בזמן), הבא, התקדמות */
function wkView(goal, st, now) {
  const ex = wkEx(goal), e = (st.flow ? (flowSegs(goal, st.flow)[st.k] || {}).e : ex[st.i]) || null;
  const totalSets = ex.reduce((s, x) => s + (x.sets || 1), 0), doneSets = st.log.length;
  const left = !st.endsAt && !st.paused ? null : st.paused ? st.left : Math.max(0, st.endsAt - now);
  const nxt = ['rest', 'work', 'ready'].includes(st.phase) ? wkNextPos(goal, st) : null, segs = st.flow ? flowSegs(goal, st.flow) : null, seg = segs && segs[st.k];
  return {flow: !!st.flow, seg: seg || null, k: st.k, segs: segs ? segs.length : 0, tot: !seg ? 0 : (st.phase === 'rest' ? st.flow.rest : st.phase === 'ready' ? seg.ready : seg.sec) * SEC,
    e, x: e ? exOf(e.id) : null, i: st.i, n: st.n, sets: e ? e.sets || 1 : 0, count: ex.length, phase: st.phase, left, paused: !!st.paused,
    timed: wkIsTimed(e), next: nxt ? Object.assign({}, nxt, {e: nxt.e || ex[nxt.i], x: exOf((nxt.e || ex[nxt.i]).id)}) : null,
    progress: totalSets ? clamp(doneSets / totalSets, 0, 1) : 1, doneSets, totalSets,
    prev: e ? st.log.filter(r => r.ex === e.id) : []};
}
/** סיכום אימון: מה נרשם ביומן */
function wkSummary(goal, st, now) {
  return {done: true, cool: st.cool || 0, free: st.free || 0, sets: st.log, min: Math.max(1, Math.round((now - st.startedAt) / MIN)),
    exDone: [...new Set(st.log.map(r => r.ex))].length, exCount: wkEx(goal).length};
}

/* ---------- התקדמות ---------- */
/** לפי שבועות (מיום ראשון): ק״מ רכיבה, דקות (כל הפעילות), סדרות כוח, כאב ממוצע, ימים שבוצעו מתוך המתוכננים */
function weekStats(plan, log, today) {
  const W = new Map(), get = w => W.get(w) || (W.set(w, {week: w, km: 0, rideMin: 0, walkMin: 0, min: 0, sets: 0, pains: [], planned: 0, done: 0}), W.get(w));
  for (const d of planDays(plan)) {
    if (d.date > today) continue;
    const goals = (d.goals || []).filter(g => g.kind !== 'rest');
    if (!goals.length) continue;
    const w = get(weekStart(d.date)); w.planned += goals.length;
  }
  for (const e of live(log)) {
    if (!e.date || e.date > today) continue;
    const w = get(weekStart(e.date)), day = planDay(plan, e.date);
    for (const [gid, g] of Object.entries(e.goals || {})) {
      if (!g || !g.done) continue;
      const goal = (day.goals || []).find(x => x.id === gid) || {kind: g.kind || 'other'};
      w.done++;
      const min = num(g.min) || 0;
      w.min += min;
      if (goal.kind === 'ride') { w.km += num(g.km) || 0; w.rideMin += min; }
      if (goal.kind === 'walk') w.walkMin += min;
      w.sets += (g.sets || []).length;
      if (num(g.pain) != null) w.pains.push(num(g.pain));
    }
  }
  return [...W.values()].sort((a, b) => a.week < b.week ? -1 : 1).map(w => Object.assign(w, {
    km: Math.round(w.km * 10) / 10, pain: w.pains.length ? Math.round(w.pains.reduce((s, x) => s + x, 0) / w.pains.length * 10) / 10 : null}));
}
/** לכל תרגיל: לפי תאריך, המשקל הכי גבוה והחזרות הכי גבוהות (או השניות) */
function exProgress(log) {
  const out = {};
  for (const e of live(log)) for (const g of Object.values(e.goals || {})) for (const s of (g && g.sets) || []) {
    const o = out[s.ex] || (out[s.ex] = []); let r = o.find(x => x.date === e.date);
    if (!r) { r = {date: e.date, kg: 0, reps: 0, sec: 0, sets: 0}; o.push(r); }
    r.kg = Math.max(r.kg, num(s.kg) || 0); r.reps = Math.max(r.reps, num(s.reps) || 0); r.sec = Math.max(r.sec, num(s.sec) || 0); r.sets++;
  }
  for (const k of Object.keys(out)) out[k].sort((a, b) => a.date < b.date ? -1 : 1);
  return out;
}
/** כאב לאורך זמן: [{date, pain}] */
const painSeries = log => live(log).map(e => ({date: e.date, pain: dayPain(log, e.date)})).filter(x => x.pain != null).sort((a, b) => a.date < b.date ? -1 : 1);
/** רצף: כמה ימים אחורה מאתמול (או מהיום אם סומן) שכל המטרות בהם בוצעו. ימי מנוחה לא שוברים */
function streak(plan, log, today) {
  let n = 0, d = dayStatus(plan, log, today, today) === 'done' ? today : addDays(today, -1);
  for (let k = 0; k < 400; k++, d = addDays(d, -1)) {
    if (plan && plan.surgery && d < plan.surgery) break;
    const s = dayStatus(plan, log, d, today);
    if (s === 'rest') { if (!planDays(plan).length || d < planDays(plan)[0].date) break; continue; }
    if (s !== 'done') break;
    n++;
  }
  return n;
}
/** סיכום כללי: ק״מ, דקות, אימוני כוח, ימים שבוצעו */
function totals(plan, log, today) {
  const ws = weekStats(plan, log, today);
  return {km: Math.round(ws.reduce((s, w) => s + w.km, 0) * 10) / 10, min: ws.reduce((s, w) => s + w.min, 0),
    sets: ws.reduce((s, w) => s + w.sets, 0), done: ws.reduce((s, w) => s + w.done, 0), planned: ws.reduce((s, w) => s + w.planned, 0)};
}

/* ---------- ייבוא רכיבות מאפליקציית האופניים ----------
   הקובץ: הורדות/אימון אופניים/רכיבות.json = {app: 'bike', v: 1, rides: [{id, date, t0, t1, km, min, rideMin, walkMin, climb, name}]}
   כל רכיבה נכנסת למטרת הרכיבה של אותו יום (הראשונה שעוד לא קיבלה רכיבה). רכיבה שכבר יובאה (לפי id) לא נכנסת שוב. */
function ridesParse(text) {
  let j; try { j = JSON.parse(text); } catch (e) { return []; }
  const list = Array.isArray(j) ? j : j && Array.isArray(j.rides) ? j.rides : [];
  return list.filter(r => r && r.id && /^\d{4}-\d{2}-\d{2}$/.test(String(r.date || ''))).map(r => ({
    id: String(r.id), date: r.date, km: Math.round((num(r.km) || 0) * 10) / 10, min: Math.round(num(r.min) || 0),
    rideMin: Math.round(num(r.rideMin) || 0), walkMin: Math.round(num(r.walkMin) || 0), climb: Math.round(num(r.climb) || 0), name: String(r.name || '')}));
}
/* ---------- כמה זמן ייקח (בקשת נדב 13.12.2026) ----------
   תרגיל: כל חזרה כ-3 שניות (או sec), מנוחה אחרי כל סדרה, ו-20 שניות מעבר בין תרגילים. רכיבה/הליכה: target.min. סקי: יום שלם (null). */
function goalMinutes(g, flow) {
  if (!g || g.kind === 'rest') return 0;
  if (g.kind === 'ski') return null;
  if (Array.isArray(g.ex) && g.ex.length) return Math.max(5, Math.round(flowSeconds(g, flow) / 60 / 5) * 5);
  const t = g.target || {}; return num(t.min) || 0;
}
function dayMinutes(day, flow) {
  const gs = ((day && day.goals) || []).filter(g => g.kind !== 'rest');
  if (gs.some(g => g.kind === 'ski')) return null;
  return gs.reduce((t, g) => t + (goalMinutes(g, flow) || 0), 0);
}
/** "45 דק׳" / "1:30 שע׳" / '' */
function minutesText(m) { if (!m) return ''; m = Math.round(m); return m < 60 ? m + ' דק׳' : Math.floor(m / 60) + ':' + String(m % 60).padStart(2, '0') + ' שע׳'; }

/** מחזיר רשומות יומן לעדכון (רק מה שחדש) */
function ridesImport(plan, log, rides, at) {
  const seen = new Set(live(log).flatMap(e => Object.values(e.goals || {}).map(g => g && g.src).filter(Boolean)));
  const out = new Map();
  for (const r of rides.slice().sort((a, b) => a.date < b.date ? -1 : a.date > b.date ? 1 : a.id < b.id ? -1 : 1)) {
    if (seen.has('bike:' + r.id)) continue;
    const cur = out.get(r.date) || logEntry(log, r.date), day = planDay(plan, r.date);
    let goal = (day.goals || []).find(g => g.kind === 'ride' && !(cur.goals[g.id] && cur.goals[g.id].src));
    const gid = goal ? goal.id : r.date + '-bike-' + r.id;
    const g = Object.assign({}, cur.goals[gid] || {}, {done: true, km: r.km, min: r.min, climb: r.climb, walkMin: r.walkMin, src: 'bike:' + r.id, kind: 'ride'});
    if (!goal) g.extra = true;   // רכיבה ביום בלי רכיבה בתוכנית: נשמרת כתוספת
    out.set(r.date, Object.assign({}, cur, {goals: Object.assign({}, cur.goals, {[gid]: g})}));
    seen.add('bike:' + r.id);
  }
  return [...out.values()].map(e => stamp(e, at));
}

/* ---------- סנכרון למאגר הפרטי (GitHub, Contents API) ----------
   הטלפון כותב: יומן.json (מה עשיתי, הערות, בדיקה יומית, משקל) ו-שינויים.json (מה שיניתי בתוכנית).
   הסוכן כותב: תוכנית.json, היסטוריה רפואית.md. הטלפון רק קורא אותם. */
const REPO = {owner: 'nadavbenmenan', name: 'kosher-data', branch: 'main'};
const repoUrl = (path, repo) => `https://api.github.com/repos/${(repo || REPO).owner}/${(repo || REPO).name}/contents/${encodeURIComponent(path).replace(/%2F/g, '/')}`;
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
/** מה עולה למאגר: היומן (בלי מחיקות ישנות), ותאריך */
const logFile = (log, at) => ({v: 1, at: nowIso(at), items: mergeById(log, []).sort((a, b) => a.id < b.id ? -1 : 1)});
/** מיזוג יומן שבמאגר עם המקומי (אם עבדו משני מכשירים, או אחרי שחזור) */
function logMerge(local, remote) {
  const m = new Map();
  for (const r of [...(local || []), ...(remote && remote.items || [])]) if (r && r.id) m.set(r.id, m.has(r.id) ? dayMerge(m.get(r.id), r) : r);
  return mergeById([...m.values()], []);
}
/** אותו יום משני מכשירים: כל מטרה, ההערה והבדיקה היומית לחוד, לפי מתי נגעו בכל אחת (e.t).
    רשומה ישנה בלי t: לפי updatedAt של כל היום */
function dayMerge(a, b) {
  const sa = JSON.stringify(a), sb = JSON.stringify(b); if (sa === sb) return a;
  const ua = a.updatedAt || '', ub = b.updatedAt || '', [n, o] = ua > ub || (ua === ub && sa > sb) ? [a, b] : [b, a];   // n = החדש
  if (n.deleted || o.deleted || (!n.t && !o.t)) return n;
  const at = (r, k) => r.t ? r.t[k] || '' : r.updatedAt || '', old = k => at(o, k) > at(n, k);
  const goals = {}, t = {}, out = Object.assign({}, n);
  for (const g of [...new Set([...Object.keys(n.goals || {}), ...Object.keys(o.goals || {})])].sort()) {
    const x = (n.goals || {})[g], y = (o.goals || {})[g]; goals[g] = !x || (y && old('g:' + g)) ? y : x;
  }
  for (const k of new Set([...Object.keys(n), ...Object.keys(o)])) if (!['id', 'date', 'goals', 't', 'updatedAt'].includes(k) && o[k] !== undefined && (n[k] === undefined || old(k))) out[k] = o[k];
  for (const k of [...new Set([...Object.keys(n.t || {}), ...Object.keys(o.t || {})])].sort()) t[k] = [(n.t || {})[k] || '', (o.t || {})[k] || ''].sort()[1];
  return Object.assign(out, {goals, t});
}

/* ---------- כמה מכשירים (טלפון ודפדפן) ---------- */
/** השינויים שלי בימים, משני מכשירים. x = {items: {[date]: {day, at}}, gone: {[date]: at}}. gone = שינוי שבוטל, כדי שלא יחזור ממכשיר אחר */
function overridesMerge(a, b, plan, now) {
  const items = {}, gone = {}, limit = nowIso((now ?? Date.now()) - 30 * DAY);
  for (const x of [a, b]) for (const [d, at] of Object.entries(x && x.gone || {})) if (at > limit && at > (gone[d] || '')) gone[d] = at;
  for (const x of [a, b]) for (const [d, o] of Object.entries(x && x.items || {})) if (o && o.day && o.at > (gone[d] || '') && o.at > (items[d] ? items[d].at : '')) items[d] = o;
  const srt = o => Object.fromEntries(Object.keys(o).sort().map(k => [k, o[k]]));
  return {items: srt(overridesPrune(plan, items)), gone: srt(gone)};
}
/** הגדרות שנשארות בכל מכשיר לחוד: סוג הקול (לכל מכשיר קולות אחרים) */
const CONFIG_LOCAL = ['voicePick', 'updatedAt', 't'];
/** מצב משותף: הגדרות (כל אחת לפי מתי שונתה), איזו תשובה נקראה, ריצה של הסוכן ואימון פתוח. בתיקו: מה שבמאגר */
function stateMerge(mine, repo) {
  const a = mine || {}, b = repo || {}, config = {}, t = {}, at = (x, k) => (x.t || {})[k] || '', ca = a.config || {}, cb = b.config || {};
  for (const k of [...new Set([...Object.keys(ca), ...Object.keys(cb)])].sort()) {
    if (CONFIG_LOCAL.includes(k)) continue;
    const m = cb[k] === undefined || (ca[k] !== undefined && at(a, k) > at(b, k)) ? a : b;
    config[k] = m.config[k]; if (at(m, k)) t[k] = at(m, k);
  }
  const later = k => ((a[k] || {}).at || '') > ((b[k] || {}).at || '') ? a[k] : b[k] || a[k] || null;
  let run = later('run'); if (a.run && b.run && a.run.at === b.run.at) run = a.run.status === 'completed' ? a.run : b.run;
  return {v: 1, config, t, read: [a.read || '', b.read || ''].sort()[1], run, wk: later('wk')};
}
/** ממשיכים במכשיר הזה אימון שהתחיל במכשיר אחר: שעון שכבר עבר לא רושם סדרה לבד, אלא מחכה ל"המשך" */
function wkAdopt(goal, st, now) {
  if (st.paused || st.phase === 'done' || !st.endsAt || st.endsAt > now) return st;
  if (st.flow) return flowTick(goal, st, now).st;
  if (st.phase === 'rest') st = wkTick(goal, st, now).st;
  if (st.phase !== 'work' || !st.endsAt) return st;
  return Object.assign({}, st, {paused: true, left: wkWorkSec(wkEx(goal)[st.i]) * SEC});
}

/* ---------- הסוכן: משימות מהאפליקציה, תשובות, וגרסה שמחכה לאישור ----------
   הטלפון כותב: מהטלפון.json {items: [{id: 'tk:…', kind: 'task', text, app, re, at}]}. הענן כותב: סוכן.json {answers, release} */
const strList = l => (Array.isArray(l) ? l : []).filter(x => x != null && x !== '').map(String);
/** גרסה שהסוכן הכין בענן, ומחכה לאישור. כל מצב אחר: null */
function releaseClean(r) {
  if (!r || typeof r !== 'object' || r.state !== 'ready' || !/^[0-9a-f]{40}$/.test(r.sha || '') || !(+r.v > 0)) return null;
  return {v: +r.v, sha: r.sha, tid: String(r.tid || ''), at: String(r.at || ''), text: String(r.text || ''), changes: strList(r.changes).slice(0, 12), shots: strList(r.shots).filter(p => /^תמונות\/גרסה\/[\w-]+\.jpg$/.test(p)).slice(0, 4)};
}
function agentClean(raw) {
  const answers = (raw && Array.isArray(raw.answers) ? raw.answers : []).filter(x => x && x.id && x.text)
    .map(x => ({id: String(x.id), at: String(x.at || ''), kind: x.kind === 'app' ? 'app' : 'task', tid: String(x.tid || ''), text: String(x.text), ok: x.ok !== false, app: !!x.app, needsApp: !!x.needsApp}));
  return {v: 1, answers: answers.sort((a, b) => a.at < b.at ? 1 : -1).slice(0, 40), release: releaseClean(raw && raw.release)};
}
/** המשימות ששלחתי, מהחדשה: {n, a}. a = התשובה, או null כל עוד מחכים */
const taskList = (agent, notes) => live(notes).filter(n => n.kind === 'task').sort((x, y) => x.at < y.at ? 1 : -1).map(n => ({n, a: (agent && agent.answers || []).find(a => a.tid === n.id) || null}));

/* ---------- ייצוא ---------- */
function logRows(plan, log) {
  const rows = [['תאריך', 'יום מהניתוח', 'מטרה', 'סוג', 'בוצע', 'ק״מ', 'דקות', 'עלייה (מ׳)', 'הליכה (דק׳)', 'סדרות', 'כאב/קושי', 'הערה']];
  for (const e of live(log).slice().sort((a, b) => a.id < b.id ? -1 : 1)) {
    const day = planDay(plan, e.date);
    for (const [gid, g] of Object.entries(e.goals || {})) {
      const goal = (day.goals || []).find(x => x.id === gid) || {title: g.extra ? 'רכיבה נוספת' : gid, kind: g.kind || ''};
      rows.push([e.date, dayNum(plan, e.date) ?? '', goal.title, kindOf(goal).name, g.done ? 'כן' : 'לא', g.km || '', g.min || '', g.climb || '', g.walkMin || '', (g.sets || []).length || '', g.pain ?? '', g.note || '']);
    }
    if (e.note) rows.push([e.date, dayNum(plan, e.date) ?? '', 'הערה ליום', '', '', '', '', '', '', '', '', e.note]);
  }
  return rows;
}

return {
  SEC, MIN, HOUR, DAY, pad, clamp, uid, nowIso, stamp, num, mergeById, live,
  TZ_IL, tzOffset, zonedMs, localParts, todayIL, addDays, daysBetween, DAY_NAMES, HE_MONTHS, weekday, dayShort, dayLong, validTime, weekStart, minText, mmss,
  PREFS, pref, voiceVolume,
  KINDS, kindOf, EXERCISES, exOf,
  goalMinutes, dayMinutes, minutesText, planDays, planDay, dayNum, phaseOf, nextMilestone, isRestDay, targetText, exTargetText, planClean, planSetDay, planSwap, planMakeRest, planAddGoal, planRemoveGoal,
  logEntry, logSetGoal, logPatch, goalLog, dayStatus, dayPain, redFlags, PAIN_WARN, planOverlay, overridesPrune,
  wkStart, wkSetDone, wkNextPos, wkTick, wkPause, wkResume, wkSkipRest, wkJump, wkAddRest, wkView, wkSummary, wkIsTimed, restOf,
  weekStats, exProgress, painSeries, streak, totals,
  ridesParse, ridesImport,
  agentClean, taskList,
  REPO, repoUrl, b64encode, b64decode, logFile, logMerge, logRows,
  FLOW, flowClean, flowSegs, flowSeconds, flowGo,
  overridesMerge, stateMerge, wkAdopt, CONFIG_LOCAL,
};
});
