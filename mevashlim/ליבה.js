/* ליבה של "מה מבשלים": כל החישובים, בלי תלות בדפדפן.
   הדף טוען כ-window.ליבה (בדף: ל.xxx), והבדיקות ב-Node עם require.
   חלקים: עזר · זמן · הגדרות · קטגוריות · מצרכים וכמויות · פירוק טקסט · פרופיל והתאמה · חפיסה · קטגוריות (תצוגה) · ספר ·
          תכנון וקניות · סטטיסטיקה · סוכן ומקורות · סנכרון.
   אין כאן שום נתון אישי: הפרופיל, הספר והמתכונים מגיעים מהטלפון ומהמאגר הפרטי, לא מהקוד. */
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
  {k: 'eveningOn', label: '🍲 תזכורת ערב: מה מבשלים הערב?', type: 'toggle', def: true},
  {k: 'eveningAt', label: 'שעת תזכורת הערב', type: 'time', def: '16:30'},
  {k: 'planOn', label: '📅 תזכורת שישי לתכנון השבוע', type: 'toggle', def: false},
  {k: 'planAt', label: 'שעת תזכורת התכנון', type: 'time', def: '09:00'},
  {k: 'askReason', label: 'אחרי ✕ להציע סיבה (לא חובה)', type: 'toggle', def: true},
  {k: 'showEmpty', label: 'להציג קטגוריות ריקות', type: 'toggle', def: true},
  {k: 'haptic', label: 'רטט', type: 'toggle', def: true},
  {k: 'exitAsk', label: 'לשאול לפני יציאה', type: 'toggle', def: true},
  {k: 'cartQuick', label: '🕘 בסל: פס של מוצרים מהעבר', type: 'toggle', def: true},
  {k: 'cookAwake', label: 'המסך נשאר דולק במצב בישול', type: 'toggle', def: true},
];
function pref(config, k) { const p = PREFS.find(x => x.k === k); return config && config[k] != null ? config[k] : p ? p.def : undefined; }

/* =====================================================================
   טבלת הקטגוריות. הציר הראשון, "סגנון", הוא החלוקה הראשית בבית ובקטגוריות. הסוכן מסווג רק לפי המפתחות האלה (הוראות לסוכן.md).
   hidden: "אחר" בציר שאין לו "אחר" משלו. מוצג רק כשיש בו משהו
   ===================================================================== */
const S = (key, name) => ({key, name});
/* ---------- סגנונות: כל מתכון מקבל סגנון אחד, הכלל הראשון שמתאים לשם. מחושב לבד גם למתכון חדש. תיקון ידני (style) גובר. "איך מכינים" (HOW): אפשר כמה ---------- */
const STYLE_GROUPS = [{key: 'meal', ic: '🍗', name: 'עיקריות'}, {key: 'dough', ic: '🍝', name: 'פסטה, אורז ולחם'}, {key: 'fresh', ic: '🥗', name: 'מרקים, סלטים וירקות'}, {key: 'sweet', ic: '🍰', name: 'מתוקים'}, {key: 'morning', ic: '🍳', name: 'בוקר'}];
const STYLES = [
  ['meal', 'roast', '🍗', 'עוף בתנור ובאייר פרייר'], ['meal', 'crispy', '🍤', 'שניצלים ועוף פריך'], ['meal', 'chicken', '🐔', 'עוף במחבת וברוטב'], ['meal', 'meat', '🥩', 'בשר, צלי וסטייק'], ['meal', 'balls', '🧆', 'קציצות וקבב'],
  ['meal', 'burger', '🍔', 'המבורגרים'], ['meal', 'fish', '🐟', 'סלמון ודגים'], ['meal', 'curry', '🍛', 'קארי ותבשילים'], ['meal', 'asian', '🥢', 'מוקפצים ואסייתי'], ['meal', 'mex', '🌮', 'טאקו, בוריטו וקסדייה'], ['meal', 'grill', '🥙', 'שווארמה ושיפודים'],
  ['dough', 'pasta', '🍝', 'פסטות'], ['dough', 'lasagna', '🧀', 'לזניות ופסטה בתנור'], ['dough', 'rice', '🍚', 'אורז וקערות'], ['dough', 'pizza', '🍕', 'פיצות וקלצונה'], ['dough', 'bread', '🥖', 'לחמים ופיתות'], ['dough', 'pie', '🥧', 'פשטידות ומאפים מלוחים'],
  ['fresh', 'soup', '🍲', 'מרקים'], ['fresh', 'salad', '🥗', 'סלטים'], ['fresh', 'potato', '🥔', 'תפוחי אדמה ובטטה'], ['fresh', 'veg', '🥦', 'ירקות, טופו ולביבות'], ['fresh', 'nosh', '🥨', 'נשנושים מלוחים'], ['fresh', 'sauce', '🥫', 'רטבים וממרחים'],
  ['sweet', 'cheesecake', '🍰', 'עוגות גבינה'], ['sweet', 'choc', '🍫', 'עוגות שוקולד ובראוניז'], ['sweet', 'cake', '🎂', 'עוגות אחרות ולחם בננה'], ['sweet', 'cookie', '🍪', 'עוגיות'], ['sweet', 'cups', '🍮', 'מוס, פודינג וקינוחי כוס'], ['sweet', 'ice', '🍨', 'גלידות וקפואים'], ['sweet', 'bites', '🍬', 'כדורי שוקולד וחטיפים'], ['sweet', 'donut', '🍩', 'סופגניות ומאפים מתוקים'],
  ['morning', 'pancake', '🥞', 'פנקייקים, ופלים ופרנץ׳ טוסט'], ['morning', 'oats', '🥣', 'שיבולת שועל וגרנולה'], ['morning', 'eggs', '🍳', 'ביצים ושקשוקה'], ['morning', 'sandwich', '🥪', 'כריכים וטוסטים'],
].map(([g, key, ic, name]) => ({key, ic, name, g})).concat({key: 'other', ic: '🍽️', name: 'עוד מתכונים', g: 'meal', hidden: true});
const has = (r, k, v) => [].concat(r[k] || []).includes(v);
/** [סגנון, מה יש בשם, מה פוסל, תנאי נוסף]. הסדר קובע: "סלט פסטה" הוא סלט, "פסטה אפויה" היא פסטה בתנור */
const STYLE_RULES = [
  ['sauce', /^(רוטב|שישה רטבי|רטבי|ממרח|צ.?ימיצ|פסטו |מרינדה|חומוס ביתי|נוטלה)/, /בצק/], ['soup', /מרק(?!ח)|ראמן/],
  ['cheesecake', /עוג(ת|ות|יות) ?גבינה|צ.יזקייק|cheesecake/i], ['ice', /גליד|ארטיק|סורבה|אייס קפה|קפוא(ים)?$/, /ספגטי|פסטה/],
  ['oats', /דייס|שיבולת שועל|גרנולה|דגני בוקר/, /מאפינס|ופל|^עוג|פנקייק|לחם/], ['pancake', /פנקייק|(^|\s)ופל(ים|$|\s)|פרנץ|(^|\s)קרפ/],
  ['cups', /(^|\s)(מוס|פודינג|פרפה|פנה קוטה|מלבי) |טירמיסו|קינוח שוקולד|קראמבל|(^|\s)מוס$/, /סופגני/], ['donut', /סופגני|מאפי (תפוח|בננה)|מאפינס|לביבות (שמרים|גבינה מתוק)|קינמון רול|שושני/],
  ['bites', /חטיפי?(\s|$)|כדורי (שוקולד|תמרים|אנרגיה)|טראפל|בצק עוגיות|קראנץ|שוקולד ביתי|כוס חמאת בוטנים|כריות|פאדג.$/, /חומוס|עוגת|תפוחי אדמה/], ['cookie', /עוגי|שורטברד|ביסקוטי/],
  ['choc', /בראוני|(עוג|טורט |טארט |ספל).*(שוקולד|נוטלה)|שוקולד.*עוג/], ['cake', /(^|\s)עוג|לחם בננה|(^|\s)(טורט|טארט)(\s|$)/],
  ['lasagna', /לזני|(פסטה|מק אנד|מקרוני|אורזו|ניוקי|זיטי).*(אפוי|תבנית|בתנור)|מאפה.*(פסטה|מק אנד|אורזו|ניוקי)|ספגטי מיליון/, /סלט/],
  ['salad', /סלט/, /(עם|על) (סלט|.*וסלט)|וסלט|לסלט/], ['bread', /קרקר/], ['pizza', /פיצ(ה|ת|ות)(\s|$)|קלצונ|ביגה/, /קינוח|בוריטו/], ['burger', /בורגר/, /הלפר|טאקו/],
  ['mex', /טאקו|טוסטדס|בוריטו|אנצ.?ילד|קסדי|פחיט|פאהיט|טאקיטו|טורטי|נאצ/, /שניצל|אורזו|קערת/], ['grill', /שווארמ|שיפוד|עראיס|פיתות בשר|סאטה|גירוס|על האש/],
  ['balls', /קציצ|קבב|כדורי (בשר|עוף)|נקניקיות עוף/], ['nosh', /חומוס (קלוי|פריך)|חטיפי חומוס|מקלות מוצרלה|קממבר אפוי|תפוצ.יפס$|פופקורן$/],
  ['crispy', /שניצל|נאגט|פופקורן|פופרס|כנפי|רצועות עוף|קריספי|קאטסו|עוף (פריך|מטוגן)|פרמיג|ציפוי/, /סלמון|מק אנד|קציצ|טופו|לביב/],
  ['pie', /(^|\s)קיש(?! פריטטה)/], ['eggs', /שקשוק|חבית|פריטט|(^|\s)ביצ(ה|ים)|אומלט/, /אטריות|תבשיל|כריך|בייגל|אורז/], ['sandwich', /כריך|טוסט|ראפ |בייגל (דף|עם)/], ['bread', /(^|\s)לחם|לחמני|פית(ה|ות)|פוקאצ|בייגל|לאפה|(^|\s)חלה(\s|$)/],
  ['asian', /מוקפץ|פאד תאי|אורז מטוגן|אטריות|נודלס|קוריאני|מונגולי|בסגנון סיני|מתוק וחמוץ|צ.ילי מתוק|מומו|גיוזה|מדפי אורז|מזוגג/],
  ['pasta', /פסט(ה|ת)|ספגטי|(^|\s)פנה |אלפרדו|קרבונר|ניוקי|אורזו|בולונז|מק אנד|הלפר|פטוצ/], ['fish', /סלמון|(^|\s)דג(ים)?(\s|$)|טונה|אמנון|סושי|שרימפס/], ['asian', /טריאקי|אסייתי/, /טופו/],
  ['meat', /סטייק|צלי (כתף|בקר)|גולאש|סטרוגנוף|קון קרנה|תבשיל בקר|אסאדו|אונטריב/, /קער/], ['rice', /ביריאני|קער|(^|\s|ו)אורז/, /שיפוד|קארי|טיקה|תבשיל/], ['curry', /קארי|תבשיל|צ.ולה|צ.ילי|קדרה|טיקה|מסאלה|תבנית עגבניות/, /תבנית שוקי|צ.ילי מתוק|ברוטב צ/],
  ['veg', /לביב|טופו|טמפה/], ['pie', /פשטיד|(^|\s)פאי|מאפה|לחמניות ספירלה/, /עוף/], ['potato', /^(צ.יפס|פירה|תפוחי אדמה|בטטות|האש|פרוסות בטטה)/],
];
/** בלי מילה מוכרת בשם: לפי הסיווג של המתכון */
const styleRest = (r, t) => has(r, 'type', 'dessert') ? 'bites' : has(r, 'type', 'sauce') ? 'sauce' : has(r, 'type', 'salad') ? 'salad' : has(r, 'type', 'soup') ? 'soup'
  : r.main === 'chicken' ? (has(r, 'sub', 'oven') || /תנור|צלוי|אפוי|תבנית|פרייר|נינג/.test(t) ? 'roast' : 'chicken') : r.main === 'beef' ? 'meat' : r.main === 'fish' ? 'fish' : r.main === 'pasta' ? 'pasta'
  : r.main === 'egg' || has(r, 'type', 'breakfast') ? 'eggs' : has(r, 'type', 'bake') ? 'pie' : has(r, 'type', 'snack') ? 'nosh' : r.main === 'grain' ? 'rice' : has(r, 'type', 'side') || ['veg', 'legume'].includes(r.main) || has(r, 'diet', 'veg') ? 'veg' : 'other';
const styleMemo = new WeakMap();
function styleOf(r) {
  if (r.style && STYLES.some(s => s.key === r.style)) return r.style; let k = styleMemo.get(r); if (k) return k;
  const t = String(r.titleHe || r.title || '').replace(/[׳’`]/g, "'").trim(), hit = STYLE_RULES.find(([, yes, no]) => yes.test(t) && !(no && no.test(t)));
  k = hit ? hit[0] : styleRest(r, t); styleMemo.set(r, k); return k;
}
const styleGroup = r => (STYLES.find(s => s.key === styleOf(r)) || {}).g || 'meal', tOf = r => r.titleHe || r.title || '';
const HOW = [
  ['micro', '♨️', 'במיקרוגל', r => /מיקרו|בספל|עוגת ספל/.test(tOf(r)) || (r.steps || []).some(s => /מבשלים במיקרו|אופים במיקרו/.test(s)) || (has(r, 'equip', 'מיקרוגל') && !has(r, 'equip', 'תנור') && !isAir(r) && !has(r, 'sub', 'nobake') && styleOf(r) !== 'bites')],
  ['air', '🍟', 'באייר פרייר', r => isAir(r)],
  ['pot', '🍲', 'בסיר או במחבת אחת', r => /(סיר|מחבת|כלי) אחד|(במחבת|בסיר) אחת/.test(tOf(r)) || (has(r, 'sub', 'pot') && !has(r, 'equip', 'תנור'))],
  ['tray', '🍽️', 'בתבנית אחת', r => /תבנית|בכלי אחד/.test(tOf(r)) && has(r, 'type', 'main')],
  ['nobake', '🧊', 'קינוחים בלי אפייה', r => styleGroup(r) === 'sweet' && !has(r, 'equip', 'תנור') && !/אפייה של|בספל|מיקרו/.test(tOf(r)) && (has(r, 'sub', 'nobake') || ['ice', 'cups', 'bites'].includes(styleOf(r)) || /(ללא|בלי) אפי/.test(tOf(r)))],
  ['min15', '⚡', 'מוכן ב-15 דקות', r => r.total > 0 && r.total <= 15],
  ['slow', '🕰️', 'בישול ארוך', r => has(r, 'equip', 'סיר בישול איטי') || /(בישול|בישולים) (ארוך|איטי)/.test(tOf(r)) || (r.total >= 120 && ['roast', 'chicken', 'meat', 'curry', 'soup', 'rice'].includes(styleOf(r)))],
  ['fit', '💪', 'קינוחים חלבוניים ובריאים', r => styleGroup(r) === 'sweet' && (has(r, 'diet', 'protein') || has(r, 'diet', 'light') || /חלבון|חלבוני|בריא|דל(ת)? קלוריות|(בלי|ללא) סוכר/.test(tOf(r)))],
];
const CAT_AXES = [
  {key: 'style', name: 'סגנון', multi: false, cats: STYLES},
  {key: 'how', name: 'איך מכינים', cats: HOW.map(([key, ic, name]) => ({key, ic, name, auto: true}))},
  {key: 'type', name: 'סוג מנה', multi: true, cats: [
    {key: 'main', ic: '🍗', name: 'עיקריות', subs: [S('chicken', 'עוף'), S('beef', 'בקר'), S('fish', 'דגים'), S('veg', 'צמחוני'), S('stirfry', 'מוקפץ'), S('oven', 'בתנור'), S('pot', 'בסיר'), S('bbq', 'על האש')]},
    {key: 'side', ic: '🥔', name: 'תוספות', subs: [S('rice', 'אורז ודגנים'), S('potato', 'תפוחי אדמה'), S('veggies', 'ירקות'), S('pasta', 'פסטה')]},
    {key: 'salad', ic: '🥗', name: 'סלטים', subs: [S('green', 'ירוקים'), S('grain', 'עם דגנים'), S('legume', 'עם קטניות'), S('warm', 'חמים')]},
    {key: 'soup', ic: '🍲', name: 'מרקים', subs: [S('veggies', 'ירקות'), S('legume', 'קטניות'), S('meat', 'עוף ובשר'), S('cold', 'קרים')]},
    {key: 'bake', ic: '🥖', name: 'מאפים ולחמים', subs: [S('bread', 'לחמים'), S('savory', 'מאפים מלוחים'), S('pie', 'פשטידות'), S('pizza', 'פיצה ופוקאצ׳ה')]},
    {key: 'dessert', ic: '🍰', name: 'קינוחים', subs: [S('cake', 'עוגות'), S('cookie', 'עוגיות'), S('cream', 'קרים וקרמים'), S('fruit', 'פירות'), S('nobake', 'בלי אפייה')]},
    {key: 'breakfast', ic: '🍳', name: 'ארוחות בוקר', subs: [S('egg', 'ביצים'), S('pancake', 'פנקייקים'), S('porridge', 'דייסות'), S('sandwich', 'כריכים')]},
    {key: 'snack', ic: '🥨', name: 'נשנושים', subs: [S('dip', 'מטבלים'), S('bite', 'חטיפים'), S('finger', 'אצבעות')]},
    {key: 'sauce', ic: '🥫', name: 'רטבים וממרחים', subs: [S('sauce', 'רטבים'), S('spread', 'ממרחים'), S('spice', 'תיבולים')]},
    {key: 'other', ic: '🍽️', name: 'אחר', subs: [], hidden: true},
  ]},
  {key: 'diet', name: 'תזונה', multi: true, cats: [
    {key: 'veg', ic: '🌱', name: 'צמחוני'}, {key: 'vegan', ic: '🌿', name: 'טבעוני'}, {key: 'gf', ic: '🌾', name: 'בלי גלוטן'},
    {key: 'protein', ic: '💪', name: 'עתיר חלבון'}, {key: 'light', ic: '🪶', name: 'קל'},
  ]},
  {key: 'cuisine', name: 'מטבח', multi: false, cats: [
    {key: 'il', ic: '🇮🇱', name: 'ישראלי'}, {key: 'it', ic: '🇮🇹', name: 'איטלקי'}, {key: 'asia', ic: '🥢', name: 'אסייתי'},
    {key: 'mx', ic: '🇲🇽', name: 'מקסיקני'}, {key: 'med', ic: '🫒', name: 'ים-תיכוני'}, {key: 'ma', ic: '🇲🇦', name: 'מרוקאי וצפון אפריקאי'},
    {key: 'in', ic: '🇮🇳', name: 'הודי'}, {key: 'us', ic: '🇺🇸', name: 'אמריקאי'}, {key: 'other', ic: '🌍', name: 'אחר'},
  ]},
  {key: 'main', name: 'מצרך', multi: false, cats: [
    {key: 'chicken', ic: '🐔', name: 'עוף'}, {key: 'beef', ic: '🥩', name: 'בקר'}, {key: 'fish', ic: '🐟', name: 'דגים'},
    {key: 'egg', ic: '🥚', name: 'ביצים'}, {key: 'cheese', ic: '🧀', name: 'גבינות'}, {key: 'legume', ic: '🫘', name: 'קטניות'},
    {key: 'pasta', ic: '🍝', name: 'פסטה'}, {key: 'grain', ic: '🍚', name: 'אורז ודגנים'}, {key: 'veg', ic: '🥦', name: 'ירקות'},
    {key: 'other', ic: '🍽️', name: 'אחר', hidden: true},
  ]},
  {key: 'from', name: 'מאיפה', cats: [{key: 'muse', ic: '📲', name: 'ממיוז', auto: true}, {key: 'web', ic: '🌐', name: 'מהאתרים', auto: true}, {key: 'mine', ic: '✍️', name: 'שלי', auto: true}]},
  {key: 'occasion', name: 'אירוע', multi: true, cats: [
    {key: 'quick', ic: '⚡', name: 'ערב מהיר', auto: true}, {key: 'prep5', ic: '⏱', name: '5 דקות עבודה', auto: true}, {key: 'friday', ic: '🕯️', name: 'ארוחת שישי'}, {key: 'guests', ic: '🎉', name: 'אירוח'},
    {key: 'lunchbox', ic: '🎒', name: 'קופסת אוכל'}, {key: 'freezer', ic: '🧊', name: 'מראש ולהקפאה'}, {key: 'bbq', ic: '🔥', name: 'על האש'}, {key: 'holiday', ic: '🕎', name: 'חגים'},
  ]},
  {key: 'pop', name: 'פופולריות', cats: [{key: 'hot', ic: '🔥', name: 'פופולרי', auto: true}, {key: 'low', ic: '🌙', name: 'פחות פופולרי', auto: true}, {key: 'na', ic: '❔', name: 'לא ידוע', auto: true, hidden: true}]},
];
const CATS0 = JSON.parse(JSON.stringify(CAT_AXES));
const axisOf = k => CAT_AXES.find(a => a.key === k) || CAT_AXES[0];
const catInfo = (axis, key) => axisOf(axis).cats.find(c => c.key === key) || null;
const catName = (axis, key) => { const c = catInfo(axis, key); return c ? c.name : ''; };

const LEVEL_NAMES = {1: 'קל', 2: 'בינוני', 3: 'מאתגר'};
const levelName = l => LEVEL_NAMES[l] || '';
const KOSHER_NAMES = {meat: 'בשרי', dairy: 'חלבי', parve: 'פרווה', mixed: 'בשר וחלב', treif: 'לא כשר'};
const KOSHER_ICONS = {meat: '🥩', dairy: '🧀', parve: '🌿', mixed: '⚠️', treif: '⚠️'};
const kosherName = k => KOSHER_NAMES[k] || '';

/* ---------- הגדרות תצוגה שהסוכן משנה לפי בקשה בפידבק (סוכן.json ← app) ---------- */
const CARD_FIELDS = ['time', 'level', 'kosher', 'ingredients', 'source'];
let CFG = {hide: [], notice: '', categories: null};
function appCfgClean(a) {
  a = a && typeof a === 'object' ? a : {};
  const cats = {}; let any = false;
  for (const ax of CATS0) {
    const l = a.categories && Array.isArray(a.categories[ax.key]) ? a.categories[ax.key].filter(c => c && c.key && c.name) : [];
    if (l.length < 2) continue;
    any = true;
    cats[ax.key] = l.map(c => ({key: String(c.key), ic: String(c.ic || '🍽️'), name: String(c.name),
      subs: (Array.isArray(c.subs) ? c.subs : []).filter(s => s && s.key && s.name).map(s => ({key: String(s.key), name: String(s.name)}))}));
  }
  return {hide: (Array.isArray(a.hide) ? a.hide : []).filter(x => CARD_FIELDS.includes(x)), notice: String(a.notice || '').slice(0, 400), categories: any ? cats : null};
}
/** מחליף את ההגדרות הפעילות, ואת הקטגוריות במקום (כולם מחזיקים את אותו מערך). "אחר" ו"ערב מהיר" תמיד נשארים */
function setAppCfg(a) {
  CFG = appCfgClean(a);
  CATS0.forEach((ax, i) => {
    const over = CFG.categories && CFG.categories[ax.key], base = JSON.parse(JSON.stringify(ax.cats));
    CAT_AXES[i].cats = !over ? base : ax.key === 'style' ? base.map(c => Object.assign(c, (({ic, name}) => ({ic, name}))(over.find(o => o.key === c.key) || c))) : over.concat(base.filter(c => (c.key === 'other' || c.auto) && !over.some(o => o.key === c.key)));
  });
  return CFG;
}
const appCfg = () => CFG;

/* =====================================================================
   מצרכים וכמויות
   ===================================================================== */
const FINAL = {'ם': 'מ', 'ן': 'נ', 'ץ': 'צ', 'ף': 'פ', 'ך': 'כ'};
/** ניקוד, גרשיים, אותיות סופיות ורווחים: צורה אחת להשוואה */
const fold = s => String(s || '').replace(/[\u0591-\u05C7]/g, '').replace(/['"`׳״’‘“”]/g, '׳').replace(/[םןץףך]/g, c => FINAL[c])
  .replace(/יי/g, 'י').replace(/וו/g, 'ו').toLowerCase().replace(/\s+/g, ' ').trim();
/** שורש פשוט: בלי רבים, ה' בסוף או סמיכות. חריגים: מילים שהסיומת היא חלק מהן */
const STEM_KEEP = new Set(['ענבימ', 'מצות', 'תות', 'קרי', 'סלרי', 'צילי', 'רוזמרינ', 'קארי', 'טרי']);
function stem(w) {
  if (STEM_KEEP.has(w)) return w;
  for (const suf of ['ימ', 'ות', 'ה', 'י']) if (w.endsWith(suf) && w.length - suf.length >= (suf.length === 2 ? 2 : 3)) return w.slice(0, -suf.length);
  if (w.length === 4 && w.endsWith('ה')) return w.slice(0, 3);
  return w;
}
const words = s => fold(s).replace(/[^\u05d0-\u05eaa-z0-9׳%]+/g, ' ').split(' ').filter(Boolean);
const stems = s => words(s).map(stem);

const DESC = new Set('קצוץ קצוצה קצוצים קצוצות טרי טריה טריים טריות גדול גדולה גדולים גדולות קטן קטנה קטנים קטנות דק דקה דקים כתוש כתושה כתושים כתושות פרוס פרוסה פרוסים מגורד מגורדת מגורדים מגוררת מגורר בינוני בינונית בינוניים בינוניות קלוף קלופה קלופים קלופות חתוך חתוכה חתוכים חתוכות שטוף שטופה שטופים קפוא קפואה קפואים קפואות מבושל מבושלת מבושלים מסונן מסוננים מסוננת גס דק׳ היטב לקישוט להגשה לטיגון לזילוף בערך סחוט סחוטים סחוטה מופרד מופרדים מנופה מומס מומסת רך רכה רכים בשל בשלה בשלים בשלות אופציונלי מפורק מפורקת חצוי חצויים'.split(' ').map(fold));
const DESC_STEMS = new Set([...DESC].map(stem));
/** יחידות: צורה בטקסט ← צורה אחת. [יחיד, רבים, סמיכות יחיד] */
const UNIT_FORMS = [
  ['כוס', 'כוסות'], ['כף', 'כפות'], ['כפית', 'כפיות'], ['ק״ג', 'ק״ג', '', 'קג', 'קילו', 'קילוגרם', 'kg'], ['גרם', 'גרם', '', 'גר׳', 'ג׳', 'גר', 'ג', 'g', 'gr'],
  ['מ״ל', 'מ״ל', '', 'מל', 'ml'], ['ליטר', 'ליטר', '', 'ליטרים'], ['חבילה', 'חבילות', 'חבילת'], ['שקית', 'שקיות'], ['פחית', 'פחיות'],
  ['קופסה', 'קופסאות', 'קופסת', 'קופסא', 'קופסות'], ['צנצנת', 'צנצנות'], ['מיכל', 'מיכלים', '', 'מיכלי'], ['גביע', 'גביעים', '', 'גביעי'], ['חופן', 'חופנים'],
  ['קורט', 'קורט'], ['צרור', 'צרורות'], ['ענף', 'ענפים', '', 'ענפי'], ['שן', 'שיני', 'שן', 'שיניים'], ['פרוסה', 'פרוסות', 'פרוסת'], ['ראש', 'ראשי'],
  ['יחידה', 'יחידות', '', 'יח׳', 'יח'], ['טיפה', 'טיפות', 'טיפת'], ['מקל', 'מקלות'], ['בקבוק', 'בקבוקים'], ['שקיק', 'שקיקים'], ['כדור', 'כדורי'],
];
const UNIT_MAP = new Map();
for (const f of UNIT_FORMS) for (const x of f) if (x) UNIT_MAP.set(fold(x), f[0]);
const PLURAL_UNITS = new Set(UNIT_FORMS.filter(f => f[1] !== f[0]).map(f => fold(f[1])).concat(['שיניים', 'גרם', 'גר׳', 'ג׳', 'גר', 'ג', 'ענפי', 'מיכלי', 'גביעי', 'ליטרים'].map(fold)));
const FRAC = {'½': .5, '¼': .25, '¾': .75, '⅓': 1 / 3, '⅔': 2 / 3, '⅛': .125};
const FRAC_W = {'חצי': .5, 'רבע': .25, 'שליש': 1 / 3, 'שלושת רבעי': .75, 'שני שליש': 2 / 3};
const QWORDS = {'חצי': .5, 'רבע': .25, 'שליש': 1 / 3, 'אחד': 1, 'אחת': 1, 'שני': 2, 'שתי': 2, 'שניים': 2, 'שתיים': 2, 'שלושה': 3, 'שלוש': 3, 'ארבעה': 4, 'ארבע': 4, 'חמישה': 5, 'חמש': 5, 'שישה': 6, 'שש': 6};
const QN = '(?:\\d+\\s+\\d+\\/\\d+|\\d+\\/\\d+|\\d+(?:[.,]\\d+)?\\s*[½¼¾⅓⅔⅛]?|[½¼¾⅓⅔⅛])';
function qVal(s) {
  s = String(s).trim().replace(',', '.'); let m;
  if ((m = /^(\d+)\s+(\d+)\/(\d+)$/.exec(s))) return +m[1] + m[2] / m[3];
  if ((m = /^(\d+)\/(\d+)$/.exec(s))) return +m[2] ? m[1] / m[2] : null;
  if ((m = /^([\d.]*)\s*([½¼¾⅓⅔⅛])$/.exec(s))) return (+m[1] || 0) + FRAC[m[2]];
  return num(s);
}
const isHead = x => !!(x && (x.head || /[:：]\s*$/.test(String(x.name || ''))));
/** שורה של מצרך ← {q, unit, name}. "2 בצלים גדולים", "בצל 1", "חצי כוס סוכר", "כוס וחצי קמח", "קמח - 500 גרם", "לרוטב:" */
function parseIng(line) {
  if (line && typeof line === 'object') {
    const o = {q: line.q == null || line.q === '' ? null : num(line.q), q2: num(line.q2) > 0 ? num(line.q2) : null, unit: String(line.unit || ''), name: String(line.name || '').trim()};
    if (o.q > 0 && !o.unit && /^ו-?(חצי|רבע|שליש|שלושת רבעי|שני שליש)\s/.test(o.name)) { const x = parseIng(o.q + ' ' + o.name); return line.main ? Object.assign(x, {main: true}) : x; }   // "5" + "ושלושת רבעי כוסות קמח"
    if (o.q != null && o.q <= 0) o.q = null; if (o.q == null || o.q2 <= o.q) o.q2 = null; if (o.q2 == null) delete o.q2;
    if (UNIT_MAP.has(fold(o.unit))) o.unit = UNIT_MAP.get(fold(o.unit));
    if (line.main) o.main = true; if (isHead(line)) { o.head = true; o.q = null; o.unit = ''; }
    return o;
  }
  let s = String(line || '').replace(/^[\s•▪·*\-–—]+/, '').replace(/\s+/g, ' ').trim();
  if (/[:：]$/.test(s) && !/\d/.test(s)) return {q: null, unit: '', name: s, head: true};
  let q = null, q2 = null, unit = '', m;
  const takeUnit = () => {
    const u = /^([^\s]+)(?:\s+של)?(?:\s+(.*))?$/.exec(s);
    const key = u && fold(u[1].replace(/[.,]$/, ''));
    if (u && u[2] && UNIT_MAP.has(key)) { unit = UNIT_MAP.get(key); s = u[2]; return true; }
    return false;
  };
  if ((m = new RegExp(`^(${QN})(?:\\s*[-–]\\s*(${QN}))?\\s*(?=[^\\d\\s%])`).exec(s))) {
    q = qVal(m[1]); q2 = m[2] ? qVal(m[2]) : null; s = s.slice(m[0].length); takeUnit();
  } else if ((m = /^(שלושת רבעי|שלושה רבעי)\s+/.exec(s))) { q = .75; s = s.slice(m[0].length); takeUnit(); }
  else if ((m = /^([א-ת]+)\s+/.exec(s)) && QWORDS[m[1]]) { q = QWORDS[m[1]]; s = s.slice(m[0].length); takeUnit(); }
  else if (!PLURAL_UNITS.has(fold((/^\S+/.exec(s) || [''])[0])) && takeUnit()) q = 1;   // "כפית כמון" = 1, אבל "שיני שום" בלי מספר = בלי כמות
  // "כוס וחצי קמח"
  if (q != null && (m = /^ו-?(חצי|רבע|שליש|שלושת רבעי|שני שליש)\s+/.exec(s))) { q += FRAC_W[m[1]]; s = s.slice(m[0].length); if (!unit) takeUnit(); }
  // הכמות בסוף: "בצל 1", "קמח - 500 גרם"
  if (q == null && (m = new RegExp(`^(.*?[א-תa-z)])\\s*[-–:,]?\\s+(${QN})\\s*([^\\s\\d]+)?$`, 'i').exec(s))) {
    const u = m[3] ? UNIT_MAP.get(fold(m[3])) : '';
    if ((!m[3] || u) && qVal(m[2]) > 0 && !/^0\d/.test(m[2])) { /* "קמח 00" הוא שם, לא כמות */ q = qVal(m[2]); unit = u || ''; s = m[1].replace(/\s*[-–:,]\s*$/, ''); }
  }
  if (q != null && !(q > 0)) q = null;
  const o = {q, unit, name: s.trim()}; if (q != null && q2 > q) o.q2 = q2; return o;
}
/** שם המצרך לתצוגה בקניות: בלי סוגריים, הערות ותיאורים ("בצלים גדולים קצוצים" ← "בצלים") */
function ingName(name) {
  const s = String(name || '').replace(/\([^)]*\)/g, ' ').split(/,|;| או | - | – |\/ /)[0].replace(/לפי הטעם|לפי טעם|לטעם/g, ' ').replace(/\s+/g, ' ').trim();
  const w = s.split(' ').filter(x => { const f = fold(x); return !(DESC.has(f) || DESC_STEMS.has(stem(f))); });
  return (w.length ? w.join(' ') : s) || String(name || '').trim();
}
/** שם מנורמל להשוואה: "2 בצלים גדולים קצוצים" ← "בצל" */
const _norm = new Map();
function normIng(name) {
  const k = String(name || ''); let v = _norm.get(k);
  if (v == null) { v = stems(ingName(parseIng(k).name)).filter(x => x !== 'של').join(' '); if (_norm.size > 20000) _norm.clear(); _norm.set(k, v); }
  return v;
}
/** משפחות: מי שכותב "דגים" מתכוון גם לסלמון. חשוב במיוחד ב"בשום אופן" (אלרגיות) */
const ING_GROUPS = {
  'דגים': 'סלמון טונה אמנון לברק דניס בקלה מושט מוסר פורל הרינג סרדינים אנשובי קרפיון לוקוס בורי מקרל נסיכה זהבון הליבוט',
  'פירות ים': 'שרימפס קלמרי סרטן סרטנים צדפות מולים לובסטר תמנון חסילונים שרימפסים',
  'אגוזים': 'אגוז שקדים קשיו פקאן פיסטוק לוז מקדמיה פיסטוקים פרלינה מרציפן נוטלה',
  'בקר': 'סטייק אנטריקוט אסאדו סינטה שריר',
  'עוף': 'פרגיות פרגית כרעיים כנפיים שוקיים הודו',
  'גלוטן': 'קמח פסטה לחם בורגול קוסקוס חיטה שעורה כוסמין פתיתים אטריות ספגטי',
  'קטניות': 'עדשים שעועית חומוס אפונה פול לוביה מש',
  'מוצרי חלב': 'חלב גבינה גבינת חמאה שמנת יוגורט פרמזן מוצרלה פטה קוטג׳ ריקוטה מסקרפונה לבנה',
  'חריף': 'צ׳ילי ג׳לפניו חריסה סחוג סריראצ׳ה שאטה',
};
const GROUPS = new Map(Object.entries(ING_GROUPS).map(([k, v]) => [stems(k).join(' '), v.split(' ').map(x => stem(fold(x)))]));
GROUPS.set(stem(fold('חלב')), []);
const PREFIX = /^[והבלמש]/;
const wordEq = (w, x) => w === x || (w.length > 3 && PREFIX.test(w) && w.slice(1) === x);
/** האם מצרך מהפרופיל ("עוף", "שמן זית", "דגים") נמצא בשם של מצרך במתכון */
function ingMatch(item, name) {
  const a = stems(item), b = stems(ingName(name) === name ? name : ingName(name) + ' ' + name);
  if (!a.length || !b.length) return false;
  for (let i = 0; i + a.length <= b.length; i++) if (a.every((x, j) => wordEq(b[i + j], x))) return true;
  const g = GROUPS.get(a.join(' '));
  return !!(g && b.some(w => g.some(x => wordEq(w, x))));
}
/** בבית תמיד: השם עצמו, או השם עם תיאור שלא משנה ("פלפל שחור גרוס" = פלפל, "פלפל אדום" לא) */
const PANTRY_SOFT = new Set(stems('שחור גרוס לבן דק גס ימי כתית מעולה יבש סגול בסמטי יסמין פנה ספגטי עגול רב תכליתי רגיל דק אטלנטי הימלאיה אורגני קריסטל חופש צהוב טחון ים שלם').concat(['l', 'm']));
function inPantry(pantry, name) {
  const b = normIng(name).split(' ').filter(Boolean);
  return (pantry || []).some(p => { const a = normIng(p).split(' ').filter(Boolean);
    return a.length && a.length <= b.length && a.every((x, i) => x === b[i]) && b.slice(a.length).every(w => PANTRY_SOFT.has(w)); });
}

const NICE = [[0, ''], [.25, '¼'], [1 / 3, '⅓'], [.5, '½'], [2 / 3, '⅔'], [.75, '¾'], [1, '']];
/** שבר נוח: ¼ ⅓ ½ ⅔ ¾. מ-20 ומעלה מספר שלם (אפיון התצוגה, סעיף 4). כמות קטנה לא נעלמת */
function niceQty(x) {
  if (!(x > 0)) return null;
  if (x >= 20) return Math.round(x);
  if (x < .19) return .125;
  const w = Math.floor(x + 1e-9), f = x - w; let best = NICE[0];
  for (const o of NICE) if (Math.abs(f - o[0]) < Math.abs(f - best[0]) - 1e-9) best = o;
  return w + best[0] || .25;
}
function scaleQty(ings, from, to) {
  const f = +to > 0 && +from > 0 ? to / from : 1;
  return (ings || []).map(x => { const o = parseIng(x); return f === 1 || o.q == null ? o : Object.assign(o, {q: niceQty(o.q * f)}, o.q2 ? {q2: niceQty(o.q2 * f)} : {}); });
}
/** 1.5 ← "1½". ערך שהוא לא שבר נוח מוצג כמספר, לא מעוגל */
function qtyText(q) {
  if (!(q > 0)) return '';
  if (Math.abs(q - .125) < .01) return '⅛';
  const n = niceQty(q);
  if (Math.abs(n - q) > .02) return String(+q.toFixed(2));
  const w = Math.floor(n + 1e-9), f = NICE.find(o => Math.abs(n - w - o[0]) < .01);
  return (w || '') + (f ? f[1] : '') || String(n);
}
function unitText(unit, q) { const f = UNIT_FORMS.find(x => x[0] === unit); return !f ? unit || '' : q > 1 ? f[1] : f[2] || f[0]; }
function fmtQty(q, unit, name) { return [qtyText(q), unitText(unit, q), name].filter(Boolean).join(' '); }
const ingText = x => isHead(x) ? String(x.name) : x.q2 ? `${qtyText(x.q)}-${fmtQty(x.q2, x.unit, x.name)}` : fmtQty(x.q, x.unit, x.name);

/** איחוד רשימות מצרכים: אותו שם ואותה יחידה מתחברים. בלי כמות: פעם אחת. כותרות לא נכנסות */
function mergeIngredients(lists) {
  const m = new Map();
  for (const l of lists || []) for (const raw of l || []) {
    const x = parseIng(raw); if (x.head || !x.name) continue; if (x.q2) x.q = x.q2;   // בטווח קונים לפי הגדול
    const key = normIng(x.name); if (!key) continue;
    const unit = x.unit === 'יחידה' ? '' : x.unit;
    const id = key + '|' + (x.q == null ? '' : unit), from = raw && raw.from ? [].concat(raw.from) : [];
    const c = m.get(id), name = ingName(x.name);
    if (!c) { m.set(id, {key, name, qty: x.q, unit: x.q == null ? '' : unit, from: [...from]}); continue; }
    if (x.q != null) { if (x.q > c._max || c._max == null && x.q > c.qty) c.name = name; c._max = Math.max(c._max || c.qty || 0, x.q); c.qty = (c.qty || 0) + x.q; }
    for (const f of from) if (!c.from.includes(f)) c.from.push(f);
  }
  const all = [...m.values()].map(x => { delete x._max; return x; });
  // "מלח" בלי כמות כשיש כבר "1 כפית מלח": לא נכנס פעמיים
  return all.filter(x => x.qty != null || !all.some(y => y !== x && y.key === x.key && y.qty != null));
}

/* ---------- מחלקה בסופר ---------- */
const AISLES = ['ירקות ופירות', 'בשר ודגים', 'מוצרי חלב וביצים', 'מזווה', 'תבלינים', 'קפואים', 'אחר'];
const AISLE_WORDS = {
  'ירקות ופירות': 'בצל,שום,עגבניה,מלפפון,גזר,תפוח,תפוחי אדמה,תפו׳א,בטטה,חציל,קישוא,פלפל,פלפל חריף,ברוקולי,כרובית,כרוב,חסה,תרד,מנגולד,קייל,סלרי,שומר,כרישה,פטריות,דלעת,דלורית,סלק,צנון,צנונית,קולורבי,אבוקדו,לימון,מיץ לימון,ליים,תפוז,קלמנטינה,בננה,תות,אבטיח,מלון,ענבים,מנגו,אננס,רימון,אגס,אפרסק,שזיף,פטרוזיליה,כוסברה,שמיר,נענע,בזיליקום,עירית,רוזמרין,תימין,מרווה,ג׳ינג׳ר,צ׳ילי,בצל ירוק,שעועית ירוקה,אספרגוס,תירס,נבטים,רוקט,ארטישוק,לפת,פירות,ירקות,אוכמניות,פטל,תאנים,דובדבנים,עשבי תיבול',
  'בשר ודגים': 'עוף,חזה עוף,כרעיים,שוקיים,כנפיים,פרגיות,פרגית,הודו,בשר,בקר,כבש,טלה,סטייק,אנטריקוט,אסאדו,נקניק,נקניקיות,קבב,דג,דגים,סלמון,טונה טרייה,אמנון,דניס,לברק,בקלה,מושט,מוסר,פילה,כבד,פסטרמה,סינטה,צלעות,שריר,צלי,שרימפס,קלמרי,המבורגר,בייקון',
  'מוצרי חלב וביצים': 'חלב,גבינה,גבינת,שמנת,יוגורט,חמאה,ביצה,ביצים,חלמון,חלבון,פטה,פרמזן,מוצרלה,ריקוטה,קוטג׳,מסקרפונה,לבנה,צ׳דר,בולגרית,מרגרינה,טופו,חמאת',
  'מזווה': 'קמח,סוכר,אורז,פסטה,ספגטי,פנה,נודלס,אטריות,קוסקוס,בורגול,קינואה,עדשים,חומוס,גרגירי חומוס,שעועית,פתיתים,שמן,שמן זית,חומץ,רוטב,רסק,רסק עגבניות,עגבניות מרוסקות,עגבניות משומרות,עגבניות מיובשות,קטשופ,מיונז,חרדל,טחינה,דבש,סילאן,מייפל,שוקולד,קקאו,אבקת אפייה,סודה לשתייה,סודה,שמרים,קורנפלור,פירורי לחם,לחם,פיתה,פיתות,טורטייה,טורטיות,חלב קוקוס,קרם קוקוס,קוקוס,אגוזים,אגוזי,שקדים,קשיו,פקאן,פיסטוק,צנוברים,שומשום,צימוקים,תמרים,חמאת בוטנים,בוטנים,טונה,סויה,זיתים,צלפים,מלפפון חמוץ,חמוצים,ריבה,מרק עוף,ציר,אבקת מרק,שיבולת שועל,גרנולה,ביסקוויטים,ג׳לטין,תמצית וניל,וניל,יין,בירה,מים,דפי אורז,פולנטה,סולת,פריקה,גריסים,תירס שימורים,מיסו,אצות,קפה,תה',
  'תבלינים': 'מלח,פלפל שחור,פלפל לבן,פלפל אנגלי,פפריקה,כמון,כורכום,קינמון,קארי,קרי,אורגנו,אבקת שום,אבקת בצל,בהרט,ראס אל חנות,הל,ציפורן,אגוז מוסקט,מוסקט,סומק,זעתר,עלי דפנה,צ׳ילי גרוס,שאטה,תבלין,זעפרן,כוסברה טחונה,ג׳ינג׳ר טחון,חוואיג׳,קצח,פתיתי צ׳ילי',
  'קפואים': 'קפוא,קפואה,קפואים,גלידה,בצק עלים,בצק פילו,אפונה,אדממה',
};
const AISLE_IDX = Object.entries(AISLE_WORDS).flatMap(([a, l]) => l.split(',').map(w => ({a, w: stems(w)})));
function aisleOf(name) {
  if (/קפוא/.test(String(name))) return 'קפואים';
  const b = stems(name); let best = null;
  for (const {a, w} of AISLE_IDX) for (let i = 0; i + w.length <= b.length; i++)
    if (w.every((x, j) => b[i + j] === x)) { if (!best || i < best.i || (i === best.i && w.length > best.n)) best = {a, i, n: w.length}; break; }
  return best ? best.a : 'אחר';
}

const shopNorm = s => String(s || '').trim().replace(/\s+/g, ' ').replace(/['"`׳״]/g, '׳').toLowerCase();

/* =====================================================================
   הסל: מחלקות, מוצרים, יחידות וחיפוש סלחני (מ"ניהול שיגרה"). פריט בסל: {id, name, qty, unit, from, done, ...}.
   done = לא בסל עכשיו (נקנה או הוסר), ונשאר ב"מהעבר". cat, pic, fav, hidden: בחירה של המשתמש. count = כמה פעמים נכנס
   ===================================================================== */
const CART = (() => {
// מחלקות לפי סדר ההליכה בסופר: מהכניסה (ירקות) ועד הקירור והקפואים בסוף, כדי שהקר יהיה בעגלה הכי פחות זמן.
const SHOP_CATS = [
  ['veg', '🥬', 'פירות וירקות'], ['bread', '🍞', 'לחם ומאפים'], ['dry', '🫘', 'קטניות, אורז ופסטה'],
  ['cans', '🥫', 'שימורים ורטבים'], ['bake', '🧂', 'שמן, תבלינים ואפייה'], ['morning', '☕', 'קפה, תה ודגני בוקר'],
  ['snack', '🍫', 'חטיפים ומתוקים'], ['drink', '🥤', 'משקאות'], ['dairy', '🥛', 'חלב, גבינות וביצים'],
  ['deli', '🥙', 'מעדנייה וסלטים'], ['meat', '🍗', 'בשר, עוף ודגים'], ['frozen', '🧊', 'קפואים'],
  ['clean', '🧽', 'ניקיון ובית'], ['care', '🧴', 'טיפוח והיגיינה'],
  // מחוץ לסופר: כדי שכמעט כל דבר ימצא מחלקה משלו
  ['pharm', '💊', 'בית מרקחת'], ['baby', '🍼', 'תינוקות'], ['pets', '🐾', 'חיות מחמד'], ['home', '🍳', 'כלי בית ומטבח'],
  ['party', '🎉', 'חד פעמי ומסיבות'], ['games', '🎲', 'משחקים וצעצועים'], ['office', '✏️', 'כלי כתיבה ומשרד'], ['books', '📚', 'ספרים ועיתונים'],
  ['electric', '🔌', 'חשמל וסוללות'], ['tools', '🔧', 'כלי עבודה ותיקונים'], ['garden', '🌱', 'גינה ופרחים'], ['sport', '⚽', 'ספורט ופנאי'],
  ['clothes', '👕', 'ביגוד והנעלה'], ['car', '🚗', 'רכב'], ['gifts', '🎁', 'מתנות'], ['travel', '🧳', 'טיולים ונסיעות'],
  ['other', '🛒', 'שונות'],
].map(([id, emoji, name], i) => ({id, emoji, name, order: i}));
const SHOP_CAT = Object.fromEntries(SHOP_CATS.map(c => [c.id, c]));
const SHOP_BUILTIN = SHOP_CATS.length;
/** מחלקות שהמשתמש הוסיף (הגדרות: shopCats = [{id: 'u-…', name, emoji, pic}]). נכנסות לפני "שונות". pic = תמונה קטנה (data:image) או ריק. */
const SHOP_CAT_DEL = new Set();   // מחלקות שנמחקו: לא חוזרות דרך מוצרים של חברים
function shopSetCats(list){
  SHOP_CAT_DEL.clear(); for(const c of list || []) if(c && c.deleted) SHOP_CAT_DEL.add(c.id);
  for(let i = SHOP_CATS.length - 1; i >= 0; i--) if(SHOP_CATS[i].custom){ delete SHOP_CAT[SHOP_CATS[i].id]; SHOP_CATS.splice(i, 1); }
  for(const c of list || []) shopAddCat(c);
  return SHOP_CATS;
}
function shopAddCat(c){
  if(!c || !/^u-[\w-]{2,24}$/.test(c.id || '') || !String(c.name || '').trim() || c.deleted || SHOP_CAT_DEL.has(c.id)) return null;
  const o = {id: c.id, name: String(c.name).trim().slice(0, 30), emoji: String(c.emoji || '').slice(0, 16) || '🏷️',
    pic: /^data:image\//.test(c.pic || '') ? c.pic : '', custom: true};
  if(SHOP_CAT[o.id]){ Object.assign(SHOP_CAT[o.id], o); return SHOP_CAT[o.id]; }
  SHOP_CATS.splice(SHOP_CATS.findIndex(x => x.id === 'other'), 0, o); SHOP_CAT[o.id] = o;
  SHOP_CATS.forEach((x, i) => { x.order = i; });
  return o;
}
/** מחלקה חדשה: מזהה, שם (בלי כפילות עם מחלקה קיימת), אמוג'י או תמונה. מחזיר את הרשומה לשמירה בהגדרות, או null. */
function shopNewCat(name, emoji, pic, id){
  name = String(name || '').trim().replace(/\s+/g, ' ').slice(0, 30);
  if(!name || SHOP_CATS.some(c => c.name === name && c.id !== id)) return null;
  return {id: id || uid('u-').slice(0, 20), name, emoji: String(emoji || '').slice(0, 16) || '🏷️', pic: /^data:image\//.test(pic || '') ? pic : ''};
}
// המוצרים הנפוצים בסופר בישראל, בכל מחלקה מהנפוץ לפחות נפוץ. "שם|אמוג'י". שם בלי אמוג'י מקבל את של המחלקה.
const SHOP_POPULAR = {
  veg: 'עגבניות|🍅 מלפפונים|🥒 בצל|🧅 תפוחי אדמה|🥔 גזר|🥕 לימון|🍋 בננות|🍌 תפוחים|🍎 פלפל אדום|🫑 אבוקדו|🥑 שום|🧄 חסה|🥬 ' +
       'בטטה|🍠 עגבניות שרי|🍅 פטרוזיליה|🌿 כוסברה|🌿 שמיר|🌿 נענע|🌿 קישואים|🥒 חצילים|🍆 כרוב|🥬 ברוקולי|🥦 כרובית|🥦 תפוזים|🍊 ' +
       'קלמנטינות|🍊 אגסים|🍐 ענבים|🍇 אבטיח|🍉 מלון|🍈 תותים|🍓 פטריות|🍄 בצל ירוק|🧅 תירס|🌽 ג׳ינג׳ר|🫚 פלפל חריף|🌶️ סלק| אפרסקים|🍑 מנגו|🥭 קיווי|🥝 אננס|🍍 רימונים|🍎 שזיפים|🍑 דובדבנים|🍒 קוקוס|🥥 ארטישוק| פומלה|🍊 אפרסמון|🍊 תרד|🥬 ארוגולה|🥬 סלרי|🥬',
  bread: 'לחם|🍞 פיתות|🫓 לחמניות|🥖 חלה|🍞 באגט|🥖 טורטיות|🫓 לחם מלא|🍞 קרואסון|🥐 עוגה|🍰 לחמניות המבורגר|🍔 פירורי לחם|🍞',
  dry: 'אורז|🍚 פסטה|🍝 ספגטי|🍝 עדשים|🫘 חומוס יבש|🫘 שעועית|🫘 קוסקוס|🍚 בורגול|🌾 קינואה|🌾 פתיתים|🍚 שיבולת שועל|🌾 אטריות|🍜 נודלס|🍜',
  cans: 'רסק עגבניות|🥫 טונה|🐟 תירס בקופסה|🌽 חומוס בקופסה|🥫 זיתים|🫒 מלפפונים חמוצים|🥒 רוטב עגבניות|🥫 קטשופ|🍅 מיונז|🥫 חרדל|🥫 ' +
        'טחינה|🥫 רוטב סויה|🥫 שעועית בקופסה|🥫 אפונה וגזר|🥫 שימורי פטריות|🍄 ריבה|🍓 דבש|🍯 ממרח שוקולד|🍫 חמאת בוטנים|🥜',
  bake: 'שמן|🫒 שמן זית|🫒 מלח|🧂 סוכר|🧂 קמח|🌾 פלפל שחור|🧂 פפריקה|🌶️ כורכום|🧂 כמון|🧂 אבקת אפייה|🧂 סודה לשתייה|🧂 שמרים|🧂 ' +
        'וניל|🧂 קקאו|🍫 שוקולד מריר|🍫 אבקת מרק|🍲 חומץ|🧂 תבלין|🧂 אגוזים|🌰 שקדים|🌰 צימוקים|🍇 תמרים|🌴',
  morning: 'קפה|☕ קפה נמס|☕ קפה טורקי|☕ קפסולות|☕ תה|🍵 דגני בוקר|🥣 קורנפלקס|🥣 גרנולה|🥣 סילאן|🍯',
  snack: 'ביסלי|🍿 במבה|🥜 צ׳יפס|🥔 בייגלה|🥨 שוקולד|🍫 עוגיות|🍪 וופלים|🧇 קרקרים|🍘 פריכיות|🍘 גרעינים|🌻 פופקורן|🍿 ' +
         'חטיף אנרגיה|🍫 מסטיק|🍬 סוכריות|🍬 גלידה|🍦',
  drink: 'מים|💧 סודה|💧 קולה|🥤 מיץ תפוזים|🧃 מיץ|🧃 תרכיז|🧃 בירה|🍺 יין|🍷 שוקו|🥛 משקה סויה|🥛 משקה שקדים|🥛 מים מינרליים|💧',
  dairy: 'חלב|🥛 ביצים|🥚 קוטג׳|🧀 גבינה לבנה|🧀 גבינה צהובה|🧀 יוגורט|🥛 שמנת מתוקה|🥛 שמנת חמוצה|🥛 חמאה|🧈 לבנה|🥛 ' +
         'גבינה בולגרית|🧀 מוצרלה|🧀 פרמזן|🧀 גבינת שמנת|🧀 מעדן|🍮 פודינג|🍮 מילקי|🍮 אשל|🥛 גיל|🥛 ריקוטה|🧀 חלב שקדים|🥛 מרגרינה|🧈',
  deli: 'חומוס|🥙 טחינה מוכנה|🥙 סלט חצילים|🍆 מטבוחה|🍅 נקניק|🥓 פסטרמה|🥓 נקניקיות|🌭 טופו|🧈 שניצל תירס|🌽',
  meat: 'חזה עוף|🍗 שניצל|🍗 עוף שלם|🍗 כרעיים|🍗 פרגיות|🍗 שוקיים|🍗 בשר טחון|🥩 סטייק|🥩 צלי|🥩 המבורגר|🍔 ' +
        'כבד|🥩 הודו|🍗 סלמון|🐟 אמנון|🐟 דג|🐟 קבב|🥩',
  frozen: 'ירקות קפואים|🧊 אפונה קפואה|🫛 שעועית קפואה|🫘 צ׳יפס קפוא|🍟 בורקס|🥐 פיצה קפואה|🍕 שניצל קפוא|🍗 בצק עלים|🥐 ' +
          'פירות קפואים|🍓 קרח|🧊 מלאווח|🫓 ג׳חנון|🫓',
  clean: 'נייר טואלט|🧻 מגבות נייר|🧻 סבון כלים|🧽 טבליות למדיח|🧽 ספוגים|🧽 אבקת כביסה|🧺 ג׳ל כביסה|🧺 מרכך כביסה|🧺 ' +
         'אקונומיקה|🧴 מנקה רצפות|🧴 שקיות אשפה|🗑️ נייר אפייה|📜 נייר כסף|📜 ניילון נצמד|📜 מטליות|🧽 מגבונים|🧻 ' +
         'כוסות חד פעמיות|🥤 צלחות חד פעמיות|🍽️ סוללות|🔋 נורה|💡 שקיות סנדוויץ׳|🛍️ מצתים|🔥',
  care: 'משחת שיניים|🪥 מברשת שיניים|🪥 שמפו|🧴 מרכך|🧴 סבון|🧼 סבון ידיים|🧼 ג׳ל רחצה|🧴 דאודורנט|🧴 סכיני גילוח|🪒 ' +
        'קצף גילוח|🪒 קרם הגנה|🧴 קרם לחות|🧴 מקלוני אוזניים|🦻 חוט דנטלי|🦷 ממחטות|🤧 טמפונים|🩸 תחבושות|🩸 פלסטרים|🩹 אקמול|💊 ויטמינים|💊',
};
// שאר המוצרים בסופר (כ-700), אחרי הנפוצים. מוצעים כשמקלידים, ולא ברשימת ההצעות הראשונה.
const SHOP_MORE = {
 "veg": "לפת| דלעת|🎃 דלורית|🎃 צנון| צנונית| קולורבי| שומר| כרישה| אספרגוס| נבטים|🌱 נבטי חמנייה|🌱 עלי בייבי|🥬 חסה אייסברג|🥬 חסה רומית|🥬 כרוב סגול|🥬 כרוב ניצנים|🥬 פלפל צהוב|🫑 פלפל ירוק|🫑 פלפל כתום|🫑 צ׳ילי|🌶️ תפוחי אדמה אדומים|🥔 בצל סגול|🧅 בצל לבן|🧅 שאלוט|🧅 שום טרי|🧄 כורכום טרי| בזיליקום|🌿 רוזמרין|🌿 טימין|🌿 מרווה|🌿 אורגנו טרי|🌿 עירית|🌿 מנגולד|🥬 ענבים ירוקים|🍇 ענבים אדומים|🍇 תפוח ירוק|🍏 תפוחי פינק ליידי|🍎 תפוחי גרני סמית|🍏 נקטרינות|🍑 משמש|🍑 שסק| תאנים| ליצ׳י| פסיפלורה| גויאבה| פפאיה| אוכמניות|🫐 פטל| ליים|🍋 אשכולית|🍊 פומלית|🍊 מנדרינות|🍊 פטריות שמפיניון|🍄 פטריות פורטובלו|🍄 פטריות שיטאקי|🍄 פטריות יער|🍄 עגבניות תמר|🍅 שעועית ירוקה|🫛 אפונה טרייה|🫛 לוביה| במיה| ארוגולה|🥬 כוסברה טרייה|🌿 נענע טרייה|🌿 קייל|🥬 סלרי ענפים|🥬 פלפל חריף ירוק|🌶️ בטטה לבנה|🍠 תפוחי אדמה לאפייה|🥔 מלפפון בייבי|🥒 עגבניות לבישול|🍅 חציל בלאדי|🍆 אבוקדו האס|🥑 קלמנטינות אור|🍊 פרי הדר|🍊 תות שדה|🍓 מלון כתום|🍈 אבטיח ללא גרעינים|🍉 תפוח עץ|🍎 בננות מיובשות|🍌 שום קלוף|🧄 בצל קלוף|🧅 ירקות חתוכים|🥗 סלט ירקות ארוז|🥗",
 "bread": "לחם אחיד|🍞 לחם שיפון|🍞 לחם כוסמין|🍞 לחם דגנים|🍞 לחם לבן|🍞 לחם פרוס|🍞 לחם ללא גלוטן|🍞 לחם מחמצת|🍞 לחמניות מתוקות|🥖 לחמניות נקניקיה|🌭 פיתות מלאות|🫓 לאפה|🫓 חלה מתוקה|🍞 בייגל|🥯 בייגלה ירושלמי|🥯 מצות|🫓 בורקס גבינה|🥐 בורקס תפוחי אדמה|🥐 רוגלך|🥐 מאפינס|🧁 עוגת שמרים|🍰 עוגת שוקולד|🍰 עוגת גבינה|🍰 עוגת דבש|🍰 עוגת תפוזים|🍰 קרואסון שוקולד|🥐 קרואסון שקדים|🥐 דונאטס|🍩 סופגניות|🍩 פוקאצ׳ה|🍞 ג׳בטה|🥖 פרנה|🫓 קרוטונים|🍞 לחם קלוי|🍞 פיתה ללא גלוטן|🫓 עוגיות מאפייה|🍪 שטרודל|🥐 קרמבו|🍫",
 "dry": "אורז בסמטי|🍚 אורז יסמין|🍚 אורז פרסי|🍚 אורז מלא|🍚 אורז לסושי|🍙 אורז עגול|🍚 פסטה פנה|🍝 פסטה פוזילי|🍝 לזניה|🍝 פטוצ׳יני|🍝 טורטליני|🍝 ניוקי|🍝 פסטה מלאה|🍝 פסטה ללא גלוטן|🍝 קוסקוס מלא|🍚 עדשים כתומות|🫘 עדשים ירוקות|🫘 עדשים שחורות|🫘 שעועית לבנה|🫘 שעועית אדומה|🫘 שעועית שחורה|🫘 אפונה יבשה|🫘 פול|🫘 גריסי פנינה|🌾 כוסמת|🌾 דוחן|🌾 סולת|🌾 אטריות אורז|🍜 אטריות ביצים|🍜 ראמן|🍜 פתיתים אפויים|🍚 פירה מוכן|🥔 פסטה קונכיות|🍝 ספגטי מלא|🍝 אורז פרא|🍚 פריקה|🌾 בורגול דק|🌾 בורגול גס|🌾 קמח חומוס|🌾",
 "cans": "חלב מרוכז| אפונה בקופסה|🥫 ארטישוק בקופסה|🥫 לבבות דקל|🥫 עגבניות מרוסקות|🥫 עגבניות קלופות|🥫 פסטו|🌿 רוטב פסטה|🥫 רוטב צ׳ילי מתוק|🌶️ רוטב ברביקיו|🥫 סחוג|🌶️ הריסה|🌶️ עמבה|🥭 רוטב טריאקי|🥫 רוטב אלף האיים|🥫 רוטב לסלט|🥫 זיתים ירוקים|🫒 זיתים שחורים|🫒 זיתי קלמטה|🫒 כרוב כבוש|🥫 לימון כבוש|🍋 פלפלים קלויים|🫑 חלפיניו|🌶️ צלפים|🥫 טונה בשמן|🐟 טונה במים|🐟 סרדינים|🐟 אנשובי|🐟 ריבת תות|🍓 ריבת משמש|🍑 ריבת חלב|🥛 חלב קוקוס|🥥 קרם קוקוס|🥥 אננס בקופסה|🍍 אפרסקים בקופסה|🍑 תירס גמדי|🌽 שעועית אפויה|🥫 ממרח זיתים|🫒 חרדל דיז׳ון|🥫 מיונז לייט|🥫 טחינה גולמית|🥫 מרק בקופסה|🥫 גרגרי חומוס בקופסה|🥫 שעועית לבנה ברוטב|🥫 קטשופ חריף|🍅 רוטב שום|🧄 רוטב חמוץ מתוק|🥫 רוטב צ׳ילי|🌶️ ממרח לוטוס|🍪 ממרח פיסטוק|🥜 חמאת שקדים|🥜 דבש טבעי|🍯 סירופ מייפל|🍁 סירופ תמרים|🌴",
 "bake": "פלפל לבן| ראס אל חנות| קוביות מרק| כמון טחון| שמן קנולה|🫒 שמן חמניות|🌻 שמן קוקוס|🥥 שמן סויה|🫒 תרסיס שמן|🫒 חומץ בלסמי|🧂 חומץ תפוחים|🍎 מיץ לימון|🍋 מלח גס|🧂 מלח לימון|🧂 מלח ים|🧂 סוכר חום|🧂 אבקת סוכר|🧂 סוכר וניל|🧂 סטיביה|🧂 סוכרזית|🧂 קמח לבן|🌾 קמח מלא|🌾 קמח תופח|🌾 קמח כוסמין|🌾 קמח תירס|🌽 קורנפלור|🌾 שמרים יבשים|🧂 ג׳לטין|🧂 שוקולד צ׳יפס|🍫 סוכריות לקישוט|🍬 תמצית וניל|🧂 פפריקה מתוקה|🌶️ פפריקה חריפה|🌶️ פלפל אנגלי|🧂 קינמון|🧂 הל|🧂 ציפורן|🧂 זעתר|🌿 סומק|🧂 בהרט|🧂 חוואיג׳|🧂 ג׳ינג׳ר טחון|🧂 אגוז מוסקט|🧂 אורגנו|🌿 בזיליקום יבש|🌿 פטרוזיליה יבשה|🌿 עלי דפנה|🌿 צ׳ילי גרוס|🌶️ שום גבישי|🧄 בצל מטוגן|🧅 אבקת שום|🧄 אבקת בצל|🧅 תבלין לעוף|🧂 אבקת מרק עוף|🍲 אבקת מרק בצל|🍲 שומשום|🌰 אגוזי מלך|🌰 אגוזי לוז|🌰 קשיו|🥜 פקאן|🌰 פיסטוקים|🥜 בוטנים|🥜 צנוברים|🌰 שקדים טחונים|🌰 קוקוס טחון|🥥 חמוציות| משמש מיובש|🍑 שזיפים מיובשים|🍑 תאנים מיובשות| זרעי צ׳יה|🌱 זרעי פשתן|🌱 גרעיני דלעת|🎃 פרג|🌰 שמן שומשום|🫒 מלח עם יוד|🧂 תערובת לעוגה|🍰 פודינג אינסטנט|🍮 קצפת אבקה|🧂 שוקולד לבן לבישול|🍫 אבקת קקאו|🍫 פירורי פנקו|🍞 קמח שקדים|🌰 סוכר קנים|🧂 דבש תמרים|🌴",
 "morning": "קפה טחון|☕ פולי קפה|☕ קפה פילטר|☕ קפה נטול קפאין|☕ תה ירוק|🍵 תה צמחים|🍵 תה נענע|🍵 תה קמומיל|🍵 תה ארל גריי|🍵 תה שחור|🍵 אבקת שוקו|🍫 כריות|🥣 מוזלי|🥣 ממרח תמרים|🌴 קפסולות נספרסו|☕ מחליב לקפה|🥛 קפה בוץ|☕ קפה הל|☕ דגני בוקר מלאים|🥣 פצפוצי אורז|🥣 פתיתי תירס|🥣 תה לימונית|🍵 תה פירות|🍵 קפה קלוי|☕",
 "snack": "אפרופו|🌽 דוריטוס|🌽 תפוצ׳יפס|🥔 צ׳יטוס|🧀 קליק|🍫 פסק זמן|🍫 טעמי|🍫 כיף כף|🍫 קינדר|🍫 מקופלת|🍫 שוקולד חלב|🍫 שוקולד לבן|🍫 עוגיות שוקולד צ׳יפס|🍪 אוראו|🍪 חטיף חלבון|🍫 חטיף דגנים|🍫 חטיף פירות|🍓 גרעינים לבנים|🌻 גרעינים שחורים|🌻 פיצוחים|🥜 בוטנים אמריקאים|🥜 סוכריות גומי|🍬 מרשמלו|🍬 חלבה|🍬 טופי|🍬 סוכריה על מקל|🍭 במבה נוגט|🥜 חטיף אורז|🍘 כעכים|🥨 פרינגלס|🥔 ביסקוויטים|🍪 פתי בר|🍪 עוגיות גבינה|🍪 בייגלה מלוח|🥨 צ׳יפס בטטה|🍠 שוקולד מריר 70|🍫 פסק זמן לבן|🍫 מנטוס|🍬 שוקולד עם אגוזים|🍫 עוגיות חמאה|🍪 גלידה בגביע|🍦",
 "drink": "שישיית מים|💧 מים בטעמים|💧 קולה זירו|🥤 ספרייט|🥤 פאנטה|🥤 שוופס|🥤 פריגת|🧃 ספרינג|🧃 תפוזינה|🧃 מיץ תפוחים|🧃 מיץ ענבים|🧃 מיץ אשכוליות|🧃 לימונדה|🍋 תה קר|🧋 משקה אנרגיה|🥤 רד בול|🥤 בירה ללא אלכוהול|🍺 יין אדום|🍷 יין לבן|🍷 יין רוזה|🍷 יין קידוש|🍷 וודקה|🍸 ערק|🥃 וויסקי|🥃 ליקר|🍸 סיידר|🍎 שוקו בשקית|🥛 קפה קר|☕ משקה שיבולת שועל|🥛 מי קוקוס|🥥 טוניק|🥤 מיץ גזר|🥕 מיץ רימונים|🧃 מיץ מנגו|🧃 נביעות|💧 מים מוגזים|💧 קוקה קולה|🥤 פפסי|🥤 ספרייט זירו|🥤 ג׳ין|🍸 רום|🥃 שמפניה|🍾 בירה שחורה|🍺",
 "dairy": "חלב 3%|🥛 חלב 1%|🥛 חלב דל לקטוז|🥛 ביצים חופש|🥚 ביצים גדולות|🥚 גבינה צפתית|🧀 גבינת פטה|🧀 גבינת עזים|🧀 גבינה צהובה פרוסה|🧀 עמק|🧀 גאודה|🧀 אדם|🧀 צ׳דר|🧀 חלומי|🧀 ברי|🧀 קממבר|🧀 גבינה כחולה|🧀 מסקרפונה|🧀 גבינה מגורדת|🧀 יוגורט יווני|🥛 יוגורט פירות|🥛 יוגורט חלבון|🥛 יוגורט שתייה|🥛 אקטיביה|🥛 דנונה|🥛 יופלה|🥛 מעדן חלבון|🍮 דני|🍮 לבן|🥛 קפיר|🥛 שמנת לבישול|🥛 שמנת להקצפה|🥛 קצפת|🥛 חמאה מלוחה|🧈 גבינה לבנה 5%|🧀 קוטג׳ 5%|🧀 גבינת ריקוטה|🧀 גבינה מלוחה|🧀 גבינת שמנת לייט|🧀 מוצרלה טרייה|🧀 חלב עמיד|🥛 חלב בשקית|🥛 פודינג חלב|🍮 מעדן שוקולד|🍮 טופו משי|🧈 יוגורט טבעי|🥛 שמנת חמוצה 15%|🥛",
 "deli": "סלט טורקי|🥗 סלט כרוב|🥗 סלט ביצים|🥚 סלט טונה|🐟 באבא גנוש|🍆 גוואקמולי|🥑 צזיקי|🥒 סלמי|🥓 פסטרמה הודו|🥓 קבנוס|🌭 קובה|🥟 ממולאים|🫑 מרק מוכן|🍲 כבד קצוץ|🥩 הרינג|🐟 סלמון מעושן|🐟 זיתים מתובלים|🫒 סייטן|🥩 חומוס מסבחה|🥙 פלאפל|🧆 שניצל מוכן|🍗 עוף צלוי|🍗 אורז מוכן|🍚 סלט קינואה|🥗 סלט חסה|🥗 חזה הודו פרוס|🥓 נקניק סלמי|🥓 פסטרמה בקר|🥓 ממרח חצילים|🍆 סלט גזר|🥕",
 "meat": "כנפיים|🍗 ירכיים|🍗 כבד עוף|🍗 לבבות עוף|🍗 קורקבנים|🍗 טחון עוף|🍗 טחון הודו|🍗 אנטריקוט|🥩 סינטה|🥩 פילה בקר|🥩 צלעות|🥩 אסאדו|🥩 אונטריב|🥩 צלי כתף|🥩 שפונדרה|🥩 בשר לגולאש|🥩 כבש|🐑 טלה|🐑 צלעות טלה|🐑 דניס|🐟 לברק|🐟 מוסר ים|🐟 בורי|🐟 טונה טרייה|🐟 פילה בקלה|🐟 קרפיון|🐟 שרימפס|🦐 פילה דג|🐟 נסיכת הנילוס|🐟 שניצל עוף|🍗 חזה עוף פרוס|🍗 כרעיים עוף|🍗 פרגית שלמה|🍗 בשר בקר|🥩 בשר טחון בקר|🥩 המבורגר טרי|🍔 קבב עוף|🍗 נקניקיות עוף|🌭 שוק טלה|🐑 פילה סלמון|🐟 טחון דגים|🐟 מרגז|🌭",
 "frozen": "ברוקולי קפוא|🥦 כרובית קפואה|🥦 תירס קפוא|🌽 ירקות מוקפצים|🥡 תרד קפוא|🥬 במיה קפואה| תותים קפואים|🍓 מנגו קפוא|🥭 פירות יער קפואים|🫐 בצק פילו|🥐 בצק שמרים|🥐 קובה קפואה|🥟 נאגטס|🍗 פלאפל קפוא|🧆 המבורגר קפוא|🍔 קבב קפוא|🥩 דגים קפואים|🐟 אצבעות דגים|🐟 ארטיק|🍦 קרטיב|🍧 יוגורט קפוא|🍦 אדממה|🫛 טבעות בצל|🧅 סיגרים|🥐 לביבות קפואות|🥔 פיצה משפחתית|🍕 בורקס פיצה|🥐 ירקות לשניצל|🥦 פטריות קפואות|🍄 אפונה וגזר קפואים|🫛 שעועית ירוקה קפואה|🫛 גלידה וניל|🍦 גלידה שוקולד|🍦 עוף קפוא|🍗 פילה אמנון קפוא|🐟 פירה קפוא|🥔 כופתאות גיוזה|🥟 מוקפץ קפוא|🥡",
 "clean": "מפיות|🧻 מבריק למדיח|🧽 מלח למדיח|🧂 ג׳ל למדיח|🧽 סקוץ׳|🧽 קפסולות כביסה|🧺 מסיר כתמים|🧺 מלבין|🧺 מנקה חלונות|🪟 מנקה אמבטיה|🛁 מסיר אבנית|🧴 תרסיס חיטוי|🧴 ג׳ל אסלה|🚽 מבשם אוויר|🌸 מבשם לאסלה|🚽 שקיות הקפאה|🛍️ שקיות זיפלוק|🛍️ תבניות אלומיניום|🍽️ סכו״ם חד פעמי|🍴 קשים|🥤 קשיות|🥤 גפרורים|🔥 נרות|🕯️ נרות שבת|🕯️ מטאטא|🧹 יעה|🧹 מגב|🧹 דלי|🪣 סמרטוט רצפה|🧽 כפפות ניקוי|🧤 כפפות חד פעמיות|🧤 אטבי כביסה|🧺 נייר טואלט לח|🧻 דוחה יתושים|🦟 תרסיס נגד חרקים|🦟 מנקה כללי|🧴 מנקה מטבח|🧴 מסיר שומנים|🧴 מנקה תנורים|🧴 פותח סתימות|🧴 שקיות אשפה גדולות|🗑️ מפות חד פעמיות|🍽️ קערות חד פעמיות|🥣 סוללות AA|🔋 סוללות AAA|🔋 מטליות מיקרופייבר|🧽 נייר סופג|🧻 שקיות קניות|🛍️ מרכך כביסה מרוכז|🧺 אבקה למדיח|🧽 נוזל כביסה|🧺 אקונומיקה ג׳ל|🧴 מנקה רצפות בניחוח|🧴",
 "care": "מי פה|🦷 מסכה לשיער|🧴 ג׳ל לשיער|🧴 ספריי לשיער|🧴 צבע לשיער|🎨 ספוג רחצה|🧽 בושם|🌸 אפטרשייב|🧴 קרם ידיים|🧴 קרם גוף|🧴 קרם פנים|🧴 שפתון לחות|💄 מסיר איפור|🧴 פדים|⚪ צמר גפן|⚪ מגבונים לחים|🧻 חיתולים|🍼 מגבונים לתינוק|🍼 תחליף חלב|🍼 קרם החתלה|🍼 שמפו לתינוק|🍼 נורופן|💊 אדוויל|💊 אופטלגין|💊 טיפות עיניים|💧 תרסיס לאף|💊 סירופ לשיעול|💊 ויטמין D|💊 ויטמין C|💊 אומגה 3|💊 מגנזיום|💊 ברזל|💊 קונדומים| מדחום|🌡️ אלכוהול לחיטוי|🧴 ג׳ל אלכוהול|🧴 לק|💅 מסיר לק|💅 גומיות לשיער|🎀 מסרק|🪮 מברשת שיער|🪮 תחבושות לילה|🩸 פדים יומיים|🩸 סבון פנים|🧼 קרם לחות לפנים|🧴 דאודורנט ספריי|🧴 דאודורנט רול|🧴 משחת שיניים לבנה|🪥 מברשות שיניים חשמליות|🪥 קיסמים|🦷 חוט דנטלי מקלות|🦷 שמפו נגד קשקשים|🧴 קרם הגנה לילדים|🧴 אפטר סאן|🧴 גזה|🩹 תחבושת אלסטית|🩹 משחה לפצעים|🩹 כדורים לכאב גרון|💊 אנטיהיסטמין|💊",
 "other": "אוכל לכלב|🐕 אוכל לחתול|🐈 חול לחתול|🐈 חטיפים לכלב|🐕 שקיות לקקי|🐕 פרחים|💐 מתנה|🎁 כרטיס ברכה|💌 עיתון|📰 בלונים|🎈"
};

// מוצרים שעברו למחלקה חדשה
const SHOP_RECAT = {
  pharm: 'אקמול ויטמינים פלסטרים תחבושות',
  baby: 'חיתולים מגבונים_לתינוק',
  pets: 'אוכל_לכלב אוכל_לחתול חול_לחתול חטיפים_לכלב שקיות_לקקי',
  party: 'כוסות_חד_פעמיות צלחות_חד_פעמיות בלונים',
  electric: 'סוללות נורה',
  garden: 'פרחים', gifts: 'מתנה כרטיס_ברכה', books: 'עיתון',
};
// מוצרים במחלקות החדשות. מוצעים כשמקלידים
const SHOP_EXTRA = {
  pharm: 'נורופן|💊 אדוויל|💊 אופטלגין|💊 סירופ לשיעול|🧴 טיפות אף|💧 תרסיס לאף|💧 כדורים לכאב ראש|💊 אנטיהיסטמין|💊 משחה|🧴 מדחום|🌡️ ' +
         'מסכות פנים|😷 ג׳ל אלכוהול|🧴 בדיקת קורונה|🧪 בדיקת היריון|🧪 טיפות עיניים|💧 עדשות מגע|👁️ נוזל לעדשות|💧 ויטמין D|💊 ויטמין C|💊 ' +
         'ברזל|💊 אומגה 3|💊 מגנזיום|💊 פרוביוטיקה|💊 תחבושת אלסטית|🩹 פד חם|🔥 קרם לכוויות|🧴 מלטונין|💊 תרופה|💊',
  baby: 'מטרנה|🍼 תמ״ל|🍼 בקבוק לתינוק|🍼 מוצץ|🍼 משחת החתלה|🧴 שמפו לתינוק|🧴 דייסה|🥣 מחית פירות|🍎 חיתולי בד|🍼 ' +
        'חיתולי לילה|🍼 חיתולי ים|🩱 מגבונים לחים לתינוק|🧻 פד הנקה|🍼 ביסקוויט לתינוק|🍪 כוס לימוד|🥤',
  pets: 'אוכל רטוב לחתול|🐈 אוכל רטוב לכלב|🐕 חטיפים לחתול|🐈 צעצוע לכלב|🐕 רצועה|🐕 קולר|🐕 שמפו לכלב|🐕 ' +
        'אוכל לדגים|🐠 אוכל לציפורים|🐦 נסורת|🐹 טיפות נגד פרעושים|🐕 קערה לכלב|🐕 מיטה לכלב|🐕',
  home: 'סיר|🍲 מחבת|🍳 סכין|🔪 קרש חיתוך|🔪 כוסות|🥛 צלחות|🍽️ סכו״ם|🍴 קערות|🥣 קופסאות אחסון|🥡 מגבת רחצה|🧺 ' +
        'מגבות מטבח|🧺 בקבוק מים|💧 תרמוס|☕ קומקום|☕ טוסטר|🍞 פומפייה|🧀 מסננת|🍝 קולב|👕 סל כביסה|🧺 ' +
        'מצעים|🛏️ כרית שינה|🛏️ שמיכה|🛏️ וילון|🪟 שטיח|🏠 נרות ריחניים|🕯️ פח אשפה|🗑️ מגש|🍽️ תבנית אפייה|🥧',
  party: 'מפות חד פעמיות|🎉 סכו״ם חד פעמי|🍴 מגשי אלומיניום|🍽️ קשיות|🥤 קישוטים|🎊 נרות יום הולדת|🎂 ' +
         'כובעי מסיבה|🥳 שלטים ליום הולדת|🎉 קונפטי|🎊 שקיות הפתעה|🎁 מפיות צבעוניות|🎉 קרח למסיבה|🧊 פחמים|🔥 נייר עטיפה|🎁',
  games: 'משחק קופסה|🎲 פאזל|🧩 קלפים|🃏 לגו|🧱 בובה|🪆 מכונית צעצוע|🚗 כדור|⚽ משחק קלפים|🃏 שחמט|♟️ דמקה|♟️ ' +
         'טאקי|🃏 מונופול|🎲 רמי|🎲 קוביות|🎲 צעצוע|🧸 בובת פרווה|🧸 משחק מחשב|🎮 משחק לפלייסטיישן|🎮 ' +
         'בועות סבון|🫧 פליימוביל|🧸 פלסטלינה|🎨 צבעי ידיים|🎨 חול קינטי|🏖️ דאובל|🏓 יו-יו|🪀 עפיפון|🪁 קלפי אספנות|🃏 ' +
         'רובוט צעצוע|🤖 רכבת צעצוע|🚂 קוביות בנייה|🧱 משחק חשיבה|🧠 משחק לתינוק|🧸 מטבח צעצוע|🍳',
  office: 'עטים|🖊️ עפרונות|✏️ מחברות|📓 מחק|✏️ מחדד|✏️ דבק|🧴 דבק סלוטייפ|📎 מספריים|✂️ סיכות|📎 מהדק|📎 ' +
          'טושים|🖍️ צבעים|🖍️ צבעי פנדה|🖍️ דפי A4|📄 מעטפות|✉️ בולים|📮 קלסר|📁 ניילוניות|📁 פתקים דביקים|🗒️ ' +
          'יומן|📒 סרגל|📏 מחשבון|🧮 קלמר|✏️ ילקוט|🎒 דיו למדפסת|🖨️ מרקר|🖍️ כריכות לספרים|📚',
  books: 'ספר|📖 ספר ילדים|📖 מגזין|📰 חוברת תשבצים|🧩 חוברת צביעה|🎨 ספר בישול|📖 ספר לימוד|📚 עיתון סוף שבוע|📰',
  electric: 'סוללות AA|🔋 סוללות AAA|🔋 סוללת כפתור|🔋 נורת לד|💡 מטען|🔌 כבל טעינה|🔌 מטען לטלפון|🔌 מפצל|🔌 כבל מאריך|🔌 ' +
            'אוזניות|🎧 פנס|🔦 שלט|📺 מתאם|🔌 כרטיס זיכרון|💾 דיסק און קי|💾 סוללה נטענת|🔋 מאוורר|🌀 מפזר חום|🔥',
  tools: 'פטיש|🔨 מברג|🪛 ברגים|🔩 מסמרים|🔩 דבק פלא|🧴 סרט בידוד|📎 מטר|📏 מקדחה|🔧 פלאיירס|🔧 סולם|🪜 ' +
         'צבע לקיר|🎨 מברשת צבע|🖌️ סיליקון|🧴 WD-40|🧴 כפפות עבודה|🧤 מנעול|🔒 ווים|🪝',
  garden: 'עציץ|🪴 אדמה לעציצים|🪴 דשן|🌱 זרעים|🌱 שתילים|🌱 צינור השקיה|💧 מזמרה|✂️ כפפות גינה|🧤 ' +
          'עציץ תבלינים|🌿 זר פרחים|💐 ורדים|🌹 קוטל חרקים|🪲 דוחה יתושים|🦟 נייר זבובים|🪰',
  sport: 'כדורגל|⚽ כדורסל|🏀 מחבט טניס|🎾 כדורי טניס|🎾 מזרן יוגה|🧘 משקולות|🏋️ בקבוק ספורט|💧 ' +
         'חבל קפיצה|🪢 אופניים|🚲 קסדה|⛑️ משקפת|🔭 אוהל|⛺ כיסא מתקפל|🪑 צידנית|🧊 משקפי שחייה|🥽 גלגיליות|🛼',
  clothes: 'גרביים|🧦 תחתונים|🩲 חולצה|👕 מכנסיים|👖 נעליים|👟 נעלי בית|🩴 כפכפים|🩴 פיג׳מה|🛌 ' +
           'בגד ים|🩱 כובע|🧢 צעיף|🧣 כפפות|🧤 מעיל|🧥 שרוכים|👟 משחת נעליים|👞 גרביונים|🧦 בגדי תינוק|👶',
  car: 'דלק|⛽ שמן מנוע|🛢️ נוזל לשמשה|💧 מבשם לרכב|🌸 מטען לרכב|🔌 שטיחונים לרכב|🚗 ' +
       'מגבונים לרכב|🧻 כיסוי שמשה|☀️ מגבים לרכב|🌧️ כיסא בטיחות|👶 שואב לרכב|🧹 נוזל קירור|💧',
  gifts: 'שי|🎁 עציץ מתנה|🪴 בקבוק יין למתנה|🍷 שוקולד מתנה|🍫 תו קנייה|🎟️ זר למתנה|💐 בלון הליום|🎈',
  travel: 'מזוודה|🧳 תיק גב|🎒 כרית צוואר|✈️ מתאם חשמל לחו״ל|🔌 שקיות לנוזלים|🧴 קרם הגנה לילדים|🧴 ' +
          'בקבוקונים לטיסה|🧴 מנעול למזוודה|🔒 מפה|🗺️ כרטיסים|🎟️',
  other: 'מתנה לגננת|🎁 צילום מסמכים|📄 מפתח|🔑 תיקון|🔧',
};
const SHOP_CATALOG = [];
// מוצרים שהאמוג'י של המחלקה באמת מראה אותם (שאר מוצרים בלי אמוג'י משלהם לא יקבלו את של המחלקה)
const EMOJI_OK = new Set(['חסה', 'כרוב', 'עלי בייבי', 'כרוב סגול', 'מנגולד', 'תרד', 'קייל', 'לחם', 'חלה', 'לחם מלא', 'לחם שיפון', 'לחם כוסמין', 'לחם דגנים',
  'לחם לבן', 'לחם פרוס', 'לחם מחמצת', 'לחם ללא גלוטן', 'לחם קלוי', 'שעועית', 'עדשים', 'עדשים כתומות', 'עדשים ירוקות', 'עדשים שחורות', 'שעועית לבנה', 'שעועית אדומה',
  'שעועית שחורה', 'אפונה יבשה', 'פול', 'רסק עגבניות', 'מלח', 'סוכר', 'קפה', 'חלב', 'קרח', 'שוקולד', 'משקה סויה', 'שימורי פטריות']);
for(const [list, base] of [[SHOP_POPULAR, 0], [SHOP_MORE, 1000], [SHOP_EXTRA, 2000]])
  for(const [cat, s] of Object.entries(list))
    [...s.matchAll(/\s*([^|]+?)\|(\S*)/g)].forEach(([, name, emoji], i) => {
      name = name.trim();
      if(!SHOP_CATALOG.some(x => x.name === name)) SHOP_CATALOG.push({name, cat, emoji: emoji || SHOP_CAT[cat].emoji, rank: base + i});
    });
for(const [cat, s] of Object.entries(SHOP_RECAT))
  for(const n of s.split(' ')){ const x = SHOP_CATALOG.find(y => y.name === n.replace(/_/g, ' ')); if(x) x.cat = cat; }
// שמות נרדפים: מוצר אחד בכמה שמות. החיפוש מוצא אותו בכל אחד מהם, אבל ברשימה הוא מופיע פעם אחת, בשם הראשון.
const SHOP_ALIASES = `קשים=קשיות; סודה=מים מוגזים; משקה שקדים=חלב שקדים; משקה סויה=חלב סויה; קולה=קוקה קולה;
  צ׳יפס=תפוצ׳יפס; פלפל חריף=צ׳ילי; תפוחים=תפוח עץ,תפוחי עץ; קורנפלקס=פתיתי תירס; קקאו=אבקת קקאו;
  מגבות נייר=נייר סופג,נייר מגבת; סבון כלים=נוזל כלים; ג׳ל כביסה=נוזל כביסה; ריקוטה=גבינת ריקוטה; שניצל=שניצל עוף;
  כרעיים=כרעיים עוף; בשר טחון=בשר טחון בקר,טחון בקר; סלמון=פילה סלמון; המבורגר=המבורגר טרי; סלמי=נקניק סלמי;
  פסטרמה=פסטרמה בקר; טחינה=טחינה גולמית; מים=מים מינרליים,נביעות,מים בבקבוק; שמנת חמוצה=שמנת חמוצה 15%;
  גבינה לבנה=גבינה לבנה 5%; יוגורט=יוגורט טבעי; ביצים=ביצים גדולות; שמנת מתוקה=שמנת להקצפה;
  דבש=דבש טבעי; מנקה רצפות=מנקה רצפות בניחוח; תה=תה שחור; שעועית קפואה=שעועית ירוקה קפואה;
  ממחטות=טישו; פלפל אדום=גמבה; כוסברה=כוסבר; נייר טואלט=נייר טואלט רגיל;
  מצתים=מצית; גפרורים=גפרור; נורה=נורות; קיסמים=קיסם;
  עגבניות=עגבניות לבישול; עגבניות שרי=עגבניות תמר; בצל=בצל לבן,בצל קלוף; לחם=לחם לבן,לחם פרוס,לחם אחיד;
  חסה=חסה אייסברג,חסה רומית; תפוחי אדמה=תפוחי אדמה אדומים,תפוחי אדמה לאפייה; שום=שום טרי,שום קלוף;
  ענבים=ענבים ירוקים,ענבים אדומים; פטריות=פטריות שמפיניון; כוסברה=כוסברה טרייה; נענע=נענע טרייה; סלרי=סלרי ענפים;
  פלפל חריף=פלפל חריף ירוק; בטטה=בטטה לבנה; אבוקדו=אבוקדו האס; קלמנטינות=קלמנטינות אור; מלון=מלון כתום;
  אבטיח=אבטיח ללא גרעינים; חלה=חלה מתוקה; עוגיות=עוגיות מאפייה; אורז=אורז עגול;
  פסטה=פסטה פנה,פסטה פוזילי,פסטה קונכיות; פתיתים=פתיתים אפויים; בורגול=בורגול דק,בורגול גס; קמח=קמח לבן;
  טונה=טונה בשמן,טונה במים; חלב=חלב 3%,חלב 1%,חלב עמיד,חלב בשקית,חלב בקרטון; מיונז=מיונז לייט; קטשופ=קטשופ חריף;
  שעועית אפויה=שעועית לבנה ברוטב; מלח=מלח ים,מלח עם יוד; סוכר חום=סוכר קנים; שמרים=שמרים יבשים;
  שוקולד מריר=שוקולד מריר 70; שוקולד לבן=שוקולד לבן לבישול; פסק זמן=פסק זמן לבן; ספרייט=ספרייט זירו; שוקו=שוקו בשקית;
  ביצים=ביצים חופש; גבינה צהובה=גבינה צהובה פרוסה; גבינת שמנת=גבינת שמנת לייט; מוצרלה=מוצרלה טרייה; טופו=טופו משי;
  חמאה=חמאה מלוחה; מעדן=מעדן שוקולד; חזה עוף=חזה עוף פרוס; שקיות אשפה=שקיות אשפה גדולות;
  סוללות=בטריות,סוללות AA,סוללות AAA; מטליות=מטליות מיקרופייבר; מרכך כביסה=מרכך כביסה מרוכז; אקונומיקה=כלור,אקונומיקה ג׳ל;
  תחבושות=תחבושות לילה; קרם פנים=קרם לחות לפנים; דאודורנט=דאודורנט ספריי,דאודורנט רול; משחת שיניים=משחת שיניים לבנה;
  חוט דנטלי=חוט דנטלי מקלות; קרם הגנה=קרם הגנה לילדים; גלידה=גלידה וניל,גלידה שוקולד,גלידה בגביע;
  פולי קפה=קפה קלוי; גרעינים=גרעינים לבנים,גרעינים שחורים; בוטנים=בוטנים אמריקאים; דגני בוקר=דגני בוקר מלאים;
  בייגלה=בייגלה מלוח; מגבונים=מגבונים לחים; קוטג׳=קוטג׳ 5%`;
const ALIAS_OF = {};
for(const part of SHOP_ALIASES.split(';')){
  const [canon, rest] = part.split('=').map(x => x.trim());
  for(const al of rest.split(',').map(x => x.trim())) ALIAS_OF[al] = canon;
}
// שם נרדף שהופיע ברשימה כמוצר נפרד יוצא ממנה, ועובר לשמות של המוצר הראשי
for(let i = SHOP_CATALOG.length - 1; i >= 0; i--) if(ALIAS_OF[SHOP_CATALOG[i].name]) SHOP_CATALOG.splice(i, 1);
for(const x of SHOP_CATALOG) x.aliases = Object.keys(ALIAS_OF).filter(al => ALIAS_OF[al] === x.name);
// תמונות אמיתיות של מצרכים (TheMealDB, נבחרו ונבדקו אחת-אחת: רק תמונה שמראה את המוצר עצמו)
const SHOP_PHOTOS = {"שמרים": "Instant Yeast", "ריבת חלב": "Dulce de leche", "סילאן": "Maple Syrup", "לבנה": "Cream Cheese", "שמרים יבשים": "Instant Yeast", "לפת": "Turnips", "עגבניות": "Tomatoes", "מלפפונים": "Cucumber", "בצל": "Onions", "תפוחי אדמה": "Potatoes", "גזר": "Carrots", "לימון": "Lemon", "בננות": "Banana", "תפוחים": "Apples", "פלפל אדום": "Red Pepper", "אבוקדו": "Avocado", "שום": "Garlic", "חסה": "Lettuce", "עגבניות שרי": "Cherry Tomatoes", "פטרוזיליה": "Parsley", "כוסברה": "Cilantro", "שמיר": "Dill", "נענע": "Mint", "קישואים": "Zucchini", "חצילים": "Aubergine", "כרוב": "Cabbage", "ברוקולי": "Broccoli", "תפוזים": "Orange", "אגסים": "Pears", "תותים": "Strawberries", "פטריות": "Mushrooms", "בצל ירוק": "Spring Onions", "ג׳ינג׳ר": "Ginger", "פלפל חריף": "Green Chilli", "סלק": "Beetroot", "אפרסקים": "Peaches", "מנגו": "Mango", "דלעת": "Pumpkin", "דלורית": "Butternut Squash", "כרישה": "Leek", "שומר": "Fennel Bulb", "אספרגוס": "Asparagus", "נבטים": "Bean Sprouts", "פלפל צהוב": "Yellow Pepper", "פלפל ירוק": "Green Pepper", "בצל סגול": "Red Onions", "שאלוט": "Shallots", "בזיליקום": "Basil", "רוזמרין": "Rosemary", "טימין": "Thyme", "מרווה": "Sage", "עירית": "Chives", "תאנים": "Figs", "אוכמניות": "Blueberries", "פטל": "Raspberries", "ליים": "Lime", "קייל": "Kale", "ארוגולה": "Rocket", "תרד": "Spinach", "סלרי": "Celery", "שעועית ירוקה": "Green Beans", "משמש": "Apricot", "דובדבנים": "Cherry", "כרוב ניצנים": "Brussels Sprouts", "צ׳ילי": "Red Chilli", "פטריות שיטאקי": "Shiitake Mushrooms", "פטריות יער": "Wild Mushrooms", "חלפיניו": "Jalapeno", "לפת": "Turnips", "רימונים": "Pomegranate", "לחם": "Bread", "פיתות": "Pita Bread", "באגט": "Baguette", "טורטיות": "Tortillas", "לחמניות המבורגר": "Buns", "לחמניות": "Bread Rolls", "פירורי לחם": "Breadcrumbs", "לחם שיפון": "Rye Bread", "לחם מלא": "Wholegrain Bread", "צ׳בטה": "Ciabatta", "ג׳בטה": "Ciabatta", "אורז": "Rice", "פסטה": "Penne Rigate", "ספגטי": "Spaghetti", "עדשים": "Lentils", "חומוס יבש": "Chickpeas", "קוסקוס": "Couscous", "בורגול": "Bulgur Wheat", "קינואה": "Quinoa", "שיבולת שועל": "Rolled Oats", "אטריות": "Noodles", "נודלס": "Noodles", "אורז בסמטי": "Basmati Rice", "אורז יסמין": "Jasmine Rice", "אורז מלא": "Brown Rice", "אורז לסושי": "Sushi Rice", "לזניה": "Lasagne Sheets", "פטוצ׳יני": "Fettuccine", "שעועית לבנה": "Butter Beans", "שעועית אדומה": "Kidney Beans", "שעועית שחורה": "Black Beans", "עדשים ירוקות": "French Lentils", "אטריות אורז": "Rice Noodles", "כוסמת": "Buckwheat", "פול": "Broad Beans", "קמח חומוס": "Chickpea Flour", "רסק עגבניות": "Tomato Puree", "זיתים": "Black Olives", "זיתים ירוקים": "Green Olives", "זיתים שחורים": "Pitted Black Olives", "מלפפונים חמוצים": "Dill Pickles", "רוטב עגבניות": "Tomato Sauce", "קטשופ": "Tomato Ketchup", "מיונז": "Mayonnaise", "חרדל": "Mustard", "חרדל דיז׳ון": "Dijon Mustard", "טחינה": "Tahini", "רוטב סויה": "Soy Sauce", "ריבה": "Jam", "דבש": "Honey", "ממרח שוקולד": "Nutella", "חמאת בוטנים": "Peanut Butter", "עגבניות מרוסקות": "Chopped Tomatoes", "חלב קוקוס": "Coconut Milk", "שעועית אפויה": "Baked Beans", "צלפים": "Capers", "סרדינים": "Sardines", "כרוב כבוש": "Sauerkraut", "רוטב ברביקיו": "Barbeque Sauce", "סירופ מייפל": "Maple Syrup", "רוטב צ׳ילי מתוק": "sweet chilli sauce", "פסטו": "Basil Leaves", "סחוג": "Green Salsa", "רוטב צ׳ילי": "Hotsauce", "שמן": "Vegetable Oil", "שמן זית": "Olive Oil", "מלח": "Salt", "סוכר": "Sugar", "קמח": "Flour", "פלפל שחור": "Black Pepper", "פפריקה": "Paprika", "כורכום": "Turmeric", "כמון": "Cumin", "אבקת אפייה": "Baking Powder", "סודה לשתייה": "Bicarbonate Of Soda", "וניל": "Vanilla Extract", "תמצית וניל": "Vanilla Extract", "קקאו": "Cocoa", "שוקולד מריר": "Dark Chocolate", "חומץ": "White Vinegar", "אגוזים": "Walnuts", "אגוזי מלך": "Walnuts", "שקדים": "Almonds", "צימוקים": "Raisins", "תמרים": "Medjool Dates", "שמן קנולה": "Canola Oil", "שמן חמניות": "Sunflower Oil", "חומץ בלסמי": "Balsamic Vinegar", "חומץ תפוחים": "Apple Cider Vinegar", "מיץ לימון": "Lemon Juice", "מלח גס": "Sea Salt", "סוכר חום": "Brown Sugar", "אבקת סוכר": "Icing Sugar", "קורנפלור": "Cornstarch", "קמח תירס": "Corn Flour", "קמח שקדים": "Almond Flour", "ג׳לטין": "Gelatine Leafs", "שוקולד צ׳יפס": "Chocolate Chips", "פפריקה מתוקה": "sweet smoked paprika", "פפריקה חריפה": "Chilli Powder", "קינמון": "Cinnamon", "הל": "Cardamom", "ציפורן": "Cloves", "ג׳ינג׳ר טחון": "Ground Ginger", "אגוז מוסקט": "Nutmeg", "אורגנו": "Oregano", "עלי דפנה": "Bay Leaves", "צ׳ילי גרוס": "Red Chilli Flakes", "אבקת שום": "Garlic Powder", "שומשום": "Sesame Seed", "אגוזי לוז": "Hazlenuts", "קשיו": "Cashews", "פקאן": "Pecan Nuts", "בוטנים": "Peanuts", "צנוברים": "Pine Nuts", "קוקוס טחון": "Desiccated Coconut", "משמש מיובש": "Dried Apricots", "שזיפים מיובשים": "Prunes", "שקדים טחונים": "Ground Almonds", "פלפל אנגלי": "Allspice", "סוכר וניל": "vanilla sugar", "שמן שומשום": "Sesame Seed Oil", "בהרט": "Mixed Spice", "ראס אל חנות": "Ras el hanout", "כמון טחון": "Ground Cumin", "אבקת מרק עוף": "Chicken Stock Cube", "קוביות מרק": "Bouillon Cubes", "שוקולד": "Milk Chocolate", "בייגלה": "Pretzels", "מרשמלו": "Miniature Marshmallows", "שוקולד חלב": "Milk Chocolate", "גלידה": "Ice Cream", "מים": "Water", "בירה": "Stout", "יין": "Red Wine", "יין אדום": "Red Wine", "יין לבן": "White Wine", "סיידר": "Cider", "רום": "Rum", "משקה שקדים": "Almond Milk", "משקה סויה": "Soya Milk", "חלב": "Milk", "ביצים": "Eggs", "גבינה צהובה": "Cheddar Cheese", "יוגורט": "Yogurt", "שמנת מתוקה": "Heavy Cream", "שמנת חמוצה": "Sour Cream", "חמאה": "Butter", "גבינה בולגרית": "Feta", "מוצרלה": "Mozzarella", "פרמזן": "Parmesan", "גבינת שמנת": "Cream Cheese", "ריקוטה": "Ricotta", "מרגרינה": "Vegan Butter", "יוגורט יווני": "Greek Yogurt", "גבינת פטה": "Feta", "גאודה": "Gouda Cheese", "ברי": "Brie", "גבינת עזים": "Goats Cheese", "מסקרפונה": "Mascarpone", "שמנת לבישול": "Single Cream", "קצפת": "Whipping Cream", "חלב מרוכז": "Condensed Milk", "צ׳דר": "Mature Cheddar", "גבינה מגורדת": "Shredded Mexican Cheese", "גבינה צהובה פרוסה": "Cheese Slices", "טופו": "Tofu", "פלאפל": "Falafel", "סלמון מעושן": "Smoked Salmon", "הרינג": "Herring", "חזה עוף": "Chicken Breast", "עוף שלם": "Chicken", "כרעיים": "Chicken Legs", "שוקיים": "Chicken drumsticks", "פרגיות": "Chicken Thighs", "בשר טחון": "Minced Beef", "סטייק": "Beef", "סלמון": "Salmon", "דג": "White Fish", "הודו": "Turkey Mince", "כבש": "Lamb", "טלה": "Lamb", "צלעות טלה": "Lamb Loin Chops", "שוק טלה": "Lamb Leg", "טחון עוף": "Turkey Mince", "טחון הודו": "Turkey Mince", "פילה בקר": "Beef Fillet", "אנטריקוט": "Beef", "שפונדרה": "Beef Brisket", "בשר בקר": "Beef", "בורי": "White Fish", "פילה בקלה": "Cod", "בקלה": "Cod", "שרימפס": "Prawns", "מושט": "White Fish Fillets", "לברק": "White Fish", "דניס": "Red Snapper", "טונה טרייה": "Tuna", "פילה דג": "Fish fillet", "אמנון": "White Fish Fillets", "אפונה קפואה": "Frozen Peas", "צ׳יפס קפוא": "Fries", "בצק עלים": "Puff Pastry", "בצק פילו": "Filo Pastry", "ירקות קפואים": "Stir-fry Vegetables", "שעועית קפואה": "Green Beans", "פירות יער קפואים": "Blackberries", "תותים קפואים": "Strawberries", "מנגו קפוא": "Mango", "תירס בקופסה": "Sweetcorn"};
const photoUrl = name => name ? 'https://www.themealdb.com/images/ingredients/' + encodeURIComponent(name) + '-small.png' : '';
// אמוג'י שלא באמת מראה את המוצר (🍿 לביסלי, 🥓 לנקניק, 🦻 למקלונים): בלי. במקומו האות הראשונה בצבע המחלקה
const NO_EMOJI = new Set(["ארטישוק", "צנון", "צנונית", "קולורבי", "כורכום טרי", "שסק", "ליצ׳י", "פסיפלורה", "גויאבה", "פפאיה", "במיה", "אפרסמון", "קרמבו", "ריבת חלב", "שמרים", "חמוציות", "תאנים מיובשות", "סטיביה", "סוכרזית", "קצפת אבקה", "פרג", "זרעי צ׳יה", "זרעי פשתן", "ביסלי", "חלבה", "לבנה", "נקניק", "פסטרמה", "סלמי", "פסטרמה הודו", "חזה הודו פרוס", "כבד קצוץ", "סייטן", "כבד", "לבבות עוף", "קורקבנים", "במיה קפואה", "נייר אפייה", "נייר כסף", "ניילון נצמד", "מקלוני אוזניים", "קונדומים", "פדים", "צמר גפן", "טמפונים", "תחבושות", "תחבושות לילה", "פדים יומיים", "שמן סויה", "תרסיס שמן", "כבד עוף"]);
for(const x of SHOP_CATALOG){
  x.photo = SHOP_PHOTOS[x.name] || '';
  if(NO_EMOJI.has(x.name) || x.emoji === SHOP_CAT[x.cat].emoji && !EMOJI_OK.has(x.name)) x.emoji = '';
}
/* ---------- סדר בתמונות: תמונה אמיתית רק אם היא באמת המוצר ---------- */
// מוצר בלי תמונה אמיתית משלו (קוטג׳, ביסלי, פלפל לבן) לא מקבל תמונה של מוצר "דומה" (גבינה, בייגלה, כמון).
// במקום: אריזה מצוירת עם שם המוצר עליה (גביע "קוטג׳", שקית "ביסלי", צנצנת "פלפל לבן"). פרי או ירק בלי תמונה: אריח עם השם.
// הפורמט: סוג צבע: מוצר, מוצר; ...
const PACKS_SRC = `
  tub #1E6FD9: קוטג׳; tub #4A90D9: גבינה לבנה; tub #2F9E6E: לבנה; tub #D9534F: שמנת חמוצה; tub #E0577B: יוגורט פירות; tub #3D5A99: יוגורט חלבון;
  tub #2E8B57: אקטיביה; tub #1F5FAD: דנונה; tub #E06C2B: יופלה; tub #4A7FC1: אשל; tub #7A5CC0: גיל; tub #3B7DD8: לבן;
  cup #7B4A2E: מעדן, מילקי; cup #A0522D: פודינג; cup #5A3E8C: מעדן חלבון; cup #8B4513: דני; cup #C08A3E: פודינג חלב;
  bottle #E0577B: יוגורט שתייה; bottle #3B7DD8: קפיר; carton #2F80ED: חלב דל לקטוז; carton #6D4C41: שוקו;
  block #E8B923: עמק; block #D9822B: אדם; block #EDE3C4: חלומי; block #E9EEF3: גבינה צפתית, גבינה מלוחה; block #F3EBD8: קממבר; block #9BB3D1: גבינה כחולה;
  salad #C9A56B: חומוס, חומוס מסבחה; salad #D8C3A0: טחינה מוכנה; salad #6B3FA0: סלט חצילים, ממרח חצילים; salad #C0392B: מטבוחה; salad #D35400: סלט טורקי;
  salad #8BC34A: סלט כרוב; salad #E5B90F: סלט ביצים; salad #E6A23C: סלט טונה; salad #8E6E53: באבא גנוש; salad #7CB342: גוואקמולי, סלט חסה; salad #9CCB86: צזיקי;
  salad #8D5A3B: כבד קצוץ; salad #F39C12: סלט גזר; salad #C5A880: סלט קינואה; salad #6B7B3A: זיתים מתובלים;
  tray #D98880: נקניק; tray #B03A2E: פסטרמה; tray #A93226: סלמי; tray #E59866: פסטרמה הודו; tray #F0B27A: חזה הודו פרוס; tray #A1887F: סייטן;
  tray #D4A055: שניצל, שניצל מוכן; tray #E5B90F: שניצל תירס; tray #7B241C: כבד, כבד עוף; tray #922B21: לבבות עוף, קורקבנים; tray #E8A87C: כנפיים, פרגית שלמה; tray #CD6155: קבב עוף;
  bag #E67E22: ביסלי, צ׳יטוס; bag #F4D03F: במבה, אפרופו; bag #8E44AD: במבה נוגט; bag #C0392B: דוריטוס, חמוציות; bag #5D6D7E: זרעי צ׳יה; bag #A0522D: זרעי פשתן;
  bag #34495E: פרג; bag #8E6E53: תאנים מיובשות; bag #48A9C5: במיה קפואה;
  bar #6E2C00: קליק; bar #7B3F00: פסק זמן; bar #4E342E: טעמי; bar #8B0000: כיף כף; bar #E74C3C: קינדר; bar #5D4037: מקופלת; bar #34495E: חטיף חלבון;
  bar #C49A6C: חטיף דגנים; bar #2E7D32: חטיף אנרגיה; bar #6D4C41: שוקולד עם אגוזים; bar #D8C8A8: שוקולד לבן;
  block #C8A165: חלבה; box #C0392B: קרמבו; box #27AE60: סטיביה; box #2980B9: סוכרזית; box #5DADE2: קצפת אבקה; can #2E86C1: טונה;
  jar #DADFE3: פלפל לבן; jar #8E2430: סומק; jar #C49A3A: חוואיג׳; jar #E8C547: מלח לימון; jar #D68910: תבלין לעוף; jar #A04000: תבלין; jar #5D4037: סילאן; jar #4E8C3A: פסטו;
  name #8E9E3A: ארטישוק; name #E67E22: אפרסמון; name #F0A030: שסק; name #C2185B: ליצ׳י; name #6A1B9A: פסיפלורה; name #E57373: גויאבה; name #F57C00: פפאיה;
  name #D81B60: צנון, צנונית; name #9E9D24: קולורבי; name #EF8F00: כורכום טרי; name #558B2F: במיה`;
const PACKS = {};
for(const part of PACKS_SRC.split(';')){
  const m = part.trim().match(/^(\w+)\s+(#[0-9A-Fa-f]{6}):\s*(.+)$/); if(!m) continue;
  for(const n of m[3].split(',')) PACKS[n.trim()] = {kind: m[1], color: m[2]};
}
for(const x of SHOP_CATALOG) if(PACKS[x.name]){ x.pack = PACKS[x.name]; x.photo = ''; x.emoji = ''; }
const lum = c => { const v = [1, 3, 5].map(i => parseInt(c.slice(i, i + 2), 16) / 255); return .299 * v[0] + .587 * v[1] + .114 * v[2]; };
const shade = (c, k) => '#' + [1, 3, 5].map(i => Math.max(0, Math.min(255, Math.round(parseInt(c.slice(i, i + 2), 16) * k)))).map(v => v.toString(16).padStart(2, '0')).join('');
const PACK_CACHE = new Map();
/** תמונת אריזה (SVG, data:) עם שם המוצר. kind: tub cup bottle carton block salad tray bag bar box jar can name. */
function packUrl(pack, label){
  label = String(label || '').trim().replace(/\s+/g, ' ').slice(0, 22);
  const key = pack.kind + pack.color + label; if(PACK_CACHE.has(key)) return PACK_CACHE.get(key);
  const c = pack.color, dk = shade(c, .78), ink = lum(c) > .62 ? '#222' : '#fff', sx = '#d5dbe2';
  const esc = t => t.replace(/[&<>"]/g, ch => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[ch]));
  // הטקסט: שורה אחת. שם ארוך מתכווץ לרוחב הפס
  // שם של שתי מילים ויותר (וארוך): שתי שורות. שורה שעדיין ארוכה מדי מתכווצת לרוחב
  const sp = label.length > 6 && label.includes(' ') ? (() => { const mid = label.length / 2; let best = -1;
    for(let i = 0; i < label.length; i++) if(label[i] === ' ' && (best < 0 || Math.abs(i - mid) < Math.abs(best - mid))) best = i;
    return [label.slice(0, best), label.slice(best + 1)]; })() : [label];
  const text = (y, w, col, size = 15) => {
    size = sp.length > 1 ? size * 1.05 : size * 1.2;
    const line = (t, yy) => { const fit = t.length * size * .56 > w ? ` textLength="${w}" lengthAdjust="spacingAndGlyphs"` : '';
      return `<text x="48" y="${yy.toFixed(1)}" text-anchor="middle" font-family="Arial,'Noto Sans Hebrew',sans-serif" font-weight="700" font-size="${size.toFixed(1)}" fill="${col}"${fit}>${esc(t)}</text>`; };
    return sp.length > 1 ? line(sp[0], y - size * .62) + line(sp[1], y + size * .38) : line(label, y + size * .08); };
  const sticker = (y, w) => `<rect x="${48 - w / 2 - 3}" y="${y - 19}" width="${w + 6}" height="${sp.length > 1 ? 32 : 26}" rx="5" fill="#fff" stroke="${sx}"/>` + text(y - 2, w, '#222', 13);
  const body = {
    tub: `<path d="M16 30h64l-6 58H22z" fill="#fff" stroke="${sx}" stroke-width="1.5"/><rect x="11" y="20" width="74" height="13" rx="5" fill="${c}"/><rect x="18" y="42" width="60" height="32" fill="${c}"/>` + text(64, 54, ink),
    cup: `<path d="M22 34h52l-5 52H27z" fill="#fff" stroke="${sx}" stroke-width="1.5"/><rect x="18" y="26" width="60" height="10" rx="4" fill="#cfd8dc"/><rect x="24" y="44" width="48" height="32" fill="${c}"/>` + text(66, 44, ink, 13),
    bottle: `<rect x="38" y="8" width="20" height="12" rx="3" fill="${dk}"/><path d="M34 20h28l8 14v52a4 4 0 0 1-4 4H30a4 4 0 0 1-4-4V34z" fill="#fff" stroke="${sx}" stroke-width="1.5"/><rect x="26" y="42" width="44" height="34" fill="${c}"/>` + text(65, 40, ink, 12),
    carton: `<path d="M26 26l10-16h24l10 16v62H26z" fill="${c}"/><path d="M26 26h44" stroke="${dk}" stroke-width="3"/><rect x="29" y="40" width="38" height="34" rx="3" fill="#fff"/>` + text(62, 34, '#222', 11),
    block: `<path d="M10 40l14-14h62l-14 14z" fill="${shade(c, 1.08)}"/><path d="M72 40l14-14v40l-14 14z" fill="${dk}"/><rect x="10" y="40" width="62" height="40" rx="3" fill="${c}"/>` + text(64, 54, ink, 13),
    salad: `<ellipse cx="48" cy="34" rx="40" ry="9" fill="#eef2f5" stroke="${sx}"/><path d="M8 34h80l-5 44a6 6 0 0 1-6 5H19a6 6 0 0 1-6-5z" fill="${c}" opacity=".9"/>` + sticker(66, 56),
    tray: `<rect x="6" y="34" width="84" height="46" rx="9" fill="#f1f3f5" stroke="${sx}" stroke-width="1.5"/><rect x="13" y="40" width="70" height="34" rx="12" fill="${c}"/>` + sticker(64, 58),
    bag: `<path d="M18 14l6 4 6-4 6 4 6-4 6 4 6-4 6 4 6-4 6 4 6-4v8l4 60-4 8-6-4-6 4-6-4-6 4-6-4-6 4-6-4-6 4-6-4-6 4-4-8 4-60z" fill="${c}"/><rect x="20" y="36" width="56" height="34" rx="6" fill="#fff" opacity=".93"/>` + text(58, 50, '#222', 13),
    bar: `<rect x="6" y="28" width="84" height="40" rx="5" fill="${c}"/><rect x="6" y="28" width="12" height="40" rx="3" fill="#c9ced3"/><rect x="78" y="28" width="12" height="40" rx="3" fill="#c9ced3"/>` + text(52, 56, ink, 13),
    box: `<rect x="16" y="22" width="64" height="66" rx="4" fill="${c}"/><path d="M16 22l8-12h48l8 12z" fill="${dk}"/><rect x="21" y="40" width="54" height="34" rx="4" fill="#fff"/>` + text(62, 48, '#222', 12),
    jar: `<rect x="26" y="10" width="44" height="16" rx="4" fill="${dk}"/><rect x="22" y="26" width="52" height="62" rx="9" fill="#f7f4ee" stroke="${sx}" stroke-width="1.5"/><rect x="25" y="62" width="46" height="23" rx="7" fill="${c}"/><rect x="24" y="32" width="48" height="30" rx="4" fill="#fff" stroke="${sx}"/>` + text(52, 42, '#222', 11),
    can: `<rect x="20" y="18" width="56" height="66" rx="5" fill="${c}"/><ellipse cx="48" cy="18" rx="28" ry="7" fill="#cfd6dc" stroke="${sx}"/><rect x="20" y="36" width="56" height="32" fill="#fff"/>` + text(57, 50, '#222', 13),
    name: `<rect x="6" y="6" width="84" height="84" rx="20" fill="${c}"/>` + text(52, 72, ink, 16),
  }[pack.kind] || '';
  const url = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(`<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 96 96" width="96" height="96">${body}</svg>`);
  PACK_CACHE.set(key, url);
  return url;
}
// מוצר שלא ברשימה ("גבינת שקדים", "תבלין גריל"): האריזה של הסוג שלו, עם השם שכתבו. הראשון שמתאים קובע.
// כלל בלי words הוא ברירת המחדל של המחלקה. ירק ופרי לא ארוזים: אריח עם השם. ניקיון, טיפוח ושונות: אמוג'י של חפץ.
const GENERIC = [
  {cat: 'veg', pack: 'name', color: '#3F9D4F'},
  {cat: 'bread', emoji: '🍞'},
  {cat: 'dry', pack: 'bag', color: '#9A6B3F'},
  {cat: 'cans', words: ['ריבה', 'ריבת', 'ממרח'], pack: 'jar', color: '#C0392B'},
  {cat: 'cans', pack: 'can', color: '#C0392B'},
  {cat: 'bake', words: ['שמן', 'תרסיס', 'חומץ'], pack: 'bottle', color: '#C9A227'},
  {cat: 'bake', words: ['קמח', 'סולת', 'סוכר', 'אגוזי', 'אגוזים', 'שקדים', 'פיסטוקים', 'בוטנים', 'זרעי', 'גרעיני', 'מיובש', 'מיובשות', 'מיובשים'], pack: 'bag', color: '#8E6E53'},
  {cat: 'bake', pack: 'jar', color: '#A04000'},                    // תבלין
  {cat: 'morning', pack: 'box', color: '#6D4C41'},
  {cat: 'snack', words: ['שוקולד', 'חטיף', 'וופלים', 'ופלים'], pack: 'bar', color: '#6E2C00'},
  {cat: 'snack', pack: 'bag', color: '#D35400'},
  {cat: 'drink', pack: 'bottle', color: '#2E86C1'},
  {cat: 'dairy', words: ['גבינה', 'גבינת'], pack: 'tub', color: '#4A90D9'},
  {cat: 'dairy', words: ['חלב', 'משקה'], pack: 'carton', color: '#2F80ED'},
  {cat: 'dairy', pack: 'tub', color: '#5D8AA8'},
  {cat: 'deli', words: ['נקניק', 'נקניקיות', 'פסטרמה', 'סלמי', 'קבנוס', 'פרוס'], pack: 'tray', color: '#D98880'},
  {cat: 'deli', pack: 'salad', color: '#B9770E'},
  {cat: 'meat', words: ['דג', 'דגים', 'קרפיון', 'מוסר', 'נסיכת', 'פילה'], pack: 'tray', color: '#7FB3D5'},
  {cat: 'meat', words: ['עוף', 'הודו', 'פרגית', 'כנפיים', 'ירכיים'], pack: 'tray', color: '#E8A87C'},
  {cat: 'meat', pack: 'tray', color: '#A93226'},
  {cat: 'frozen', pack: 'bag', color: '#48A9C5'},
  {cat: 'clean', words: ['נייר', 'מגבות', 'מפיות', 'ניילון'], emoji: '🧻'}, {cat: 'clean', emoji: '🧽'},
  {cat: 'care', words: ['תרופה', 'כדורים', 'סירופ', 'ויטמין', 'טיפות'], emoji: '💊'}, {cat: 'care', emoji: '🧴'},
  {cat: 'other', emoji: '🛒'},
];
function genericFor(name, cat){
  const words = shopNorm(name).split(' ');
  const g = GENERIC.find(r => r.cat === cat && (!r.words || r.words.some(w => words.some(x => x === w || sameWord(x, w)))));
  if(g && g.pack) return {photo: packUrl({kind: g.pack, color: g.color}, String(name || '').trim()), emoji: ''};
  return g ? {photo: '', emoji: g.emoji || ''} : {photo: '', emoji: (SHOP_CAT[cat] || SHOP_CAT.other).emoji};
}
// מילים שמזהות מחלקה גם כשהמוצר לא ברשימה (למשל "גבינת עזים" = חלב). לא מוצעות בהצעות.
const SHOP_WORDS = {
  veg: 'ירק פרי תפוח עגבני מלפפון פלפל בצל חסה נקטרינה שזיף דובדבן פטריה צנון קולורבי דלעת לוביה במיה שמיר עלי ' +
       'נבטים פירות ירקות שעועית_ירוקה אפרסק משמש תאנה אוכמניות פסיפלורה ליים אשכולית בזיליקום רוזמרין טימין מרווה ' +
       'כרישה שומר חזרת צנונית ליצ׳י פפאיה גויאבה',
  bread: 'לחם לחמניה פיתה מאפה בייגל עוגה עוגות בורקס_טרי רוגלך מאפין קרואסונים לאפה פוקאצ׳ה בריוש',
  dry: 'אורז בסמטי פסטה עדשים גריסים פתיתים אטריות קוסקוס פנה פוזילי לזניה פירה_מוכן גרגירי',
  cans: 'שימורים קופסה רוטב ממרח ריבה חמוצים פסטו שימורי חלפיניו צלפים קטשופ',
  bake: 'תבלין תבלינים אבקת שמן תמצית קמח אגוזי פקאן קשיו בוטנים שומשום פרג קינמון אורגנו פטרוזיליה_יבשה ' +
        'ג׳לטין סוכרזית ממתיק סילאן סירופ קוקוס_טחון פירורים',
  morning: 'קפה תה דגני נס אספרסו קפסולה',
  snack: 'חטיף ממתק ממתקים שוקולד עוגיה עוגיות וופל ופלים מסטיק סוכריה מרשמלו חלבה דובונים בייגלה פרינגלס דוריטוס ' +
         'אפרופו תפוצ׳יפס קליק כיף_כף',
  drink: 'מיץ משקה בקבוק יין בירה וודקה ערק ויסקי סודה מים שתיה שתייה קולה ספרייט פאנטה פריגת ספרינג תפוזינה ' +
         'אנרגיה לימונדה סיידר נביעות',
  dairy: 'חלב גבינה יוגורט שמנת מעדן ביצה ביצים קצפת בולגרית פטה צפתית עמק תנובה טרה יופלה דנונה קוטג׳ גאודה ' +
         'חלומי ברי קממבר חמאה לבן אקטיביה',
  deli: 'סלט נקניק פסטרמה סלמי שווארמה_מוכנה ממרחים פלאפל קובה',
  meat: 'עוף בשר דג פילה שניצל קציצה כנפיים לבבות אנטריקוט פרגית אסאדו אונטריב צלעות כבש טלה סינטה ' +
        'נתחי שוק טחון בקר הודו פילה_דג לברק דניס מוסר טונה_טרייה קרפיון שרימפס',
  frozen: 'קפוא קפואה קפואים גלידה ארטיק פיצה בצק מלוואח ג׳חנון כופתאות פלמני',
  clean: 'ניקוי ניקיון מנקה כביסה כלים אשפה זבל ספוג מטלית סמרטוט מגב מטאטא אקונומיקה מסיר שקית שקיות ' +
         'נייר מפית מפיות כוס_חד חד_פעמי סוללה נורה גפרורים נרות מרכך_כביסה פרסיל סנו כלור מבריק אלומיניום תבנית',
  care: 'שמפו סבון קרם תרופה ויטמין טיפות גילוח דאודורנט בושם תחבושת טמפון פלסטר מגבונים_לחים ' +
        'קונדישנר ג׳ל לק מסכה תחליב צמר_גפן קיסם',
  pharm: 'תרופה תרופות כדור כדורים טיפות סירופ ויטמין אקמול נורופן אדוויל משחה פלסטר תחבושת מדחום אנטיביוטיקה מרשם',
  baby: 'תינוק תינוקות חיתול חיתולים מטרנה סימילאק תמ״ל מוצץ בקבוק_לתינוק דייסה האגיס פמפרס',
  pets: 'כלב כלבים חתול חתולים גור דגים_לאקווריום ציפור תוכי אוגר ארנב לכלב לחתול',
  home: 'סיר מחבת סכין קרש מגבות מצעים כריות_שינה שמיכה וילון שטיח כלי_בית קומקום טוסטר מסננת קולב',
  party: 'מסיבה מסיבות יום_הולדת חד_פעמי חד_פעמיות קישוט קישוטים בלון בלונים נרות_יום_הולדת מנגל פחמים',
  games: 'משחק משחקים משחקי צעצוע צעצועים פאזל קלפים לגו בובה בובות קוביה פליימוביל שחמט דמקה טאקי מונופול ' +
         'רמי פלייסטיישן נינטנדו אקסבוקס קונסולה פלסטלינה עפיפון',
  office: 'עט עטים עיפרון עפרונות מחברת מחברות מחק מחדד דבק מספריים מהדק טוש טושים צבעים דפים מעטפה קלסר ילקוט קלמר מדפסת',
  books: 'ספר ספרים חוברת מגזין עיתון תשבץ תשבצים',
  electric: 'סוללה סוללות נורה נורות מטען כבל מפצל מאריך אוזניות פנס שלט מתאם',
  tools: 'פטיש מברג ברגים בורג מסמר מסמרים מקדחה סולם צבע_לקיר סיליקון מנעול',
  garden: 'עציץ עציצים אדמה דשן זרעים שתיל שתילים גינה השקיה פרח פרחים זר',
  sport: 'ספורט כדורגל כדורסל טניס יוגה משקולות אופניים קסדה אוהל קמפינג שחייה',
  clothes: 'חולצה חולצות מכנס מכנסיים נעל נעליים גרב גרביים תחתונים פיג׳מה כובע מעיל בגד בגדים סוודר שמלה חצאית',
  car: 'רכב מכונית דלק צמיגים',
  gifts: 'מתנה מתנות שי',
  travel: 'מזוודה טיסה טיול נסיעה חו״ל',
};
// השוואת מילים בעברית: יחיד ורבים, ה/ת בסוף ואותיות סופיות נחשבים אותה מילה.
// בננה = בננות, עגבניה = עגבניות, ביצה = ביצים, פיתה = פיתות, גבינה = גבינת, שקית = שקיות, לימון = לימונים.
const FINALS = {'ך': 'כ', 'ם': 'מ', 'ן': 'נ', 'ף': 'פ', 'ץ': 'צ'};
// סיומות (אחרי המרת אותיות סופיות: ם→מ). בכוונה בלי "יות", "יה" ו"ית": הן מחברות מילים שונות
// (עוגה/עוגיות, סוכר/סוכריות, כרוב/כרובית). "עגבניה/עגבניות" מתחברות דרך "ה" ו"ות" (עגבני).
const SUFFIXES = ['ימ', 'ות', 'ה', 'ת', 'י'];
// מילים שנראות כמו צורה של מילה אחרת אבל הן מוצר אחר (חלבה ≠ חלב, לבנה ≠ לבן, פירה ≠ פירות)
const NO_STEM = new Set(['חלבה', 'לבנה', 'לבנ', 'פירה', 'ביגלה', 'ביגל']);
function wordStems(w){
  w = w.replace(/[ךםןףץ]/g, c => FINALS[c]).replace(/יי/g, 'י');   // עוגייה = עוגיה
  const out = new Set([w]);
  if(NO_STEM.has(w)) return out;
  for(const suf of SUFFIXES){
    if(!w.endsWith(suf) || w.length - suf.length < 2) continue;
    if(suf === 'ת' && w.endsWith('ות')) continue;                 // "קשיות" לא נהיה "קשיו"
    out.add(w.slice(0, -suf.length));
  }
  return out;
}
const sameWord = (a, b) => { if(a === b) return true; const sa = wordStems(a); for(const x of wordStems(b)) if(sa.has(x)) return true; return false; };
/** שגיאת כתיב קטנה: אות אחת חסרה או נוספה (עגבנות = עגבניות, מלפפנים = מלפפונים), או הוחלפה במילה של 6 אותיות ומעלה.
    רק במילים של 4 אותיות ומעלה, ורק כשאין התאמה מדויקת (כדי שפיצה לא תהיה פיתה). */
function nearWord(a, b){
  const f = w => w.replace(/[ךםןףץ]/g, c => FINALS[c]).replace(/יי/g, 'י');
  a = f(a); b = f(b);
  if(a === b) return true;
  if(Math.min(a.length, b.length) < 4 || Math.abs(a.length - b.length) > 1) return false;
  let i = 0; while(i < a.length && a[i] === b[i]) i++;
  if(a.length === b.length) return a.length >= 6 && a.slice(i + 1) === b.slice(i + 1);   // אות שהוחלפה: רק במילה ארוכה
  const [lo, hi] = a.length < b.length ? [a, b] : [b, a];
  return i < lo.length && lo.slice(i) === hi.slice(i + 1);   // אות נוספת בסוף היא סיומת (קשיו ≠ קשיות), לא שגיאה
}
const likeWord = (a, b) => sameWord(a, b) || nearWord(a, b) || [...wordStems(a)].some(x => [...wordStems(b)].some(y => nearWord(x, y)));
// מילה עם ו/ה בהתחלה ("והבננות") נבדקת גם בלעדיהן
const wordForms = w => w.startsWith('וה') && w.length > 4 ? [w, w.slice(1), w.slice(2)] : w.length > 3 && /^[וה]/.test(w) ? [w, w.slice(1)] : [w];
/** כמה טוב שם הרשימה (מילים) מתאים לשם שהוקלד. 0 = לא מתאים. כל מילה ברשימה חייבת להופיע בשם. */
function phraseScore(inWords, words, fuzzy){
  let score = 0;
  for(let i = 0; i < words.length; i++){
    let best = 0;
    for(let j = 0; j < inWords.length; j++) for(const f of wordForms(inWords[j])){
      const v = f === words[i] ? 3 : sameWord(f, words[i]) ? 2 : fuzzy && likeWord(f, words[i]) ? 1 : 0;
      best = Math.max(best, v ? v * Math.min(f.length, words[i].length) + (j === i ? 1 : 0) : 0);
    }
    if(!best) return 0;
    score += best;
  }
  return score;
}
const SHOP_MATCH = SHOP_CATALOG.flatMap(x => [x.name, ...x.aliases].map(n => ({words: shopNorm(n).split(' '), cat: x.cat, get emoji(){ return x.emoji; }, entry: x})))
  .concat(Object.entries(SHOP_WORDS).flatMap(([cat, ws]) => ws.split(/\s+/).map(w => ({words: w.split('_'), cat, emoji: null, word: true}))));
/** ההתאמה הטובה ביותר ברשימה: צירוף ארוך ומדויק קודם ("שמנת" = שמנת ולא שמן; "בצל ירוק" לפני "בצל"). */
function shopMatch(name){
  const inWords = shopNorm(name).split(' ').filter(Boolean);
  let best = null, bestScore = 0;
  for(const m of SHOP_MATCH){
    const sc = phraseScore(inWords, m.words) - (m.word ? 0.5 : 0);   // שוויון: מוצר מהרשימה לפני מילת מפתח
    if(sc > bestScore){ best = m; bestScore = sc; }
  }
  if(best) return best;
  // אין התאמה: סלחנות לשגיאת כתיב (אות אחת)
  for(const m of SHOP_MATCH){
    const sc = phraseScore(inWords, m.words, true) - (m.word ? 0.5 : 0);
    if(sc > bestScore){ best = m; bestScore = sc; }
  }
  if(best) return best;
  // עדיין אין: לפי חלק של מילה. מילה שמתחילה במילה מוכרת ("שוקולדית" = שוקולד, "גבינונים" = גבינה, "שמפונים" = שמפו).
  // המילה המוכרת הארוכה ביותר קובעת. רק מילים של 3 אותיות ומעלה
  const fin = w => w.replace(/[ךםןףץ]/g, c => FINALS[c]);
  let len = 0;
  for(const w of inWords.map(fin)) if(w.length >= 4) for(const m of SHOP_MATCH){
    if(m.words.length !== 1) continue;
    for(const st of wordStems(m.words[0])) if(st.length >= 3 && st.length < w.length && w.startsWith(st) && st.length > len){ best = m; len = st.length; }
  }
  return best;
}
/** מפתח השוואה: אותו מוצר בכתיב אחר (בננה / בננות) מקבל אותו מפתח */
const shopStemKey = name => shopNorm(name).split(' ').map(w => [...wordStems(w)].sort((a, b) => a.length - b.length)[0]).join(' ');
/** אותו מוצר עם שגיאת כתיב ("שישית מים" = "שישיית מים"): אותו מספר מילים, וכל מילה דומה */
const nearProduct = (a, b) => { const x = shopNorm(a).split(' '), y = shopNorm(b).split(' ');
  return x.length === y.length && x.every((w, i) => likeWord(w, y[i])); };
const sameProduct = (a, b) => {
  const x = shopNorm(a).split(' '), y = shopNorm(b).split(' ');
  return x.length === y.length && x.every((w, i) => sameWord(w, y[i]));
};
/** השם הראשי של מוצר ("קשיות" → "קשים"). מוצר שאין לו שם נרדף נשאר כמו שהוא. */
function canonName(name){
  for(const al in ALIAS_OF) if(sameProduct(name, al)) return ALIAS_OF[al];
  return String(name || '').trim().replace(/\s+/g, ' ');
}
const aliasesOf = name => { const c = canonName(name); return [c, ...Object.keys(ALIAS_OF).filter(al => ALIAS_OF[al] === c)]; };

/** מחלקה ואמוג'י למוצר: בחירה ידנית קודם, אחר כך הרשימה הנפוצה, אחר כך לפי מילה בשם. */
function shopInfo(nameOrItem){
  const item = typeof nameOrItem === 'object' ? nameOrItem : null;
  const catOf = id => SHOP_CAT[id] || SHOP_CAT.other;
  const name = item ? item.name : nameOrItem, m = matchOf(name);
  let cat = m ? m.cat : 'other';
  if(item && item.cat && !SHOP_CAT[item.cat] && item.catDef) shopAddCat(Object.assign({}, item.catDef, {id: item.cat}));   // מחלקה של חבר ברשימה המשותפת
  if(item && item.cat && SHOP_CAT[item.cat]) cat = item.cat;
  // תמונה ואמוג'י: מהמוצר שהתאים. מילת מפתח ("ביצה"): מהמוצר מהרשימה שהכי מתאים לה באותה מחלקה ("ביצים")
  let entry = m && !m.word && m.cat === cat ? m.entry : null;
  if(!entry){
    const inWords = shopNorm(name).split(' ').filter(Boolean);
    let bs = 0;
    for(const x of SHOP_MATCH) if(!x.word && x.cat === cat){ const sc = phraseScore(inWords, x.words); if(sc > bs){ bs = sc; entry = x.entry; } }
  }
  let emoji = entry ? entry.emoji : '', photo = entry ? (entry.pack ? packUrl(entry.pack, entry.name) : photoUrl(entry.photo)) : '';
  if(!emoji && !photo) ({emoji, photo} = genericFor(name, cat));   // תחום על: תמונה של הסוג
  // תמונה שבחרו למוצר (לחיצה ארוכה): אמוג'י או תמונה מהגלריה. עוברת עם הרשימה לכל המשתמשים בה
  const pic = item && typeof item.pic === 'string' ? item.pic : '';
  if(/^data:image\//.test(pic)){ photo = pic; emoji = ''; }
  else if(pic && pic.length <= 16){ emoji = pic; photo = ''; }
  // לטקסט (וואטסאפ, מצרכי מתכון) תמיד יש אמוג'י: של המוצר, של הסוג (פלפל לבן = תבלין), או של המחלקה
  const textEmoji = emoji || genericFor(name, cat).emoji || catOf(cat).emoji;
  return {cat, emoji, photo, textEmoji, catName: catOf(cat).name, catEmoji: catOf(cat).emoji, order: catOf(cat).order};
}


const AISLE_CAT = {'ירקות ופירות': 'veg', 'בשר ודגים': 'meat', 'מוצרי חלב וביצים': 'dairy', 'מזווה': 'dry', 'תבלינים': 'bake', 'קפואים': 'frozen'};
const known = new Map();   // זיהוי של שם יקר (כ-1,500 מוצרים), ולכן נשמר
const match0 = shopMatch;
// מצרכים של מתכונים שלא ברשימת הסופר
const EXTRA_WORDS = {deli: 'צ׳וריסו פרושוטו פפרוני סרטן', bake: 'תיבול מאסלה מסאלה קאיין אניס סוויטאנגו ממתיק הל', veg: 'זוקיני פרסה שאלוט', morning: 'קוואקר ויטביקס', cans: 'סריראצ׳ה מירין וואסבי טריאקי טמרי גוצ׳וג׳אנג קארי נוטלה', bread: 'נאן טוסט', snack: 'פתיבר סניקרס נאצ׳וס', dry: 'אצות פוריקקה', frozen: 'גיוזות', dairy: 'פרמיג׳אנו בוראטה סטרצ׳טלה'};
const EXTRA = Object.entries(EXTRA_WORDS).flatMap(([cat, l]) => l.split(' ').map(w => [w, cat])), EXACT = new Map(SHOP_CATALOG.flatMap(x => [x.name, ...x.aliases].map(n => [shopNorm(n), {words: shopNorm(n).split(' '), cat: x.cat, entry: x}])));
const FOOD = new Set(['veg', 'bread', 'dry', 'cans', 'bake', 'morning', 'snack', 'drink', 'dairy', 'deli', 'meat', 'frozen']), word = cat => ({words: [], cat, word: true});
function match1(k) {
  if (EXACT.has(k)) return EXACT.get(k); if (/^(מיץ|גרידה|סחיטת).*(לימונ|לימון|ליימ|ליים)/.test(k) && k !== 'מיץ לימון') return word('veg');
  const m = match0(k), ex = !m || !FOOD.has(m.cat) || m.word ? EXTRA.find(([w]) => k.split(' ').includes(w)) : null; if (ex) return word(ex[1]);
  if (m && !FOOD.has(m.cat)) { const a = AISLE_CAT[aisleOf(k)]; if (a) return word(a); }
  return m;
}
const matchOf = name => { const k = shopNorm(name); if (!known.has(k)) { if (known.size > 3000) known.clear(); known.set(k, match1(k)); } return known.get(k); };
/** מחלקה, תמונה ואמוג'י של מוצר. מה שהמשתמש בחר קובע. לא מוכר: לפי מילות המחלקה של המצרכים */
function info(x) {
  const it = typeof x === 'string' ? {name: x} : x || {name: ''}; if (it.cat && SHOP_CAT[it.cat]) return shopInfo(it);
  const m = matchOf(it.name), cat = m ? m.cat : AISLE_CAT[aisleOf(it.name)]; return shopInfo(Object.assign({}, it, cat ? {cat} : {cat: ''}));
}
const isKnown = name => !!matchOf(name) || aisleOf(name) !== 'אחר';
const keys = new Map(), stemKey = name => { let k = keys.get(name); if (k == null) { if (keys.size > 4000) keys.clear(); const n = shopNorm(name), e = EXACT.get(n); keys.set(name, k = shopStemKey(e ? e.entry.name : canonName(name))); } return k; };
const sameItem = (a, b) => sameProduct(canonName(a), canonName(b));
return {CATS: SHOP_CATS, CAT: SHOP_CAT, CATALOG: SHOP_CATALOG, setCats: shopSetCats, newCat: shopNewCat, info, isKnown, canon: canonName, aliases: aliasesOf, stemKey, sameItem,
  nearItem: (a, b) => nearProduct(canonName(a), canonName(b)), likeWord};
})();

/* =====================================================================
   פירוק טקסט מודבק (מ"ניהול שיגרה", נבדק על מתכונים אמיתיים)
   ===================================================================== */
const UNITS = 'כוסות|כוס|כפות|כף|כפיות|כפית|גרם|גר׳|ג׳|ג|קילוגרם|קילו|ק״ג|קג|ליטר|ליטרים|מ״ל|מל|יחידות|יחידה|חבילות|חבילה|' +
  'שקיות|שקית|פחיות|פחית|קופסאות|קופסה|קופסת|צנצנת|קורט|מעט|חופן|ענפים|ענף|ענפי|צרור|צרורות|שיני|שן|פרוסות|פרוסה|' +
  'מקלות|מקל|עלים|עלי|בקבוק|רבע|חצי|שליש|קצת|לפי הטעם|כמה|זוג|גביע|גביעים|מכסה|מכסות|כפיה|טיפות|טיפה|ראש|ראשי|אשכול|' +
  'נתח|נתחים|פילה|פילות|קוביות|קובייה|יח׳|יח';
const UNIT_RE = new RegExp(`^(?:(?:${UNITS})(?=\\s|$)\\s*(?:של\\s+)?)+`);
/** משכים בשלב: "8-12 דקות" ← {min: 8, max: 12}, "כחצי שעה" ← 30, "שעה וחצי" ← 90, "כ-40 דק'" ← 40. בדקות */
const WORD_DUR = {'שעה וחצי': 90, 'שעה ורבע': 75, 'שעתיים וחצי': 150, 'שעתיים': 120, 'חצי שעה': 30, 'רבע שעה': 15, 'שלושת רבעי שעה': 45, 'חצי דקה': .5, 'דקה וחצי': 1.5, 'שעה': 60, 'דקה': 1, 'יומיים': 2880};
const DUR_RE = /(?:(\d+(?:[.,]\d+)?)(?:\s*(?:[-–]|עד)\s*(\d+(?:[.,]\d+)?))?\s*)(דקות|דקה|דק׳|דק|שעות|שעה|שניות|שנ׳|ימים|יום)(?=[\s.,;:!)\-–]|$)|(שעתיים וחצי|שלושת רבעי שעה|שעה וחצי|שעה ורבע|שעתיים|חצי שעה|רבע שעה|חצי דקה|דקה וחצי|יומיים|שעה|דקה)(?=[\s.,;:!)\-–]|$)/g;
const durFold = t => String(t || '').replace(/(דק|שנ)['’`]/g, '$1׳');
function durationsIn(text) {
  const out = [], seen = new Set(); let m;
  let t = ' ' + durFold(text).replace(/(^|[\s(])[כלב]-?(?=\d|חצי|רבע|שלושת רבעי|שעה|שעתיים|דקה|יומיים)/g, '$1') + ' ';
  t = t.replace(/(\d+(?:\s*\/\s*\d+)+)\s*(דקות|שעות|ימים)/g, (x, nums, u) => nums.split('/').map(n => n.trim() + ' ' + u).join(' , '));
  DUR_RE.lastIndex = 0;
  while ((m = DUR_RE.exec(t))) {
    if (/[א-ת]/.test(t[m.index - 1] || '')) continue;   // חלק ממילה אחרת
    let min, max;
    if (m[4]) min = max = WORD_DUR[m[4]];
    else {
      const u = /^דק/.test(m[3]) ? 1 : /^שע/.test(m[3]) ? 60 : /^שנ/.test(m[3]) ? 1 / 60 : 1440;
      min = +(num(m[1]) * u).toFixed(2); max = m[2] ? +(num(m[2]) * u).toFixed(2) : min;
      if (max < min) [min, max] = [max, min];
    }
    if (min > 0 && !seen.has(min)) { seen.add(min); out.push({label: m[0].trim(), min, max}); }
  }
  return out;
}
const isDurationOnly = l => { const d = durationsIn(l); return d.length > 0 && durFold(l).replace(DUR_RE, '').replace(/[\s\-–,.:]/g, '') === ''; };
/** כפתורי הטיימר של שלב: המספר הקטן בטווח, לפחות דקה */
const stepTimers = step => durationsIn(step).map(d => ({label: d.label, min: Math.max(1, Math.round(d.min))})).filter((d, i, a) => a.findIndex(x => x.min === d.min) === i);
/** "שעה ו-10 דקות" ← 70, "45" ← 45, "1:20" ← 80 */
function toMin(v) {
  if (typeof v === 'number') return Math.max(0, Math.round(v) || 0);
  const s = String(v || '').trim(); let m;
  if ((m = /^(\d{1,2}):(\d{2})$/.exec(s))) return +m[1] * 60 + +m[2];
  if (/^\d+$/.test(s)) return +s;
  return Math.round(durationsIn(s.replace(/\sו-?(?=\d)/g, ' ')).reduce((n, d) => n + d.min, 0));
}
const durText = min => { min = Math.round(+min || 0); return min >= 60 && min % 60 === 0 ? (min === 60 ? 'שעה' : min === 120 ? 'שעתיים' : min / 60 + ' שעות') : min + ' דק׳'; };
/*
 * פירוק מתכון מודבק: הכללים (כל אחד נבדק בבדיקות/מתכונים/, על מתכונים אמיתיים מכמה מקורות).
 *  1. ניקוי: סימוני עיצוב (** __ #), אמוג'י, תבליטים (• - * ▪ ✓ ☐), מספור (1. 1) (1) "שלב 1:"), רווחים כפולים, שורות כפולות.
 *  2. כותרות חלקים, גם עם נקודתיים, אמוג'י, "ל-4 מנות" או באנגלית: מצרכים / אופן ההכנה / הערות.
 *  3. כותרת עם תוכן באותה שורה ("מצרכים: קמח, מים, מלח"): התוכן נכנס לחלק.
 *  4. פרטים, בשורה אחת ("זמן הכנה: 15 דקות") או בשתיים (כותרת ואז ערך): זמן הכנה, זמן בישול/אפייה, זמן כולל, רמת קושי,
 *     מנות, קישור למקור. "מאת", "צילום", "כשרות" וכדומה: מדלגים.
 *  5. כותרות משנה בתוך חלק ("לבצק:", "הכנת הרוטב:"): נשמרות כשורה שנגמרת בנקודתיים, ולא נכנסות לקניות.
 *  6. שלבים ממוספרים: שורה בלי מספר היא המשך של השלב הקודם. מספר לבד בשורה ("1.") מתחבר לשורה שאחריו.
 *  7. שורה שהיא רק משך ("5 דקות", כפתור טיימר שהועתק) לא נהיית שלב. הזמן מזוהה מתוך השלב עצמו.
 *  8. שורות של אתרים ואפליקציות: דירוג (★), "הדפסה", "שתפו", "מצב בישול", "בתיאבון": מדלגים. "תגובות", "מתכונים נוספים": עוצרים.
 *  9. אחרי הפרטים שבסוף (זמנים, קושי, קישור): שורות לא מוכרות (שם הכותב וכו') לא נכנסות.
 * 10. קישור (http) בכל מקום: קישור למקור, ולא טקסט.
 * 11. שם: השורה הראשונה. אם היא תיאור ארוך: השם נגזר מתחילתו ("סלט מטבוחה של עגבניות..." → "סלט מטבוחה").
 * 12. מצרכים בשורה אחת מופרדים בפסיקים ("כפית פפריקה, כפית כמון, מלח"): כל אחד בנפרד.
 * 13. בלי כותרות בכלל: שורה קצרה או שמתחילה בכמות = מצרך; שורה ארוכה = שלב.
 * 14. פתיח של צ'אט ("הנה מתכון...", "בשמחה!", שורה שנגמרת בנקודתיים לפני הכותרות): לא נכנס.
 * 15. שם עם מקף ("פיצה Ooni – מתכון לבצק נפוליטני"): השם לפני המקף, והשאר תיאור. "מתכון ל..." בתחילת השם יורד.
 * 16. כותרת חלק מוכרת עם טקסט אחריה ("הכנה לפני חלוקה: ...") היא שלב, לא כותרת. כותרת עם תוכן רק במילה המדויקת.
 */
const LEVELS = {'קל': 'קל', 'קלה': 'קל', 'פשוט': 'קל', 'פשוטה': 'קל', 'easy': 'קל', 'בינוני': 'בינוני', 'בינונית': 'בינוני', 'medium': 'בינוני',
  'מאתגר': 'מאתגר', 'מאתגרת': 'מאתגר', 'קשה': 'מאתגר', 'מורכב': 'מאתגר', 'מורכבת': 'מאתגר', 'hard': 'מאתגר'};
const RX = {
  junkMark: /[\u{1F000}-\u{1FAFF}\u{2600}-\u{27BF}\u{2B00}-\u{2BFF}\u{2300}-\u{23FF}\u{2190}-\u{21FF}\u{25A0}-\u{25FF}️​-‏‪-‮*_#~`>|]/gu,
  // מספור "1." ולא מספר עשרוני "1.5"
  bullet: /^(?:(?:[-–—•●▪▫◦·✓✔☐☑□■◆○*+]\s*)?\[[ xX✓✔]?\]|[-–—•●▪▫◦·✓✔☐☑□■◆○*+]|\d{1,2}\s*[.)](?![\d/])|\d{1,2}\s+[-–—](?=\s)|\(\d{1,2}\)|[א-י]\s*[.)](?=\s)|שלב\s*\d+\s*[:.)-]?|שלב\s+(?:ראשון|שני|שלישי|רביעי|חמישי|שישי|שביעי|שמיני|תשיעי|עשירי|אחרון|אחרונה)\s*[:.)-]?)\s*/,
  numbered: /^(?:\d{1,2}\s*[.)](?![\d/])|\d{1,2}\s+[-–—]\s|\(\d{1,2}\)|שלב\s*\d+|שלב\s+(?:ראשון|שני|שלישי|רביעי|חמישי|שישי|שביעי|שמיני|תשיעי|עשירי|אחרון|אחרונה))/,
  numOnly: /^(?:\d{1,2}\s*[.)]?|שלב\s*\d+\s*[:.]?)$/,
  ing: /^(?:רשימת\s+)?ה?(מצרכים|מרכיבים|רכיבים|חומרים|מה צריך|ingredients)(?:\s.{0,25})?$/i,
  steps: /^(?:אופן\s+ה?הכנה|ה?הוראות(?:\s+ה?הכנה)?|ה?הכנה|ה?שלבים|שלבי\s+ה?הכנה|דרך\s+ה?הכנה|כך\s+מכינים|איך\s+מכינים|instructions|directions|method|preparation)(?:\s.{0,20})?$/i,
  notes: /^(?:הערות|הערה|טיפים|טיפ|טיפים והערות|הערות וטיפים|(?:ערך|ערכים)\s+תזונתי(?:ים)?(?:\s.{0,20})?|notes?|tips?)$/i,
  junk: /^(?:דף\s+הבית\b.*|.*\s>\s.*\s>\s.*|פורסם\s.*|הדפס(?:ה)?\s+(?:ה?מתכון)|שתפו\s+ב.*|שמור(?:ו)?\s+ל.*|הדפסה|הדפס|שתפו|שתף|שיתוף|שמור|שמרו|שמירה|לייק|אהבתי|מצב בישול|הוספה לרשימה|הוספה לקניות|דירוג|פרסומת|בתיאבון.*|לחצו כאן.*|קראו עוד.*|print|share|save|jump to recipe)$/i,
  rating: /[★☆⭐]|^\d(?:\.\d)?\s*\(\d+\s*(?:דירוגים|ratings?)\)/,
  stop: /^(?:כל\s+הזכויות|הצטרפו|הירשמו|תגובות|מתכונים נוספים|מתכונים דומים|עוד מתכונים|אולי יעניין|הירשמו|comments|related)/i,
  intro: /^(?:הנה|להלן|בשמחה|כמובן|בטח|אשמח|הכנתי|זה ה?מתכון|קיבלת|מצרף|מצורף|here is|here's|sure)(?=[\s,!.:]|$)|שצירפת|ששלחת|מהתמונות|מהתמונה/i,
  secExact: /^(?:ה?מצרכים|ה?מרכיבים|רכיבים|חומרים|ingredients|אופן\s+ה?הכנה|ה?הוראות(?:\s+ה?הכנה)?|שלבי\s+ה?הכנה|ה?שלבים|instructions|directions|method|ה?הכנה|הערות|הערה|טיפים|טיפ|(?:ערך|ערכים)\s+תזונתי(?:ים)?(?:\s.{0,20})?|notes?|tips?)$/i,
  // סוף של צ'אט: "בתיאבון!", "רוצה גרסה טבעונית?" — מכאן לא נכנס כלום
  outro: /^(?:בתיאבון|תהנו|תיהנו|שיהיה\s+טעים|רוצה|רוצים|תרצה|תרצי|תרצו|אם\s+תרצ|אשמח\s+ל|מקווה|בהצלחה|לבריאות|enjoy|bon appetit|let me know|would you like)/i,
};
const META = [[/^(?:זמן\s+ה?הכנה|זמן\s+עבודה|prep\s*time)$/i, 'prep'], [/^(?:זמן\s+ה?(?:אפייה|בישול)|cook\s*time|bake\s*time)$/i, 'cook'],
  [/^(?:זמן\s+כולל(?:\s+להכנה)?|סה["״]?כ\s+זמן|זמן|total\s*time)$/i, 'total'], [/^(?:רמת\s+ה?קושי|דרגת\s+קושי|קושי|difficulty)$/i, 'level'],
  [/^(?:מספר\s+מנות|מנות|כמות|תפוקה|סועדים|servings|yield)$/i, 'servings'], [/^(?:קישור\s+למקור|מקור|לינק|קישור|source)$/i, 'source'],
  [/^(?:מאת|כותב|נכתב\s+ע.*|צילום|סגנון|כשרות|מטבח|קטגוריה|תגיות|author)$/i, 'skip']];
const QTY_START = new RegExp(`^(?:[\\d½¼¾⅛⅓⅔]|(?:${UNITS})(?=\\s))`);
function parseRaw(text){
  const r = {title: '', desc: '', ingredients: [], steps: [], notes: '', prep: '', cook: '', total: '', level: '', servings: '', source: ''};
  const notes = [], before = [], seen = new Set();
  let part = null, field = null, numbered = false, joinNext = false, introTitle = '';
  const key = l => l.replace(RX.junkMark, '').replace(/[:：\-–—.]+\s*$/, '').replace(/\s+/g, ' ').trim();
  const setMeta = (f, v) => {
    v = v.trim();
    if(!v || f === 'skip') return;
    if(f === 'level') r.level = LEVELS[key(v).toLowerCase()] || r.level;
    else if(f === 'source'){ const u = /https?:\/\/\S+/.exec(v); if(u) r.source = u[0]; }
    else r[f] = key(v).slice(0, 30);
  };
  const isSub = l => /[:：]$/.test(l) && key(l).length <= 25 && !/\d/.test(l);
  // טבלה (| מצרך | כמות |): כל שורה = "כמות מצרך". שורה עם כמה פרטים ("זמן הכנה: 20 דקות | מנות: 4"): כל אחד בנפרד
  const lines = [];
  // Markdown מצ'אט: "1\." ו-"\*" הם תווים מוגנים. מורידים את הלוכסן לפני הכול
  for(let l of String(text || '').replace(/\\([.\-*_#()\[\]!>+`~|{}])/g, '$1').split(/\r?\n/)){
    l = l.replace(/\*\*|__/g, '').trim();
    if(/^\|.*\|$/.test(l)){
      const cells = l.slice(1, -1).split('|').map(x => x.trim());
      if(cells.every(x => /^:?-{2,}:?$/.test(x) || !x)) continue;
      if(cells.some(x => /^(?:רכיב|מצרך|מרכיב|כמות|ingredient|amount|quantity)$/i.test(x))) continue;
      const q = cells.findIndex((x, i) => i && QTY_START.test(x));
      lines.push(q > 0 ? (cells[q].includes(cells[0]) ? cells[q] : [cells[q], ...cells.filter((x, i) => i !== q)].filter(Boolean).join(' ')) : cells.filter(Boolean).join(' '));
    }else if(/\s\|\s/.test(l)) lines.push(...l.split(/\s\|\s/));
    else lines.push(l);
  }
  for(let raw of lines){
    raw = raw.replace(/\s+/g, ' ').trim();
    if(!raw) continue;
    // "מתאים ל-6 מנות", "ל-4 סועדים"
    const sv = /^[*_]*(?:מתאים\s+)?ל-?\s*(\d+(?:-\d+)?)\s+(?:מנות|סועדים|אנשים)[*_]*$/.exec(raw);
    if(sv){ r.servings = sv[1]; continue; }
    // 10. קישור
    const url = /https?:\/\/\S+/.exec(raw);
    if(url){ if(!r.source) r.source = url[0]; raw = raw.replace(url[0], '').trim(); if(!key(raw)) continue; }
    const k = key(raw);
    if(!k) continue;
    // 8. אתרים ואפליקציות
    if(RX.stop.test(k)) break;
    if(RX.outro.test(k) && (r.ingredients.length || r.steps.length)) break;
    if(RX.junk.test(k) || RX.rating.test(raw) || /\s>\s.*\s>\s/.test(raw) || /^\d{1,2}[./ ](?:\d{1,2}|[א-ת]+)[./ ]\d{2,4}$/.test(k)) continue;   // פירורי לחם של אתר, תאריך
    // 4. פרטים (שורה אחת או שתיים)
    const mm = /^([^:：]{2,24})[:：]\s*(.*)$/.exec(raw);
    const head = key(mm ? mm[1] : raw), rest = mm ? key(mm[2]) ? mm[2].trim() : '' : '';   // "*הכנה:*": הכוכבית אחרי הנקודתיים היא לא תוכן
    const meta = META.find(([re]) => re.test(head));
    if(meta && (mm || raw.length < 30)){
      if(rest) setMeta(meta[1], rest); else field = meta[1];
      if(r.steps.length || r.ingredients.length) part = 'tail';   // 9. פרטים בסוף: מה שאחריהם לא נכנס
      continue;
    }
    if(field){ const f = field; field = null; if(raw.length <= 40){ setMeta(f, raw); continue; } }
    // 2-3. כותרות חלקים
    let sec = RX.ing.test(head) ? 'ing' : RX.steps.test(head) ? 'steps' : RX.notes.test(head) ? 'notes' : null;
    if(sec && rest && !RX.secExact.test(head)) sec = null;   // 16. "הכנה לפני חלוקה: ..." הוא שלב
    if(sec && head.length <= 35){
      part = sec; numbered = false; joinNext = false;
      if(rest) raw = rest; else continue;
    }else if(part === 'tail') continue;
    else if(!part && before.length && isSub(raw) && !RX.intro.test(key(raw))) part = 'ing';   // "לבסיס:" אחרי השם, בלי כותרת "מצרכים"
    if(seen.has(raw)) continue;   // 1. שורה כפולה
    seen.add(raw);
    if(part === 'ing'){
      if(isSub(raw)){ r.ingredients.push(key(raw) + ':'); continue; }
      const c = raw.replace(RX.bullet, '').replace(RX.junkMark, '').trim();
      if(!c) continue;
      const pieces = c.split(/\s*,\s*/);
      // 12. כמה מצרכים בשורה אחת
      if(pieces.length >= 3 && pieces.every(x => x && x.length <= 25)) r.ingredients.push(...pieces);
      else r.ingredients.push(c);
    }else if(part === 'steps'){
      if(RX.numOnly.test(key(raw)) || RX.numOnly.test(raw)){ joinNext = true; numbered = true; continue; }   // 6. "1." לבד
      if(isSub(raw)){ r.steps.push(key(raw) + ':'); continue; }
      const isNum = RX.numbered.test(raw);
      const c = raw.replace(RX.bullet, '').replace(RX.junkMark, '').trim();
      if(!c || isDurationOnly(c)) continue;   // 7.
      if(isNum) numbered = true;
      const prev = r.steps[r.steps.length - 1];
      if(!joinNext && !isNum && numbered && prev && !/:$/.test(prev)) r.steps[r.steps.length - 1] = prev + ' ' + c;   // 6. המשך
      else r.steps.push(c);
      joinNext = false;
    }else if(part === 'notes'){
      const c = raw.replace(RX.bullet, '').replace(RX.junkMark, '').trim();
      if(c) notes.push(c);
    }else{
      const c = raw.replace(RX.junkMark, '').replace(/\s+/g, ' ').trim();
      // 14. פתיח של צ'אט לפני הכותרות
      if(c && RX.intro.test(c) && !introTitle){ const m = /מתכון\s+(?:ל|של\s+)(?=[א-ת])(.{3,40}?)[:.!]*$/.exec(c); if(m) introTitle = m[1].trim(); }
      if(c && !(RX.intro.test(c) || (/[:：]$/.test(c) && c.length > 30 && !r.ingredients.length && !r.steps.length))) before.push(c);
    }
  }
  // 17. ניקוי סופי: תווים מיוחדים בהתחלה ובסוף ("; " "." בסוף מצרך, ":" שנשאר), שאלות של צ'אט, ופסקה אחת ארוכה → משפטים
  const trimEdge = x => x.replace(/^[\s\-–—•·*:;,.>|]+/, '').replace(/[\s;,*|>]+$/, '').trim();
  r.ingredients = r.ingredients.map(x => /:$/.test(x) ? x : trimEdge(x).replace(/(?<!\d)\.$/, '').trim()).filter(Boolean);
  r.steps = r.steps.map(x => /:$/.test(x) ? x : trimEdge(x)).filter(x => x && !/\?$/.test(x));
  if(!numbered && r.steps.length <= 2 && r.steps.some(x => x.length > 160))
    r.steps = r.steps.flatMap(x => x.length > 160 ? x.split(/(?<=[.!])\s+(?=[א-תA-Za-z])/).map(y => y.trim()).filter(Boolean) : [x]);
  for(let i = notes.length - 1; i >= 0; i--) if(/\?$/.test(notes[i])) notes.splice(i, 1);
  r.notes = notes.map(trimEdge).filter(Boolean).join('\n');
  // 13. בלי כותרות בכלל
  if(!r.ingredients.length && !r.steps.length && before.length > 1){
    const [first, ...others] = before;
    before.length = 0; before.push(first);
    for(const l of others){
      const c = l.replace(RX.bullet, '').trim();
      (QTY_START.test(c) || (c.length <= 30 && !/[.!]$/.test(c)) ? r.ingredients : r.steps).push(c);
    }
  }
  if(!before.length && introTitle) before.push(introTitle);   // "הנה מתכון לעוף בתנור:" ואין שם אחר
  // 15. שם עם מקף: לפני המקף שם, אחריו תיאור
  if(before.length){
    const dash = before[0].split(/\s[–—-]\s/);
    if(dash.length > 1 && dash[0].length <= 40){ before[0] = dash[0].trim(); before.splice(1, 0, dash.slice(1).join(' – ').trim()); }
    before[0] = before[0].replace(/^מתכון\s+(?:ל|של\s+)?(?=[א-ת])/, '').trim();
  }
  // 11. שם ותיאור
  if(before.length && before[0].length <= 45 && !/[.!]$/.test(before[0])){ r.title = before.shift(); r.desc = before.join(' '); }
  else if(before.length){
    r.desc = before.join(' ');
    r.title = before[0].split(/ של | עם | ש(?=[א-ת]+ )|,|\.| - | – /)[0].split(' ').slice(0, 4).join(' ').trim();
  }
  return r;
}
/* ---------- מתכון ממסמך ---------- */
/** טקסט מ-word/document.xml של קובץ docx: פסקה = שורה, טאב = רווח, רשימה ממוספרת/תבליטים = "- ". */
function docxText(xml){
  const dec = t => t.replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"').replace(/&apos;/g, "'").replace(/&amp;/g, '&');
  const out = [];
  for(const p of String(xml || '').split(/<\/w:p>/)){
    let line = '';
    for(const m of p.matchAll(/<w:t(?:\s[^>]*)?>([^<]*)<\/w:t>|<w:tab\/>|<w:br\/>|<w:tc>/g)) line += m[1] != null ? dec(m[1]) : m[0] === '<w:tc>' ? ' | ' : m[0] === '<w:br/>' ? '\n' : ' ';
    line = line.replace(/^\s*\|\s*/, '');
    if(/<w:numPr>/.test(p) && line.trim()) line = '- ' + line.trim();
    out.push(line.replace(/[ \t]+/g, ' ').trim());
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim();
}
/** שורות מטקסט של PDF (pdf.js): פריטים לפי גובה (y), מימין לשמאל בעברית. */
function pdfLines(items){
  const rows = [];
  for(const it of items || []){
    if(!it.str || !it.str.trim()) continue;
    const y = Math.round(it.y), row = rows.find(r => Math.abs(r.y - y) <= 3);
    if(row) row.items.push(it); else rows.push({y, items: [it]});
  }
  rows.sort((a, b) => b.y - a.y);
  return rows.map(r => { const rtl = r.items.some(x => /[א-ת]/.test(x.str));
    return r.items.sort((a, b) => rtl ? b.x - a.x : a.x - b.x).map(x => x.str).join(' ').replace(/\s+/g, ' ').trim(); }).join('\n');
}

/** ערך ריק בפועל: "", "—", "אין", "לא צוין". כותרת משנה שאין אחריה כלום יורדת */
const blank = v => !String(v ?? '').replace(/[\s\-–—_.:*]/g, '') || /^(אין|לא צוין|לא ידוע|ללא|n\/?a|none)$/i.test(String(v).trim());
const isSub = x => /[:：]\s*$/.test(typeof x === 'string' ? x : x && x.name || '') && String(typeof x === 'string' ? x : x.name).length <= 60;
const dropEmptySubs = list => (list || []).filter(x => !blank(typeof x === 'string' ? x : x && x.name)).filter((x, i, a) => !isSub(x) || (a[i + 1] !== undefined && !isSub(a[i + 1])));
/** מתכון מובנה מדף של אתר (schema.org/Recipe). nodes: האובייקטים מתוך ld+json. txt: מוריד תגיות (מהדף, DOMParser) */
function recipeFromLd(nodes, txt) {
  txt = txt || (x => String(x || '').replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim());
  const all = [].concat(nodes || []).flatMap(x => [x, ...[].concat(x && x['@graph'] || [])]), r = all.find(x => x && [].concat(x['@type']).includes('Recipe')); if (!r) return null;
  const steps = [], walk = s => { if (!s) return; if (typeof s === 'string') { steps.push(...txt(s).split(/\n+/)); return; } if (Array.isArray(s)) { s.forEach(walk); return; }
    if (s['@type'] === 'HowToSection') { if (s.name) steps.push(txt(s.name).replace(/:?$/, ':')); walk(s.itemListElement); return; } if (s.text || s.name) steps.push(txt(s.text || s.name)); };
  walk(r.recipeInstructions);
  const iso = v => { const m = /^P(?:(\d+)D)?(?:T(?:(\d+)H)?(?:(\d+)M)?)?/.exec(String(v || '')); return m ? (+m[1] || 0) * 1440 + (+m[2] || 0) * 60 + (+m[3] || 0) : 0; };
  const img = [].concat(r.image || [])[0], sv = /\d+/.exec(String([].concat(r.recipeYield || '')[0])), prep = iso(r.prepTime);
  return {title: txt(r.name), desc: txt(r.description).slice(0, 200), ingredients: [].concat(r.recipeIngredient || []).map(x => parseIng(txt(x))).filter(x => x.name), steps: dropEmptySubs(steps.map(s => s.trim())),
    prep, total: iso(r.totalTime) || (iso(r.cookTime) ? prep + iso(r.cookTime) : 0), serves: sv ? +sv[0] : 0, level: 0, img: httpUrl(typeof img === 'string' ? img : img && img.url), notes: ''};
}

/** טקסט מודבק ← מתכון בשדות של הספר: {title, ingredients: [{q, unit, name, head}], steps, prep, total, serves, level, source, notes} */
function parseRecipeText(text) {
  const p = parseRaw(text), prep = toMin(p.prep), cook = toMin(p.cook), total = toMin(p.total);
  const sv = /\d+/.exec(p.servings || '');
  return {title: p.title || '', desc: p.desc || '', ingredients: dropEmptySubs(p.ingredients).map(parseIng).filter(x => x.name), steps: dropEmptySubs(p.steps),
    prep, total: total || (cook ? prep + cook : 0), serves: sv ? +sv[0] : 0, level: {'קל': 1, 'בינוני': 2, 'מאתגר': 3}[p.level] || 0,
    source: p.source || '', notes: p.notes || ''};
}
/** מצב בישול: אילו מצרכים מוזכרים בשלב, עם הכמות */
function stepIngredients(step, ings) {
  const w = stems(step);
  return (ings || []).filter(x => { if (isHead(x)) return false; const k = normIng(x.name).split(' ')[0]; return k && k.length > 1 && w.some(y => y === k || (PREFIX.test(y) && (y.slice(1) === k || y.slice(2) === k))); });
}
/** שלבים בלי כותרות משנה: "לבצק:" מצטרפת לשלב שאחריה (group) */
function cookSteps(steps) {
  const out = []; let group = '';
  for (const s of steps || []) { const t = String(s || '').trim(); if (!t) continue; if (isSub(t)) group = t.replace(/[:：]$/, ''); else out.push({text: t, group}); }
  return out;
}

/* =====================================================================
   פרופיל טעם (פרופיל.json). הטלפון הוא הכותב היחיד
   ===================================================================== */
const EQUIP = ['תנור', 'מיקרוגל', 'סיר לחץ', 'סיר בישול איטי', 'נינג׳ה / אייר פרייר', 'מעבד מזון', 'מיקסר', 'בלנדר מוט', 'גריל / מנגל', 'מחבת ברזל', 'סו-ויד', 'מכונת לחם', 'טאבון'];
/** ממה מורכב הציון של מתכון. הסוכן נותן 1–10 לכל אחד מהחמישה הראשונים, והמשקלים (0–3) נקבעים בהגדרות */
const POP_MAIN = 8;
const CRITERIA = [{k: 'pop', ic: '🔥', name: 'פופולריות (לייקים, תגובות, דירוג)', def: POP_MAIN}, {k: 'taste', ic: '😋', name: 'טעם ושילוב', def: 1}, {k: 'easy', ic: '👌', name: 'קל להכין', def: 1}, {k: 'health', ic: '🥦', name: 'בריא', def: 1},
  {k: 'clear', ic: '📋', name: 'הסבר ברור', def: 0}, {k: 'cheap', ic: '🛒', name: 'מצרכים זולים וזמינים', def: 0}, {k: 'match', ic: '🎯', name: 'התאמה אליי', def: 0}];
const WEIGHTS = [[0, 'לא נחשב'], [1, 'קצת'], [2, 'רגיל'], [3, 'הרבה'], [POP_MAIN, 'העיקר']];
/** גרסת המשקלים: פרופיל ישן (לפני שהפופולריות נעשתה העיקר) מקבל את ברירת המחדל החדשה */
const W_VER = 2;
const PROFILE_DEF = {wv: W_VER, w: Object.fromEntries(CRITERIA.map(c => [c.k, c.def])), name: '', kosher: 'none', diet: [], love: [], dislike: [], never: [], spicy: 'mild', maxWeek: 40, maxWeekend: 120, maxLevel: 2,
  equip: ['תנור', 'מיקרוגל'], pantry: ['מלח', 'פלפל', 'שמן זית', 'סוכר', 'קמח', 'ביצים', 'בצל', 'שום', 'לימון', 'אורז', 'פסטה', 'רסק עגבניות'], serves: 2, cuisines: [], updatedAt: ''};
/** השדות בטופס, בסדר המסך. w: מתי בשאלון הפתיחה (מסך) */
const PROFILE_FIELDS = [
  {k: 'name', q: 'איך לקרוא לך?', type: 'text', w: 1},
  {k: 'kosher', q: 'כשרות', type: 'one', w: 2, options: [['none', 'לא משנה'], ['no-mix', 'לא מערבב בשר וחלב'], ['strict', 'כשר: בלי חזיר ופירות ים, ולא מערבב']]},
  {k: 'diet', q: 'תזונה', type: 'many', w: 3, options: [['veg', '🌱 צמחוני'], ['vegan', '🌿 טבעוני'], ['gf', '🌾 בלי גלוטן'], ['light', '🪶 קל'], ['protein', '💪 עתיר חלבון']]},
  {k: 'never', q: 'מה בשום אופן? (אלרגיות)', type: 'chips', w: 4, note: 'מתכון עם מצרך כזה לא יוצג בכלל', hints: ['בוטנים', 'אגוזים', 'שומשום', 'פירות ים', 'דגים', 'ביצים', 'מוצרי חלב', 'סויה', 'פטריות']},
  {k: 'love', q: 'מה אתם אוהבים?', type: 'chips', w: 5, hints: ['עוף', 'בקר', 'דגים', 'פסטה', 'אורז', 'תפוחי אדמה', 'בטטה', 'חצילים', 'פטריות', 'עדשים', 'חומוס', 'גבינות', 'לימון', 'שוקולד', 'טחינה', 'אבוקדו']},
  {k: 'dislike', q: 'מה לא אוהבים?', type: 'chips', w: 6, note: 'מתכון עם מצרך כזה יורד מהרשימה מיד. מסירים, והוא חוזר', hints: ['כוסברה', 'חציל', 'פטריות', 'זיתים', 'דגים', 'טופו', 'כבד', 'סלק', 'שומר', 'קינואה', 'גבינה כחולה', 'צלפים']},
  {k: 'spicy', q: 'חריף?', type: 'one', w: 6, options: [['no', 'לא'], ['mild', 'קצת'], ['yes', 'כן']]},
  {k: 'maxWeek', q: 'כמה זמן בערב רגיל?', type: 'one', w: 7, options: [[20, '20 דק׳'], [30, '30 דק׳'], [40, '40 דק׳'], [60, 'שעה']]},
  {k: 'maxWeekend', q: 'וכמה בסופ״ש?', type: 'one', w: 7, options: [[60, 'שעה'], [90, 'שעה וחצי'], [120, 'שעתיים'], [180, '3 שעות']]},
  {k: 'maxLevel', q: 'עד איזה קושי?', type: 'one', w: 7, options: [[1, 'קל'], [2, 'בינוני'], [3, 'מאתגר']]},
  {k: 'equip', q: 'איזה ציוד יש בבית?', type: 'many', w: 8, options: EQUIP.map(x => [x, x])},
  {k: 'pantry', q: 'מה תמיד יש בבית?', type: 'chips', note: 'לא נכנס לרשימת הקניות', hints: ['מלח', 'פלפל', 'שמן זית', 'שמן', 'סוכר', 'קמח', 'ביצים', 'בצל', 'שום', 'לימון', 'אורז', 'פסטה', 'רסק עגבניות', 'פפריקה', 'כמון', 'חומץ', 'סויה', 'טחינה', 'חמאה', 'חלב']},
  {k: 'serves', q: 'כמה אוכלים בדרך כלל?', type: 'num', w: 9, min: 1, max: 20},
  {k: 'cuisines', q: 'מטבחים אהובים', type: 'many', options: null},
];
const strList = v => [...new Set((Array.isArray(v) ? v : []).map(x => String(x || '').trim()).filter(Boolean))];
function profileClean(p) {
  p = p && typeof p === 'object' ? p : {};
  const o = Object.assign({}, PROFILE_DEF);
  for (const f of PROFILE_FIELDS) {
    const v = p[f.k]; if (v == null) { if (Array.isArray(o[f.k])) o[f.k] = o[f.k].slice(); continue; }
    if (f.type === 'text') o[f.k] = String(v).trim().slice(0, 40);
    else if (f.type === 'num') o[f.k] = clamp(Math.round(+v) || o[f.k], f.min, f.max);
    else if (f.type === 'one') { const hit = f.options.find(x => String(x[0]) === String(v)); if (hit) o[f.k] = hit[0]; else if (typeof f.options[0][0] === 'number' && +v > 0) o[f.k] = +v; }
    else o[f.k] = strList(v);
  }
  const w = p.wv === W_VER && p.w && typeof p.w === 'object' ? p.w : {}; o.wv = W_VER; o.w = Object.fromEntries(CRITERIA.map(c => [c.k, WEIGHTS.some(x => x[0] === w[c.k]) ? w[c.k] : c.def]));
  o.updatedAt = String(p.updatedAt || '');
  return o;
}
/** תשובה לשאלה של הסוכן שקשורה לפרופיל: q.profile = {k: 'equip', v: 'סיר לחץ'} (כן מוסיף, לא מוריד) או {k: 'maxWeek', map: {"30 דק׳": 30}} */
function applyAnswer(profile, q, text) {
  const t = q && q.profile, f = t && PROFILE_FIELDS.find(x => x.k === t.k); if (!f) return null;
  const p = profileClean(profile), s = String(text || '').trim();
  if (t.map) { if (!(s in t.map)) return null; p[f.k] = t.map[s]; return profileClean(p); }
  if (!Array.isArray(p[f.k]) || !t.v) return null;
  const yes = /^(כן|יש|בטח|נכון)/.test(s), no = /^(לא|אין)/.test(s); if (!yes && !no) return null;
  p[f.k] = p[f.k].filter(x => x !== t.v); if (yes) p[f.k].push(String(t.v));
  return p;
}
/** סיכום הפרופיל בשורות */
function profileLines(p) {
  p = profileClean(p); const f = k => PROFILE_FIELDS.find(x => x.k === k), one = k => { const o = f(k).options.find(x => x[0] === p[k]); return o ? o[1] : p[k]; };
  return [['אוהב', p.love.join(', ')], ['לא אוהב', p.dislike.join(', ')], ['בשום אופן', p.never.join(', ')],
    ['כשרות', p.kosher === 'none' ? '' : one('kosher')], ['תזונה', p.diet.map(d => catName('diet', d)).filter(Boolean).join(', ')],
    ['זמן', `ערב עד ${p.maxWeek} דק׳, סופ״ש עד ${p.maxWeekend} דק׳`], ['קושי', 'עד ' + one('maxLevel')], ['חריף', one('spicy')],
    ['ציוד', p.equip.join(', ')], ['תמיד בבית', p.pantry.join(', ')], ['סועדים', String(p.serves)],
    ['מטבחים', p.cuisines.map(c => catName('cuisine', c)).filter(Boolean).join(', ')]].filter(x => x[1]);
}

/* =====================================================================
   מתכונים: ניקוי, סינון קשיח, התאמה
   ===================================================================== */
const httpUrl = u => /^https?:\/\/\S+$/i.test(String(u || '').trim()) ? String(u).trim() : '';
/** מתכונים.json: כל שדה נבדק. ערך שלא בטבלת הקטגוריות עובר ל"אחר" (או יורד, בציר בלי "אחר") */
function recipeClean(r) {
  if (!r || !r.id || !(r.title || r.titleHe)) return null;
  const pick = (ax, v) => { const a = axisOf(ax), l = strList([].concat(v == null ? [] : v)), ok = [...new Set(l.map(x => a.cats.some(c => c.key === x && !c.auto) ? x : a.cats.some(c => c.key === 'other') ? 'other' : '').filter(Boolean))];
    return ok; };
  const n = (v, hi) => { const x = num(v); return x > 0 && x <= hi ? Math.round(x) : 0; };
  const type = pick('type', r.type);
  return {
    id: String(r.id), title: String(r.title || r.titleHe).trim(), titleHe: String(r.titleHe || r.title).trim(), img: httpUrl(r.img),
    type: type.length ? type : ['other'], sub: strList(r.sub), cuisine: pick('cuisine', r.cuisine || 'other')[0] || 'other', main: pick('main', r.main || 'other')[0] || 'other', style: STYLES.some(c => c.key === r.style) ? r.style : '',
    occasion: pick('occasion', r.occasion), diet: pick('diet', r.diet), kosher: KOSHER_NAMES[r.kosher] ? r.kosher : '',
    prep: n(r.prep, 5000), total: n(r.total, 10000), serves: n(r.serves, 100), level: [1, 2, 3].includes(+r.level) ? +r.level : 0,
    equip: strList(r.equip).filter(x => EQUIP.includes(x)), spicy: clamp(Math.round(+r.spicy) || 0, 0, 2),
    ingredients: (Array.isArray(r.ingredients) ? r.ingredients : []).map(parseIng).filter(x => x.name), steps: strListKeep(r.steps),
    source: String(r.source || '').trim(), url: httpUrl(r.url), postedAt: String(r.postedAt || '').slice(0, 10), foundAt: String(r.foundAt || ''),
    lang: r.lang === 'he' ? 'he' : r.lang === 'en' ? 'en' : '', paid: !!r.paid, fromMe: !!r.fromMe, via: String(r.via || ''), checked: r.checked !== false, agentNote: String(r.agentNote || ''),
    proof: !!r.proof, ai: aiClean(r.ai), pop: popClean(r.pop), est: strList(r.est).filter(k => ['prep', 'total', 'serves'].includes(k)), pic: /^תמונות\/[^\\?#]+\.jpg$/.test(r.pic || '') && !r.pic.includes('..') ? r.pic : '', ill: !!r.ill, imgBy: String(r.imgBy || '').slice(0, 120), imgQ: String(r.imgQ || '').slice(0, 60),
  };
}
const AI_KEYS = ['taste', 'clear', 'easy', 'health', 'cheap'];
/** הציונים של הסוכן: {taste, clear, easy, health, cheap: 1–10, why}. חסר אחד: אין ציון */
function aiClean(a) {
  if (!a || typeof a !== 'object') return null; const o = {why: String(a.why || '').trim().slice(0, 160)};
  for (const k of AI_KEYS) { const v = num(a[k]); if (!(v >= 1 && v <= 10)) return null; o[k] = Math.round(v); } return o;
}
/** נתוני פופולריות אמיתיים מהמקור: צפיות, לייקים, דירוג (מתוך 5) ומספר המדרגים. אין נתון: null */
function popClean(p) {
  if (!p || typeof p !== 'object') return null; const o = {}, n = (k, hi) => { const v = num(p[k]); if (v > 0 && v <= hi) o[k] = v; };
  n('views', 1e11); n('likes', 1e10); n('comments', 1e10); n('rating', 5); n('votes', 1e9); return o.views || o.likes || o.comments || o.rating ? o : null;
}
/** 1–10, לפי כמה אנשים הגיבו למתכון. 0 = אין נתון. רשתות: לייקים + 3 לכל תגובה (או צפיות/20). אתרים: כל מדרג שווה 20 לייקים,
    והדירוג עצמו מוסיף או מוריד. מעט מדרגים מתקרבים לממוצע (3.8), כדי ש-5 מ-12 אנשים לא יעקוף מתכון עם אלפי לייקים */
function popScore(r) {
  const p = r.pop; if (!p) return 0; const log = n => 2 * Math.log10(Math.max(n, 1)), l = [];
  const social = Math.max((p.likes || 0) + 3 * (p.comments || 0), (p.views || 0) / 20); if (social) l.push(log(social));
  if (p.rating) { const v = p.votes || 1; l.push(log(v * 20) + 1.5 * ((p.rating * v + 3.8 * 50) / (v + 50) - 4)); }
  return l.length ? clamp(Math.max(...l), 1, 10) : 0;
}
/** hot = פופולרי (בערך 3,000 לייקים, או 130 מדרגים עם דירוג טוב), low = פחות, na = אין נתון */
function popOf(r) { const s = popScore(r); return !s ? 'na' : s >= 6.95 ? 'hot' : 'low'; }
const bigNum = n => n >= 1e6 ? +(n / 1e6).toFixed(1) + 'M' : n >= 1e4 ? Math.round(n / 1e3) + 'K' : n >= 1e3 ? +(n / 1e3).toFixed(1) + 'K' : String(n);
const popText = r => { const p = r.pop; return !p ? '' : [p.rating && `★ ${p.rating}${p.votes ? ` (${bigNum(p.votes)})` : ''}`, p.likes && bigNum(p.likes) + ' לייקים', p.comments && bigNum(p.comments) + ' תגובות', p.views && bigNum(p.views) + ' צפיות'].filter(Boolean).join(' · '); };
/** מתכון לא ברור או לא טוב לא נכנס למאגר, ואם כבר נכנס לא מוצג */
const MIN_AI = 5, goodEnough = r => !r.ai || (r.ai.clear >= MIN_AI && r.ai.taste >= MIN_AI);
/** ציון 1–10 (ספרה אחת אחרי הנקודה) לפי המשקלים שלי, בעיקר פופולריות. 0 = הסוכן עוד לא נתן ציון. בלי נתוני פופולריות: נחשב נמוך, כדי שלא יעקוף מתכון שאנשים אהבו */
const POP_UNKNOWN = 4;
function recipeScore(r, profile, match) {
  if (!r.ai) return 0; const w = (profile || PROFILE_DEF).w || PROFILE_DEF.w, v = Object.assign({}, r.ai, {pop: popScore(r) || POP_UNKNOWN, match: match > 0 ? match / 10 : 0}); let s = 0, n = 0;
  for (const c of CRITERIA) if (w[c.k] > 0 && v[c.k] > 0) { s += v[c.k] * w[c.k]; n += w[c.k]; }
  return n ? Math.round(s / n * 10) / 10 : 0;
}
/** זמן או מנות, עם "כ-" כשהסוכן העריך (במקור לא כתוב) */
const about = (r, k, t) => t ? ((r.est || []).includes(k) ? 'כ-' : '') + t : '';
const strListKeep = v => (Array.isArray(v) ? v : []).map(x => String(x || '').trim()).filter(Boolean);
function recipesClean(raw) {
  const m = new Map();
  for (const x of raw && Array.isArray(raw.items) ? raw.items : []) { const r = recipeClean(x); if (r && !x.deleted) m.set(r.id, r); }
  return {v: 1, run: raw && raw.run && typeof raw.run === 'object' ? raw.run : null, items: [...m.values()]};
}
const titleOf = r => r.titleHe || r.title || '';
/** תיקון קטגוריות שלי גובר על הסוכן, גם אחרי ריצות */
function applyCatFix(r, notes) {
  let f = null;
  for (const n of live(notes)) if (n.kind === 'catfix' && n.recipeId === r.id && (!f || (n.updatedAt || '') > (f.updatedAt || ''))) f = n;
  if (!f) return r;
  const o = Object.assign({}, r);
  for (const k of ['type', 'sub', 'occasion', 'diet']) if (Array.isArray(f[k])) o[k] = f[k].slice();
  for (const k of ['cuisine', 'main', 'style']) if (f[k]) o[k] = f[k];
  if (!o.type.length) o.type = r.type;
  return o;
}

const ingNames = r => (r.ingredients || []).filter(x => !isHead(x)).map(x => String(x.name));
const GLUTEN = ['קמח', 'פסטה', 'ספגטי', 'לחם', 'פירורי לחם', 'בורגול', 'קוסקוס', 'סויה', 'אטריות', 'פתיתים', 'סולת', 'פיתה', 'חיטה', 'שעורה', 'כוסמין', 'לזניה', 'פנה', 'בצק עלים', 'בצק פילו', 'גריסים', 'נודלס', 'פריקה', 'שיפון', 'פנקו'];
const GF_OK = /ללא גלוטן|בלי גלוטן|נטול גלוטן|קמח (?:תירס|אורז|שקדים|חומוס|כוסמת|טפיוקה|תפוחי אדמה|תפו|קוקוס|עדשים|קינואה)|(?:אטריות|נודלס) אורז|תמרי|(?:פולי|חלב|שמן|קרם) סויה|סויה (?:ללא|בלי)/;
const VEGAN_NO = ['ביצה', 'ביצים', 'חלמון', 'חלבון ביצה', 'חלב', 'גבינה', 'גבינת', 'חמאה', 'שמנת', 'דבש', 'יוגורט', 'פרמזן', 'מוצרלה', 'פטה', 'ריקוטה', 'קוטג׳', 'מסקרפונה', 'לבנה'];
const VEGAN_OK = /טבעוני|(?:חלב|קרם|שמנת) (?:קוקוס|שקדים|סויה|שיבולת|אורז|קשיו)|חמאת (?:בוטנים|שקדים|קשיו|קקאו|אגוזים)/;
const MEATS = ['chicken', 'beef', 'fish'];
/** סינון קשיח: false = המתכון לא מוצג בכלל. (מתכון בספר תמיד מוצג: הבדיקה הזו לא רצה עליו) */
function hardFilter(r, profile, keepDisliked) {
  const p = profile || PROFILE_DEF, d = p.diet || [], names = ingNames(r);
  if (r.paid || (!keepDisliked && !goodEnough(r))) return false;
  if ((p.never || []).some(x => names.some(n => ingMatch(x, n)))) return false;
  if (!keepDisliked && (p.dislike || []).some(x => names.some(n => ingMatch(x, n)))) return false;
  if (p.kosher === 'no-mix' && r.kosher === 'mixed') return false;
  if (p.kosher === 'strict' && (r.kosher === 'mixed' || r.kosher === 'treif')) return false;
  if ((d.includes('veg') || d.includes('vegan')) && (r.kosher === 'meat' || r.kosher === 'treif' || MEATS.includes(r.main))) return false;
  if (d.includes('vegan') && (r.kosher === 'dairy' || r.kosher === 'mixed' || ['egg', 'cheese'].includes(r.main) || names.some(n => !VEGAN_OK.test(n) && VEGAN_NO.some(x => ingMatch(x, n))))) return false;
  if (d.includes('gf') && !(r.diet || []).includes('gf') && names.some(n => !GF_OK.test(n) && GLUTEN.some(x => ingMatch(x, n)))) return false;
  return true;
}

const REASONS = [
  {k: 'similar', ic: '📗', name: 'יש לי דומה'}, {k: 'ing', ic: '🥩', name: 'מצרך שלא אוהב'}, {k: 'long', ic: '⏳', name: 'ארוך מדי'}, {k: 'complex', ic: '🧪', name: 'מסובך'},
  {k: 'equip', ic: '🍳', name: 'אין ציוד'}, {k: 'diet', ic: '🚫', name: 'לא כשר / לא בתזונה'}, {k: 'paid', ic: '💳', name: 'בתשלום'}, {k: 'meh', ic: '😐', name: 'סתם לא מושך'},
];
/** מה לומדים מהבחירות: לכל קטגוריה ולכל מקור, ‎−10 עד ‎+10. loved: קטגוריות שיש בהן ⭐ בספר */
const RATE_N = r => r >= 9 ? 3 : r >= 7 ? 2 : r >= 5 ? 0 : r >= 3 ? -2 : -3;
function learnFrom(decisions, book, recipes) {
  const by = new Map((recipes || []).map(r => [r.id, r])), cat = {}, src = {}, main = {}, loved = {}, up = (o, k, n) => { if (k && k !== 'other') o[k] = (o[k] || 0) + n; };
  const add = (r, n, own) => { if (!r) return; up(cat, (r.type || [])[0], n); up(src, r.source, n); if (own) up(main, r.main, n * 2); };
  for (const d of live(decisions)) { if (d.act === 'try') add(by.get(d.id), 2); else if (d.act === 'no' && d.reason === 'סתם לא מושך') add(by.get(d.id), -1); }
  for (const b of live(book)) { const r = bookRecipe(b, by), good = b.fav || b.rate >= 9 || (!b.rate && b.status === 'love');
    if (b.rate) add(r, RATE_N(b.rate), true); else if (b.status === 'love') add(r, 3); else if (b.status === 'fail') add(r, -3); if (b.fav) add(r, 2, true);
    if (good) for (const t of r.type || []) loved[t] = true; }
  for (const o of [cat, src, main]) for (const k in o) o[k] = clamp(o[k], -10, 10);
  return {cat, src, main, loved};
}
const missingEquip = (r, p) => (p.equip || []).length ? (r.equip || []).filter(e => !p.equip.includes(e)) : [];
/** אחוז התאמה: {score, why, missing}. מתחילים מ-60. הטבלה באפיון, סעיף 17.1 */
function matchScore(r, profile, learn) {
  const p = profile || PROFILE_DEF, L = learn || {cat: {}, src: {}, loved: {}}, why = [], miss = []; let s = 60, love = 0;
  const yes = (n, t) => { s += n; why.push([Math.abs(n), t]); }, no = (n, t) => { s += n; miss.push([Math.abs(n), t]); };
  const ings = (r.ingredients || []).filter(x => !isHead(x)), mains = ings.filter(x => x.main);
  for (const x of mains) { const hit = (p.love || []).find(l => ingMatch(l, x.name)); if (!hit) continue; const n = Math.min(8, 24 - love); love += n; if (n) yes(n, `${ingName(x.name)}, אוהב`); }
  if ((p.cuisines || []).includes(r.cuisine)) yes(6, `מטבח ${catName('cuisine', r.cuisine)}`);
  for (const x of ings) if ((p.dislike || []).some(l => ingMatch(l, x.name))) no(x.main ? -25 : -15, `${ingName(x.name)}, לא אוהב`);
  if (r.total > 0) {
    if (r.total <= p.maxWeek) yes(10, `${r.total} דק׳`);
    else if (r.total <= p.maxWeekend) no(0, `${r.total} דק׳, לסופ״ש`);
    else no(-15, `ארוך: ${r.total} דק׳`);
  }
  if (r.level > 0) { if (r.level > p.maxLevel) no(-10, 'מאתגר'); else if (r.level === 1) yes(5, 'קל'); else s += 5; }
  const eq = missingEquip(r, p); if (eq.length) no(-20, `צריך ${eq.join(', ')}`);
  if (p.spicy === 'no') { if (r.spicy === 2) no(-20, 'חריף'); else if (r.spicy === 1) s -= 8; }
  if (mains.length) { const buy = mains.filter(x => !inPantry(p.pantry, x.name)).length; if (buy <= 2) yes(5, 'רוב המצרכים בבית'); else if (buy >= 5) no(-5, `${buy} מצרכים לקנות`); }
  const c = L.cat[(r.type || [])[0]] || 0; if (c >= 5) yes(c, `אהבת ${catName('type', r.type[0])}`); else s += c;
  s += L.src[r.source] || 0;
  const mn = (L.main || {})[r.main] || 0; if (mn >= 5) yes(mn, `${catName('main', r.main)}: נתת ציון גבוה`); else s += mn;
  if ((r.type || []).some(t => (L.loved || {})[t])) s += 4;
  const top = l => l.map((x, i) => [x[0], i, x[1]]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, 3).map(x => x[2]);
  const score = clamp(Math.round(s), 0, 100); return {score, pts: recipeScore(r, p, score), why: top(why), missing: top(miss)};
}
const MATCH_BANDS = [{min: 85, k: 'm85', color: '#166534', name: '85 ומעלה'}, {min: 70, k: 'm70', color: '#0F766E', name: '70–84'}, {min: 55, k: 'm55', color: '#B45309', name: '55–69'}, {min: 0, k: 'm0', color: '#78716C', name: 'מתחת ל-55'}];
const matchBand = s => MATCH_BANDS.find(b => (+s || 0) >= b.min) || MATCH_BANDS[3];
const matchColor = s => matchBand(s).color;

/* ---------- דומה ---------- */
const TITLE_STOP = new Set(stems('של עם ב מתכון מתכונים ל את הכי טעים טעימה קל קלה מהיר מהירה פשוט פשוטה מושלם מושלמת ביתי ביתית הטוב הטובה ביותר מעולה'));
const _nt = new Map();
function normTitle(r) {
  const t = typeof r === 'string' ? r : titleOf(r || {}); let v = _nt.get(t);
  if (v == null) { v = words(t).map(w => stem(w.length > 3 && /^[הו]/.test(w) ? w.slice(1) : w)).filter(w => !TITLE_STOP.has(w)).sort().join(' '); if (_nt.size > 20000) _nt.clear(); _nt.set(t, v); }
  return v;
}
const mainSet = r => new Set((r.ingredients || []).filter(x => x.main && !isHead(x)).map(x => normIng(x.name)).filter(Boolean));
function isSimilar(a, b) {
  const x = normTitle(a), y = normTitle(b); if (x && x === y) return true;
  const A = mainSet(a), B = mainSet(b); if (!A.size || !B.size || !(a.type || [])[0] || a.type[0] !== (b.type || [])[0]) return false;
  let n = 0; for (const k of A) if (B.has(k)) n++;
  return n / (A.size + B.size - n) >= .7;
}
/** אזהרה בהקלדת שם: אותו שם, או שם שמכיל את השני (לפחות 2 מילים) */
function similarTitle(a, b) {
  const x = normTitle(a), y = normTitle(b); if (!x || !y) return false; if (x === y) return true;
  const X = x.split(' '), Y = y.split(' '), [s, l] = X.length <= Y.length ? [X, Y] : [Y, X];
  return s.length >= 2 && s.every(w => l.includes(w));
}
const findSimilar = (title, book, byId, skipId) => live(book).map(b => ({b, r: bookRecipe(b, byId)})).find(x => x.b.id !== skipId && similarTitle(title, x.r)) || null;

const CLASSES = [
  {k: 'similar', ic: '📗', name: 'דומה למשהו שכבר בספר', short: 'דומה'},
  {k: 'equip', ic: '🍳', name: 'דורש ציוד שאין לי', short: 'ציוד'},
  {k: 'long', ic: '⏳', name: 'ארוך מדי', short: 'ארוך'},
];
/** סיווג של מתכון שמחכה: הראשון שמתאים. ctx: {profile, bookList: [מתכונים מלאים מהספר]} */
function recipeClass(r, ctx) {
  const p = ctx.profile || PROFILE_DEF;
  if ((ctx.bookList || []).some(b => isSimilar(r, b))) return 'similar';
  if (missingEquip(r, p).length) return 'equip';
  if (r.total > p.maxWeekend) return 'long';
  return '';
}

/* =====================================================================
   החלטות והחפיסה
   ===================================================================== */
const ACTS = {try: {ic: '✓', name: 'לספר שלי'}, no: {ic: '✕', name: 'לא בשבילי'}, skip: {ic: '⏭', name: 'דילוג'}, save: {ic: '🔖', name: 'שמור'}, open: {ic: '🔗', name: 'נפתח'}};
const decisionOf = (decisions, id) => live(decisions).find(d => d.id === id) || null;
const decMap = decisions => new Map(live(decisions).map(d => [d.id, d]));
/** החלטה חדשה + רשומת ביטול (לערימה) */
function decide(decisions, id, act, extra, at) {
  const prev = decisionOf(decisions, id);
  return {rec: stamp(Object.assign({id, act, at: nowIso(at), deleted: false}, extra || {}), at), undo: {id, prev: prev ? Object.assign({}, prev) : null, act, at: nowIso(at)}};
}
function undoRec(u, at) { return !u ? null : u.prev ? stamp(Object.assign({}, u.prev, {deleted: false}), at) : stamp({id: u.id, act: u.act, deleted: true}, at); }
const WHENS = [{k: 'now', name: '⚡ הערב'}, {k: 'weekend', name: 'סופ״ש'}, {k: 'guests', name: 'אירוח'}, {k: 'all', name: 'הכול'}];
function whenOk(r, when, p) {
  if (when === 'now') return r.total > 0 && r.total <= p.maxWeek;
  if (when === 'weekend') return r.total > 0 && r.total <= p.maxWeekend;
  if (when === 'guests') return (r.occasion || []).some(o => o === 'guests' || o === 'friday');
  return true;
}
/** כל מה שלא הוחלט עליו (וגם השמורים), עם אחוז וסיווג. זה הבסיס לבית, לטינדר, לשבבים ולקטגוריות. o: {profile, book, learn} */
function candidates(recipes, decisions, o) {
  const p = o.profile || PROFILE_DEF, dm = decMap(decisions), byId = new Map((recipes || []).map(r => [r.id, r]));
  const book = live(o.book), inBook = new Set(book.map(b => b.recipeId).filter(Boolean)), bookList = book.map(b => bookRecipe(b, byId));
  const learn = o.learn || learnFrom(decisions, o.book, recipes), out = [];
  for (const r of recipes || []) {
    const d = dm.get(r.id), act = d && d.act !== 'open' ? d.act : '';
    if (act === 'no' || act === 'try' || inBook.has(r.id) || !hardFilter(r, p, act === 'save')) continue;
    out.push(Object.assign({r, act, cls: act === 'save' ? '' : recipeClass(r, {profile: p, bookList})}, matchScore(r, p, learn)));
  }
  return out;
}
const SORT = {match: (a, b) => b.score - a.score, ai: (a, b) => (b.pts || 0) - (a.pts || 0), pop: (a, b) => popScore(b.r) - popScore(a.r), new: (a, b) => a.r.foundAt < b.r.foundAt ? 1 : a.r.foundAt > b.r.foundAt ? -1 : 0, fast: (a, b) => (a.r.total || 1e6) - (b.r.total || 1e6)};
const DECK_SORTS = [['ai', 'ציון'], ['match', 'התאמה אליי'], ['pop', 'פופולריות'], ['new', 'חדש'], ['fast', 'מהיר']];
const byScore = (a, b) => (a.act === 'skip') - (b.act === 'skip') || b.score - a.score || (a.r.foundAt < b.r.foundAt ? 1 : a.r.foundAt > b.r.foundAt ? -1 : 0) || (a.r.id < b.r.id ? -1 : 1);
/** סינונים מהירים, אפשר כמה יחד. AIR: גם כשרק הטקסט מזכיר אייר פרייר */
const AIR = 'נינג׳ה / אייר פרייר', airRe = /אייר[ -]?פרייר|נינג[׳'`]?ה|airfryer|air fryer/i;
const QUICK = [
  {k: 'protein', ic: '💪', name: 'עתיר חלבון', f: r => (r.diet || []).includes('protein')}, {k: 'fast', ic: '⚡', name: 'עד 20 דק׳', f: r => r.total > 0 && r.total <= 20},
  {k: 'air', ic: '🍟', name: 'אייר פרייר', f: r => isAir(r)}, {k: 'micro', ic: '♨️', name: 'מיקרוגל', f: r => inCat(r, 'how', 'micro')}, {k: 'pot', ic: '🍲', name: 'סיר אחד', f: r => inCat(r, 'how', 'pot')},
  {k: 'freezer', ic: '🧊', name: 'מראש ולהקפאה', f: r => (r.occasion || []).includes('freezer')}, {k: 'hot', ic: '🔥', name: 'פופולרי', f: r => popOf(r) === 'hot'},
];
const quickOk = (r, l) => (l || []).every(k => { const q = QUICK.find(x => x.k === k); return !q || q.f(r); });
const passes = (x, o) => quickOk(x.r, o.quick) && (!o.from || fromOf(x.r) === o.from) && prepOk(x.r, o.prep) && whenOk(x.r, o.when, o.profile || PROFILE_DEF);
/** מאיפה המתכון הגיע: מיוז (מהרשתות), אתר שהסוכן קרא, או שלי */
const FROM = [{k: 'muse', ic: '📲', name: 'ממיוז'}, {k: 'web', ic: '🌐', name: 'מהאתרים'}, {k: 'mine', ic: '✍️', name: 'שלי'}];
const fromOf = r => r.via === 'muse' ? 'muse' : r.fromMe || !r.url || !r.foundAt ? 'mine' : 'web';
/** זמן עבודה (הכנה), לא הזמן הכולל. מתכון בלי זמן עבודה לא עובר סינון כזה */
const PREPS = [5, 10, 20, 30], prepOk = (r, m) => !m || (r.prep > 0 && r.prep <= m);
const isAir = r => (r.equip || []).includes(AIR) || airRe.test(r.title + ' ' + r.titleHe + ' ' + (r.steps || []).join(' '));
/** החפיסה: ממוינת, לפי o: {cat: 'all' | סגנון | סיווג | 'saved', when, q, profile, book, learn, cands} */
function deckView(recipes, decisions, o) {
  o = o || {}; const cat = o.cat || 'all', S = o.found || searchList((o.cands || candidates(recipes, decisions, o)).filter(x => passes(x, o)), o.q, x => x.r), list = S.list, near = bySearch(S.score);
  const cls = CLASSES.some(c => c.k === cat), cmp = SORT[o.sort] || SORT.match;
  if (cat.startsWith('q-')) return list.filter(x => x.act !== 'save' && !x.cls && quickOk(x.r, [cat.slice(2)])).sort((a, b) => near(a, b) || (a.act === 'skip') - (b.act === 'skip') || cmp(a, b) || byScore(a, b));
  return list.filter(x => cat === 'saved' ? x.act === 'save' : x.act !== 'save' && (cls ? x.cls === cat : !x.cls && (cat === 'all' || styleOf(x.r) === cat))).sort((a, b) => near(a, b) || (a.act === 'skip') - (b.act === 'skip') || cmp(a, b) || byScore(a, b));
}
/** השורות בבית: סגנונות (או רק של קבוצה אחת, o.group), הכול, שמורים, סיווגים. רק שורות שיש בהן משהו */
function homeRows(recipes, decisions, o) {
  o = Object.assign({}, o); o.cands = o.cands || candidates(recipes, decisions, o); o.found = searchList(o.cands.filter(x => passes(x, o)), o.q, x => x.r);
  const row = (key, name, ic, cls) => Object.assign({key, name, ic, list: deckView(recipes, decisions, Object.assign({}, o, {cat: key}))}, cls ? {cls: true} : {});
  const own = QUICK[0], first = (o.quick || []).includes(own.k) ? [] : [row('q-' + own.k, own.name, own.ic)];
  const styles = axisOf('style').cats.filter(c => !o.group || c.g === o.group).map(c => row(c.key, c.name, c.ic)), out = l => l.filter(x => x.list.length).map(x => o.found.near ? Object.assign(x, {near: true}) : x);
  if (o.group) return out(styles);
  return out([...first, ...styles, row('all', 'הכול', '🍽️'), row('saved', 'שמורים להמשך', '🔖'), ...CLASSES.map(c => row(c.k, c.name, c.ic, true))]);
}
/** מה השתנה ברשימה אחרי שינוי בהעדפות. a, b: רשימות של {r, score} לפני ואחרי */
function listDiff(a, b) {
  const A = new Map(a.map(x => [x.r.id, x.score])), B = new Map(b.map(x => [x.r.id, x.score])), o = {out: 0, in: 0, up: 0, down: 0};
  for (const [k, v] of A) if (!B.has(k)) o.out++; else if (B.get(k) > v) o.up++; else if (B.get(k) < v) o.down++; for (const k of B.keys()) if (!A.has(k)) o.in++;
  const l = [o.out && `ירדו ${o.out}`, o.in && `נוספו ${o.in}`].filter(Boolean); if (!l.length) l.push(...[o.up && `${o.up} עלו בהתאמה`, o.down && `${o.down} ירדו בהתאמה`].filter(Boolean));
  return Object.assign(o, {text: l.join(', ')});
}
const greeting = h => h >= 5 && h < 12 ? 'בוקר טוב' : h >= 12 && h < 17 ? 'צהריים טובים' : h >= 17 && h < 22 ? 'ערב טוב' : 'לילה טוב';

/* ---------- חיפוש סלחני ----------
   לכל מילה, לפי הסדר: כתובה בדיוק (גם יחיד/רבים, ה' הידיעה ותחילת מילה) או מילה נרדפת. רק אם אין כזאת בכל המתכונים:
   כתיב שנשמע אותו דבר, ואז טעות הקלדה. כך "פיצה" לא מביאה פיתות, ו"פיזה" כן מביאה פיצות. */
const SAME = [
  'חציל|אוברגין|אוברז׳ין|eggplant|aubergine', 'קישוא|זוקיני|zucchini|courgette', 'תפוח אדמה|תפוחי אדמה|תפו״א|תפוא|תפוד|potato|potatoes', 'בטטה|sweet potato', 'עגבניה|tomato|tomatoes', 'גמבה|פלפל אדום|bell pepper', 'כוסברה|cilantro|coriander',
  'בצל ירוק|scallion|spring onion', 'פטריה|שמפיניון|mushroom|mushrooms', 'תירס|corn', 'אבוקדו|אווקדו|avocado', 'חומוס|hummus|chickpea|chickpeas|גרגירי חומוס', 'עדשים|lentil|lentils', 'שעועית|beans|bean', 'טחינה|tahini', 'כרובית|cauliflower', 'תרד|spinach',
  'עוף|chicken', 'בקר|beef|steak|סטייק', 'הודו|turkey', 'דג|fish', 'סלמון|salmon', 'טונה|tuna', 'שרימפס|חסילון|shrimp|prawn|prawns', 'ביצה|egg|eggs', 'טופו|tofu', 'גבינה|cheese', 'קוטג׳|cottage', 'יוגורט|yogurt|yoghurt', 'קשקבל|גבינה צהובה|צהובה',
  'המבורגר|בורגר|burger|hamburger', 'פסטה|pasta', 'ספגטי|spaghetti', 'לזניה|לזנייה|lasagna|lasagne', 'ניוקי|gnocchi', 'פיצה|pizza', 'פוקאצ׳ה|focaccia', 'פיתה|pita', 'לחם|bread', 'חלה|challah', 'טורטיה|tortilla', 'טאקו|taco|tacos', 'כריך|סנדוויץ׳|סנדביץ|sandwich', 'טוסט|toast',
  'אורז|rice', 'קוסקוס|couscous', 'קינואה|quinoa', 'שיבולת שועל|קוואקר|oat|oats|oatmeal', 'גרנולה|granola', 'מרק|soup', 'סלט|salad', 'רוטב|sauce', 'ממרח|spread|dip|מטבל', 'קציצה|כדורי בשר|meatball|meatballs', 'שניצל|schnitzel', 'שווארמה|shawarma', 'קבב|kebab', 'מוקפץ|סטיר פריי|stir fry|stir-fry', 'קארי|curry', 'סושי|sushi', 'חביתה|אומלט|omelette|omelet',
  'עוגה|cake', 'עוגיה|cookie|cookies|biscuit', 'בראוניז|בראוני|brownie|brownies', 'פנקייק|pancake|pancakes', 'קרפ|crepe|בלינצ׳ס|בלינצ׳ס', 'וופל|ופל|waffle|waffles', 'מאפינס|מאפין|קאפקייק|muffin|muffins|cupcake', 'גלידה|ice cream', 'שוקולד|chocolate', 'קינוח|dessert', 'סופגניה|donut|donuts|doughnut|דונאטס|דונאט', 'עוגת גבינה|צ׳יזקייק|cheesecake', 'טירמיסו|tiramisu',
  'חמאת בוטנים|peanut butter', 'בננה|banana', 'לימון|lemon', 'תפוח עץ|apple', 'תמר|dates', 'צ׳יפס|fries|chips', 'חטיף|snack', 'שייק|סמוזי|smoothie|shake',
  'אייר פרייר|איירפרייר|נינג׳ה|סיר טיגון|air fryer|airfryer', 'טאבון|taboon', 'חלבון|פרוטאין|protein', 'בלי גלוטן|ללא גלוטן|gluten free|gluten-free|נטול גלוטן', 'טבעוני|vegan', 'צמחוני|vegetarian', 'חריף|spicy', 'ארוחת בוקר|breakfast', 'ברביקיו|bbq|barbecue', 'פטריות פורטובלו|portobello', 'צ׳ילי|chili|chilli', 'שום|garlic', 'בצל|onion', 'שמנת|cream', 'מיונז|mayo|mayonnaise', 'סילאן|דבש תמרים', 'קורנפלור|עמילן תירס|cornstarch', 'פירורי לחם|פנקו|panko',
];
/** מילה כללית מביאה גם את הסוגים שלה (לא להפך) */
const KINDS = {'פסטה': 'ספגטי|פנה|פטוצ׳יני|לינגוויני|רביולי|לזניה|טורטליני|מקרוני|ניוקי|אורזו', 'דג': 'סלמון|טונה|דניס|אמנון|בקלה|מושט|נסיכת הנילוס|לברק', 'עוף': 'פרגית|פרגיות|שניצל|כרעיים|חזה עוף|שוקיים', 'בשר': 'בקר|אנטריקוט|סטייק|המבורגר|קציצה|קבב|אסאדו|צלי', 'קטניות': 'עדשים|שעועית|חומוס|אפונה', 'קינוח': 'עוגה|עוגיה|גלידה|מוס|בראוניז|פודינג|טירמיסו', 'גבינה': 'מוצרלה|פרמזן|בולגרית|פטה|ריקוטה|קוטג׳|צ׳דר|חלומי|מסקרפונה', 'מאפה': 'בורקס|פשטידה|קיש|פוקאצ׳ה|פיצה'};
const sWords = s => words(String(s || '').replace(/["״]/g, '').replace(/sweet potato/gi, 'sweetpotato')).map(w => w.replace(/׳/g, '')).filter(Boolean).map(w => w === 'ללא' ? 'בלי' : w);
const sForm = w => [w, stem(w)];
const phrase = s => sWords(s).map(stem), PH = new Map();   // מילה ראשונה (שורש) ← [ביטוי, החלופות שלו]
{
  const add = (p, alts) => { if (!p.length) return; if (!PH.has(p[0])) PH.set(p[0], []); const l = PH.get(p[0]), was = l.find(x => x.p.join(' ') === p.join(' ')), more = alts.filter(a => a.join(' ') !== p.join(' ')); if (was) was.alts.push(...more); else l.push({p, alts: more}); };
  for (const g of SAME) { const l = g.split('|').map(phrase); for (const p of l) add(p, l); }
  for (const [k, v] of Object.entries(KINDS)) add(phrase(k), v.split('|').map(phrase));
  for (const l of PH.values()) l.sort((a, b) => b.p.length - a.p.length);
}
/** מילה ← 2 (בשם), 1 (במצרכים, בקטגוריות, בהערות) או חצי (בשם האתר). גם שתי מילים צמודות כאחת: "אייר פרייר" = "איירפרייר" */
const _hay = new WeakMap();
function hayOf(r) {
  let h = _hay.get(r); if (h) return h; h = new Map();
  const cats = [...(r.type || []).flatMap(t => [catName('type', t), ...(((catInfo('type', t) || {}).subs) || []).filter(s => (r.sub || []).includes(s.key)).map(s => s.name)]),
    catName('cuisine', r.cuisine), catName('main', r.main), ...(r.occasion || []).map(x => catName('occasion', x)), ...(r.diet || []).map(x => catName('diet', x)), popOf(r) === 'hot' ? 'פופולרי' : '', r.via === 'muse' ? 'מיוז' : '', isAir(r) ? 'אייר פרייר' : ''].filter(x => x && x !== 'אחר');
  const put = (s, v) => { const l = sWords(s), set = w => { for (const f of sForm(w)) if (!(h.get(f) >= v)) h.set(f, v); }; l.forEach(set); for (let i = 1; i < l.length; i++) if (l[i - 1].length > 1 && l[i].length > 1) h.set(l[i - 1] + l[i], Math.max(v, h.get(l[i - 1] + l[i]) || 0)); };
  put(r.title, 2); put(r.titleHe, 2); for (const n of ingNames(r)) put(n, 1); for (const c of cats) put(c, 1); put(r.notes, 1); put(r.source, .5);
  _hay.set(r, h); return h;
}
/** איך זה נשמע. קרוב: ט=ת, כ=ק=ח, ע=א, ס=ש. רחוק: גם ז=צ=ס, ובלי י' ו-ו' באמצע ובלי א'/ה' בסוף */
const phonA = w => w.replace(/ט/g, 'ת').replace(/[כח]/g, 'ק').replace(/ע/g, 'א').replace(/ס/g, 'ש');
const phonB = w => { const a = phonA(w).replace(/[זצ]/g, 'ש'); return (a[0] + a.slice(1).replace(/[וי]/g, '').replace(/(.)[הא]$/, '$1')).replace(/(.)\1/g, '$1'); };
/** מרחק הקלדה: אות חסרה, מיותרת, מוחלפת, או שתי שכנות שהתחלפו */
function typoDist(a, b, max) {
  if (Math.abs(a.length - b.length) > max) return max + 1; let p2 = null, p = Array.from({length: b.length + 1}, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const c = [i]; let low = i;
    for (let j = 1; j <= b.length; j++) { c[j] = Math.min(p[j] + 1, c[j - 1] + 1, p[j - 1] + (a[i - 1] === b[j - 1] ? 0 : 1)); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) c[j] = Math.min(c[j], p2[j - 2] + 1); if (c[j] < low) low = c[j]; }
    if (low > max) return max + 1; p2 = p; p = c; }
  return p[b.length];
}
const typosIn = w => w.length <= 3 ? 0 : w.length <= 6 ? 1 : 2;
/** מחפש אחד לכל הרשימה: (מתכון) ← ציון ההתאמה, או 0. near: כשאין התאמה מלאה, הכי קרוב שיש */
function searcher(recipes, q, near) {
  const Q = sWords(q); if (!Q.length) return null;
  const vocab = new Set(); for (const r of recipes || []) for (const w of hayOf(r).keys()) vocab.add(w);
  const same = w => { const s = stem(w), v = new Set([w, s]); if (w.length > 3 && PREFIX.test(w)) v.add(stem(w.slice(1))); return h => v.has(h) || (PREFIX.test(h) && h.length > 3 && v.has(h.slice(1))) ? 5 : [...v].some(x => x.length > 1 && h.startsWith(x)) ? 4 : 0; };
  const hits = (f, only) => { const m = new Map(); for (const h of only || vocab) { const n = f(h); if (n) m.set(h, n); } return m; };
  const best = (m, hay) => { let b = 0; for (const [w, n] of m) { const at = hay.get(w); if (at) b = Math.max(b, at < 1 ? 1 : n * 2 + (at === 2 ? 1 : 0)); } return b; };
  const strict = w => hits(h => h === w || (w.length > 2 && PREFIX.test(h) && h.slice(1) === w) ? 3 : 0);
  /** מילה שלא נמצאה באף מתכון: נשמע אותו דבר, אות אחת שגויה, כתיב רחוק יותר, ורק אז שתי טעויות. הראשון שמביא משהו קובע */
  const loose = w => {
    const forms = [...new Set([w, w.length > 4 && PREFIX.test(w) ? w.slice(1) : w, stem(w)])], he = /[א-ת]/.test(w), pick = f => { for (const x of forms) { const m = [...vocab].filter(h => h.length > 1 && (f(x, h) || (h.length > 4 && PREFIX.test(h) && f(x, h.slice(1))))); if (m.length) return m; } return []; };
    const far = (x, h) => { const s = phonB(x); return s === phonB(h) && (s.length > 2 || (x.length === h.length && x.length > 2)); }, typo = n => (x, h) => h.length > 2 && x.length > 3 && typosIn(x) >= n && typoDist(x, h, n) <= n;
    let l = he ? pick((x, h) => phonA(x) === phonA(h)) : []; if (!l.length) { l = pick(typo(1)); const both = he ? l.filter(h => forms.some(x => far(x, h))) : []; if (both.length) l = both; }
    if (!l.length && he) l = pick(far); if (!l.length) l = pick(typo(2));
    const m = new Map(); for (const h of l) { m.set(h, 1); if (h.length > 3) for (const y of hits(same(h)).keys()) m.set(y, 1); } return m;
  };
  const parts = []; for (let i = 0; i < Q.length;) {
    const st = Q.map(stem), hit = (PH.get(st[i]) || []).find(x => x.p.every((w, k) => st[i + k] === w)), n = hit ? hit.p.length : 1;
    if (Q[i] === 'בלי' && !hit && i + 1 < Q.length) { parts.push({own: [hits(same(Q[i] + Q[i + 1]))], alts: []}); i += 2; continue; }   // "בלי ביצים": רק מה שכתוב בו כך
    let own = Q.slice(i, i + n).map(w => hits(same(w))), used = n;
    if (!hit && !own[0].size && i + 1 < Q.length) { const j = hits(same(Q[i] + Q[i + 1])); if (j.size) { own = [j]; used = 2; } }
    if (!hit && !own[0].size) { own = [loose(Q[i])]; if (own[0].size && !vocab.has(Q[i])) { const w = [...own[0].keys()], alt = w.flatMap(x => (PH.get(stem(x)) || []).filter(y => y.p.length === 1).flatMap(y => y.alts)); parts.push({own, alts: alt.map(a => a.map(strict))}); i += used; continue; } }
    parts.push({own, alts: hit ? hit.alts.map(a => a.map(strict)) : []}); i += used;
  }
  const all = (l, hay) => { let m = 99; for (const x of l) { const b = best(x, hay); if (!b) return 0; m = Math.min(m, b); } return m; };
  const no = Q.includes('בלי');   // "בלי ביצים": לא מציעים כקרוב מתכון עם ביצים
  return r => { const hay = hayOf(r), s = parts.map(p => Math.max(all(p.own, hay), ...p.alts.map(a => all(a, hay)))), ok = s.filter(Boolean);
    if (ok.length === s.length) return Math.min(...s) + ok.reduce((a, b) => a + b, 0) / ok.length / 100;
    return near && !no && ok.length && ok.length * 2 >= s.length ? ok.length / s.length : 0; };
}
const recipeSearch = (r, q) => { const f = searcher([r], q); return !f || f(r) > 0; };
/** מסנן ומסדר לפי ההתאמה (כמו שהוא מסודר, בתוך אותה התאמה). get: פריט ← מתכון. אין תוצאות: near = הכי קרוב */
function searchList(list, q, get) {
  const L = list || [], recs = L.map(get), run = near => { const f = searcher(recs, q, near); return f ? L.map((x, i) => ({x, s: f(recs[i])})).filter(y => y.s > 0) : null; };
  let l = run(), near = false; if (!l) return {list: L, near, score: null}; if (!l.length) { l = run(true); near = l.length > 0; }
  return {list: l.map(y => y.x), near, score: new Map(l.map(y => [y.x, Math.floor(y.s * (near ? 100 : 1))]))};
}
const bySearch = s => (a, b) => s ? (s.get(b) || 0) - (s.get(a) || 0) : 0;

/* =====================================================================
   מסך קטגוריות: כל המתכונים (מחכים, שמורים, ספר). בלי דחויים
   ===================================================================== */
/** רשימה אחת: {r, b (רשומה בספר), score, cls, act, waiting} */
function catItems(recipes, decisions, o) {
  const p = o.profile || PROFILE_DEF, byId = new Map((recipes || []).map(r => [r.id, r])), learn = o.learn || learnFrom(decisions, o.book, recipes);
  const c = (o.cands || candidates(recipes, decisions, Object.assign({}, o, {learn}))).map(x => Object.assign({b: null, waiting: x.act !== 'save' && !x.cls}, x));
  return c.concat(live(o.book).map(b => { const r = bookRecipe(b, byId); return Object.assign({r, b, act: '', cls: '', waiting: false}, matchScore(r, p, learn)); }));
}
function inCat(r, axis, key, p) {
  if (axis === 'style') return styleOf(r) === key;
  if (axis === 'how') { const h = HOW.find(x => x[0] === key); return !!h && h[3](r); }
  if (axis === 'pop') return popOf(r) === key;
  if (axis === 'from') return fromOf(r) === key;
  if (axis === 'occasion' && key === 'prep5') return prepOk(r, 5);
  if (axis === 'occasion' && key === 'quick') return r.total > 0 && r.total <= (p || PROFILE_DEF).maxWeek;
  const v = r[axis]; return Array.isArray(v) ? v.includes(key) : (v || 'other') === key;
}
/** האריחים בציר. ctx: {profile, pin: [], hide: [], showEmpty, showHidden, now} */
function catGrid(items, axis, ctx) {
  ctx = ctx || {}; const now = ctx.now || Date.now(), pin = ctx.pin || [], hide = ctx.hide || [];
  const out = axisOf(axis).cats.map((c, i) => {
    const l = (items || []).filter(x => inCat(x.r, axis, c.key, ctx.profile)), top = l.filter(x => x.r.img).sort((a, b) => b.score - a.score)[0];
    return {key: c.key, name: c.name, ic: c.ic, total: l.length, inBook: l.filter(x => x.b).length, fresh: l.filter(x => x.waiting && now - Date.parse(x.r.foundAt || 0) < 3 * DAY).length,
      cover: top ? top.r.img : '', i, g: c.g || '', extra: !!c.hidden, hidden: hide.includes(c.key)};
  }).filter(x => (x.total || (ctx.showEmpty !== false && !x.extra)) && (ctx.showHidden || !x.hidden));
  const rank = x => { const k = pin.indexOf(x.key); return !x.total ? 2000 + x.i : k >= 0 ? k : 100 + x.i; };
  return out.sort((a, b) => rank(a) - rank(b));
}
const CAT_SORTS = [['ai', 'ציון'], ['match', 'התאמה אליי'], ['pop', 'פופולריות'], ['new', 'חדש'], ['fast', 'מהיר'], ['stars', 'הדירוג שלי'], ['made', 'הוכן הכי הרבה']];
/** הציון שלי 1–10. בלי ציון: לפי הכוכבים של ההכנה האחרונה */
const myRate = b => b ? b.rate || ((lastMade(b) || {}).stars || 0) * 2 : 0;
const lastMade = b => (b && b.made || []).reduce((m, x) => !m || x.at > m.at ? x : m, null);
/** מסך קטגוריה. o: {axis, cat, sub, time, level, kosher, onlyBook, sort, q}. תתים ומספרים לפני הסינונים האחרים */
function catView(items, o, ctx) {
  o = o || {}; const S = searchList((items || []).filter(x => !o.cat || inCat(x.r, o.axis, o.cat, (ctx || {}).profile)), o.q, x => x.r), base = S.list, near = bySearch(S.score);
  const c = o.cat && catInfo(o.axis, o.cat), subs = (c && c.subs || []).map(s => ({key: s.key, name: s.name, n: base.filter(x => (x.r.sub || []).includes(s.key)).length})).filter(s => s.n);
  const list = base.filter(x => (!o.sub || (x.r.sub || []).includes(o.sub)) && (!o.time || (x.r.total > 0 && x.r.total <= o.time)) && prepOk(x.r, o.prep) && (!o.level || (x.r.level > 0 && x.r.level <= o.level)) && (!o.kosher || x.r.kosher === o.kosher) && (!o.onlyBook || x.b));
  const mine = x => myRate(x.b), n = x => x.b ? (x.b.made || []).length : 0, found = x => x.b ? x.b.at || '' : x.r.foundAt || '';
  const cmp = {match: SORT.match, ai: SORT.ai, pop: SORT.pop, new: (a, b) => found(a) < found(b) ? 1 : found(a) > found(b) ? -1 : 0, fast: SORT.fast, stars: (a, b) => mine(b) - mine(a), made: (a, b) => n(b) - n(a)};
  return {near: S.near, list: list.sort((a, b) => near(a, b) || (cmp[o.sort] || cmp.match)(a, b) || b.score - a.score || titleOf(a.r).localeCompare(titleOf(b.r))), subs, total: base.length};
}

/* =====================================================================
   הספר שלי
   ===================================================================== */
const STATUSES = [{k: 'try', ic: '🕐', name: 'לנסות'}, {k: 'week', ic: '📅', name: 'השבוע'}, {k: 'made', ic: '✓', name: 'הכנתי'}, {k: 'love', ic: '⭐', name: 'אהבתי'}, {k: 'fail', ic: '👎', name: 'לא הצליח'}];
const statusOf = k => STATUSES.find(s => s.k === k) || STATUSES[0];
/** מתכון מלא לרשומה בספר: שדה של הספר שאינו ריק גובר על המתכון של הסוכן */
function bookRecipe(b, byId) {
  const get = id => byId instanceof Map ? byId.get(id) : (byId || {})[id];
  const src = b.recipeId && get(b.recipeId) || {}, base = src, o = Object.assign({title: '', titleHe: '', img: '', type: [], sub: [], cuisine: '', main: '', occasion: [], diet: [], kosher: '', prep: 0, total: 0, serves: 0, level: 0, equip: [], spicy: 0,
    ingredients: [], steps: [], source: '', url: '', lang: '', foundAt: ''}, base);
  if (b.img && b.img !== src.img) { o.pic = ''; o.ill = false; o.imgBy = ''; } if (src.est) o.est = src.est.filter(k => !b[k]);
  for (const k of ['img', 'cuisine', 'main', 'kosher', 'prep', 'total', 'serves', 'level', 'source', 'url', 'style']) if (b[k]) o[k] = b[k];
  for (const k of ['type', 'sub', 'occasion', 'diet', 'ingredients', 'steps', 'equip']) if (Array.isArray(b[k]) && b[k].length) o[k] = b[k];
  if (b.title) { o.titleHe = b.title; if (!o.title) o.title = b.title; }
  o.id = b.recipeId || b.id; o.notes = b.notes || ''; o.ingredients = (o.ingredients || []).map(parseIng);
  return o;
}
const bookStatusAfterMade = (stars, again) => stars === 5 || (again === true && stars >= 4) ? 'love' : again === false || stars <= 2 ? 'fail' : 'made';
/** רשומה חדשה בספר ממתכון של הסוכן: שומרת עותק של השם והתמונה, כדי שיישאר גם אם המתכון יימחק מהמאגר */
function newBook(o, at) {
  return stamp(Object.assign({id: uid('b-'), recipeId: null, title: '', img: '', type: [], sub: [], cuisine: '', main: '', occasion: [], diet: [], kosher: '', prep: 0, total: 0, serves: 0, level: 0,
    ingredients: [], steps: [], status: 'try', rate: 0, fav: false, at: nowIso(at), made: [], notes: '', source: '', url: '', deleted: false}, o || {}), at);
}
const STATUS_ORDER = {week: 0, try: 1, made: 2, love: 2, fail: 3};
/** [{b, r}] לפי סטטוס וחיפוש: השבוע, לנסות (לפי בחירה), הכנתי (לפי ההכנה האחרונה), לא הצליח */
function bookList(book, byId, o) {
  o = o || {}; const when = b => (lastMade(b) || {}).at || b.at || '';
  const l = live(book).map(b => ({b, r: bookRecipe(b, byId)})).filter(x => !o.status || o.status === 'all' || (o.status === 'fav' ? x.b.fav : x.b.status === o.status));
  const S = searchList(l, o.q, x => Object.assign({}, x.r, {notes: [x.b.notes, ...(x.b.made || []).map(m => m.note)].join(' ')})), near = bySearch(S.score);
  return S.list.sort((a, b) => near(a, b) || (STATUS_ORDER[a.b.status] ?? 1) - (STATUS_ORDER[b.b.status] ?? 1) || (when(a.b) < when(b.b) ? 1 : when(a.b) > when(b.b) ? -1 : 0));
}
const bookCounts = book => { const l = live(book), o = {all: l.length, fav: l.filter(b => b.fav).length}; for (const s of STATUSES) o[s.k] = l.filter(b => b.status === s.k).length; return o; };
/** "השבוע" שעוד לא הוכנו: המספר האדום על הספר */
const weekLeft = book => live(book).filter(b => b.status === 'week').length;

/** אמוג'י למנה (לפי סוג, ובשם) ולמצרך (לפי מילון) */
const DISH_EMOJI = [['שקשוקה|חביתה|ביצ', '🍳'], ['פיצה', '🍕'], ['המבורגר', '🍔'], ['פסטה|ספגטי|לזניה|רביולי|ניוקי', '🍝'], ['מרק', '🍲'], ['סושי', '🍣'], ['טאקו|בוריטו|טורטי', '🌮'], ['עוגיות|עוגיית', '🍪'], ['עוגה|עוגת', '🍰'], ['פנקייק|וופל', '🥞'], ['לחם|חלה|לחמני', '🍞'], ['כריך|טוסט', '🥪'], ['סלט', '🥗'], ['אורז|ריזוטו', '🍚'], ['דג|סלמון|טונה', '🐟'], ['עוף|שניצל|פרגי', '🍗'], ['סטייק|בקר|קציצ|קבב', '🥩'], ['חומוס|טחינה', '🧆'], ['גלידה', '🍨']].map(([a, e]) => [new RegExp('(?:^|\\s)[הו]?(?:' + a + ')'), e]);
function dishEmoji(r) { const t = titleOf(r), h = DISH_EMOJI.map(([x, e]) => [t.search(x), e]).filter(x => x[0] >= 0).sort((a, b) => a[0] - b[0])[0]; return h ? h[1] : (catInfo('type', (r.type || [])[0]) || {}).ic || '🍽️'; }
const ING_EMOJI = Object.entries({'🥚': 'ביצים', '🍅': 'עגבניות,רסק עגבניות', '🧅': 'בצל', '🧄': 'שום', '🌶️': 'צ׳ילי,פלפל חריף,חריסה', '🫑': 'פלפל', '🥕': 'גזר', '🥒': 'מלפפון,קישוא', '🍆': 'חציל', '🥔': 'תפוחי אדמה', '🍠': 'בטטה', '🥬': 'חסה,תרד,כרוב,מנגולד', '🥦': 'ברוקולי,כרובית', '🍄': 'פטריות', '🌽': 'תירס', '🥑': 'אבוקדו', '🍋': 'לימון', '🌿': 'פטרוזיליה,כוסברה,בזיליקום,נענע,שמיר,תימין,רוזמרין,אורגנו', '🍗': 'עוף,כרעיים,פרגיות,שוקיים,כנפיים', '🥩': 'בקר,בשר,סטייק,כבש', '🐟': 'דג,סלמון,טונה,אמנון,דניס', '🧀': 'גבינה,גבינת,פרמזן,מוצרלה,פטה', '🥛': 'חלב,שמנת,יוגורט', '🧈': 'חמאה', '🫒': 'שמן זית,זיתים', '🍚': 'אורז', '🍝': 'פסטה,ספגטי,פנה', '🌾': 'קמח,סולת,בורגול', '🍞': 'לחם,פירורי לחם,פיתה', '🍫': 'שוקולד,קקאו', '🍯': 'דבש,סילאן', '🧂': 'מלח', '🥜': 'בוטנים,אגוזים,שקדים,קשיו', '🫘': 'עדשים,שעועית,חומוס', '🍎': 'תפוח', '🍌': 'בננה', '💧': 'מים', '🍬': 'סוכר'}).flatMap(([e, l]) => l.split(',').map(w => [stems(w), e]));
function ingEmoji(name) { const b = stems(ingName(name)); let best = null; for (const [w, e] of ING_EMOJI) for (let i = 0; i + w.length <= b.length; i++) if (w.every((x, j) => b[i + j] === x)) { if (!best || i < best.i || (i === best.i && w.length > best.n)) best = {i, n: w.length, e}; break; } return best ? best.e : '▫️'; }
/** טקסט לוואטסאפ והעתקה (המבנה מאפיון התצוגה, סעיף 11). serves: המנות שנבחרו בדף. חלק ריק לא מופיע */
function recipeText(r, serves) {
  const e = dishEmoji(r), sv = serves || r.serves, L = [`${e} *${titleOf(r)}* ${e}`], ings = dropEmptySubs(scaleQty(r.ingredients, r.serves || sv, sv || r.serves)), steps = dropEmptySubs(r.steps);
  const meta = [r.prep && `⏱ הכנה: ${about(r, 'prep', durText(r.prep))}`, r.total && `⌛ כולל: ${about(r, 'total', durText(r.total))}`, sv && `👥 מנות: ${qtyText(sv)}`, r.level && `📊 ${levelName(r.level)}`].filter(Boolean);
  if (meta.length) L.push(meta.join(' · '));
  if (ings.length) L.push('', '🛒 *מצרכים:*', ...ings.map(x => x.head ? `*${x.name}*` : `${ingEmoji(x.name)} ${ingText(x)}`));
  if (steps.length) { let n = 0; L.push('', '👩‍🍳 *אופן ההכנה:*', ...steps.map(s => isSub(s) ? `*${s}*` : `${++n}. ${s}`)); }
  if (!blank(r.notes)) L.push('', '💡 *הערות:*', r.notes);
  if (r.url) L.push('', '🔗 ' + r.url);
  return L.join('\n');
}

/* ---------- תכנון שבוע וקניות ---------- */
const planOf = (plan, date) => live(plan).find(x => x.id === date) || null;
const weekDays = start => Array.from({length: 7}, (_, i) => addDays(start, i));
/** מה להציע ב"+ בחירה": השבוע, לנסות, אהבתי, ואחריהם הכנתי */
const planPicks = (book, byId, q) => bookList(book, byId, {q}).filter(x => x.b.status !== 'fail').sort((a, b) => ['week', 'try', 'love', 'made'].indexOf(a.b.status) - ['week', 'try', 'love', 'made'].indexOf(b.b.status));
/* ---------- הסל ---------- */
const CART_UNITS = [['', 'יח׳'], ['ק״ג', 'ק״ג'], ['גרם', 'גרם'], ['חבילה', 'חבילות'], ['ליטר', 'ליטר']];
const CART_CHIPS = {'': [1, 2, 3, 4, 6, 10], 'ק״ג': [.5, 1, 1.5, 2, 3], 'גרם': [100, 200, 250, 500], 'חבילה': [1, 2, 3, 4], 'ליטר': [1, 1.5, 2, 3]};
const cartStep = u => ({'ק״ג': .5, 'ליטר': .5, 'גרם': 50, 'מ״ל': 50})[u] || 1;
const cartChips = u => CART_CHIPS[u] || (cartStep(u) === 50 ? CART_CHIPS['גרם'] : [1, 2, 3, 4]);
// בשר, עוף ודגים נקנים בקילו, חוץ ממה שנקנה כיחידה. ירקות: רק מה שתמיד שוקלים
const KG_NOT = ['עוף שלם', 'פרגית שלמה', 'המבורגר', 'נקניק', 'נקניקיות', 'שרימפס', 'נאגטס', 'שניצל קפוא', 'קבב קפוא'], KG_VEG = ['ענבים', 'דובדבנים', 'ליצ׳י', 'שעועית ירוקה', 'פול ירוק', 'במיה'];
/** היחידה של מוצר בסל: מה שיש לו, אחרת ק״ג לבשר ולמה שתמיד שוקלים, ואחרת מספר בלבד */
function cartUnit(x) {
  if (x && typeof x === 'object' && (x.qty > 0 || x.unit)) return x.unit || '';
  const n = shopNorm(CART.canon(x && x.name || x)), cat = CART.info(x).cat, is = l => l.some(w => { w = shopNorm(w); return n === w || n.startsWith(w + ' '); });
  return cat === 'meat' && !is(KG_NOT) || cat === 'veg' && is(KG_VEG) ? 'ק״ג' : '';
}
const cartActive = items => live(items).filter(x => !x.done);
const cartQty = x => x.qty > 0 ? [qtyText(x.qty), unitText(x.unit, x.qty)].filter(Boolean).join(' ') : '';
const again = (c, o, at) => stamp(Object.assign({}, c, {done: false, hidden: false, count: (+c.count || 0) + 1, addedAt: at || nowIso()}, o), at);
const fresh = (o, at) => stamp(Object.assign({id: uid('s-'), name: '', qty: null, unit: '', from: [], done: false, deleted: false, count: 1, addedAt: at || nowIso()}, o), at);
const WATER = /^((מעט|קערת|קצת|כוס|כוסות) )?מים(?! (מוגזים|מינרליים|בטעמים))(\s|$)|^(ממי|מי) (ה?בישול|פסטה)|^קוביות קרח$/;   // מים מהברז לא קונים
/** הוספת מתכונים לסל, עם הכמויות. items: מה שיש. add: מתכונים [{id, ingredients}]. מחזיר {recs (חדשים ומעודכנים), prev (לביטול), added, skipped} */
function shopAdd(items, add, pantry, at) {
  const lists = (add || []).map(r => (r.ingredients || []).map(x => Object.assign(parseIng(x), {from: r.id})));
  const recs = [], prev = [], skipped = [], used = new Set(); let added = 0;
  const mine = live(items).map(i => ({i, k: normIng(i.name)}));
  for (const x of mergeIngredients(lists)) {
    if (WATER.test(shopNorm(x.name))) continue; if (inPantry(pantry, x.name)) { skipped.push(x.name); continue; }
    const c = mine.find(m => !m.i.done && m.k === x.key && (m.i.unit || '') === x.unit)?.i;
    if (c && x.from.every(f => (c.from || []).includes(f))) continue;   // כבר ברשימה מאותו מתכון
    added++;
    if (c) { prev.push(c); recs.push(stamp(Object.assign({}, c, {qty: x.qty == null ? c.qty : (c.qty || 0) + x.qty, from: [...new Set([...(c.from || []), ...x.from])]}), at)); continue; }
    const old = mine.find(m => m.i.done && m.k === x.key && !used.has(m.i.id))?.i;   // היה בסל פעם: אותה רשומה, עם המחלקה והתמונה שנבחרו לה
    if (old) { used.add(old.id); prev.push(old); recs.push(again(old, {qty: x.qty, unit: x.unit, from: x.from}, at)); continue; }
    const n = fresh({name: x.name, qty: x.qty, unit: x.unit, from: x.from}, at); recs.push(n); prev.push(Object.assign({}, n, {deleted: true}));
  }
  return {recs, prev, added, skipped};
}
/** פריט חופשי: "2 חלב", "קילו עגבניות" */
function shopItem(text, at) { const x = parseIng(text); return fresh({name: x.name, qty: x.q, unit: x.unit}, at); }
/** הוספה ביד. מוצר שכבר היה, גם בכתיב אחר או בשם נרדף, חוזר באותה רשומה. מחזיר {rec, was: new / past / active, qty: נכתבה כמות} */
function cartAdd(items, text, at) {
  const x = parseIng(text); if (!x.name) return null;
  const l = live(items), name = CART.canon(x.name), by = f => l.find(i => !i.done && f(i.name, name)) || l.find(i => f(i.name, name));
  const cur = by((a, b) => shopNorm(a) === shopNorm(b)) || by(CART.sameItem) || by(CART.nearItem), q = x.q > 0;
  if (cur && !cur.done) { const same = (cur.unit || '') === x.unit; return {was: 'active', qty: q, rec: q ? cartSet(cur, same ? (cur.qty || 0) + x.q : x.q, x.unit, at) : cur, prev: cur}; }
  if (cur) return {was: 'past', qty: q, rec: again(cur, {qty: x.q, unit: q ? x.unit : cur.unit || '', from: []}, at), prev: cur};
  const rec = fresh({name, qty: x.q, unit: x.unit}, at); return {was: 'new', qty: q, rec, prev: Object.assign({}, rec, {deleted: true})};
}
function cartSet(x, qty, unit, at) { const q = Math.round(+qty * 100) / 100; return stamp(Object.assign({}, x, {qty: q > 0 ? q : null, unit: unit ?? cartUnit(x)}), at); }
/** − ו-+ בשורה: צעד לפי היחידה. + בלי כמות = 1 (או 100 גרם). מתחת לצעד אחד = בלי כמות */
function cartBump(x, dir, at) { const u = cartUnit(x), st = cartStep(u), c = +x.qty || 0; return cartSet(x, dir > 0 ? (c ? c + st : st === 50 ? 100 : 1) : c - st, u, at); }
/** יורד מהסל ונשאר ב"מהעבר". bought = נקנה */
const cartOff = (x, bought, at) => stamp(Object.assign({}, x, {done: true, qty: null, from: []}, bought ? {boughtAt: at || nowIso()} : {}), at);
/** הסל לפי מחלקות, בסדר ההליכה בסופר: [{cat, name, emoji, items}] */
function shopGroups(items) {
  const g = {};
  for (const x of cartActive(items)) { const i = CART.info(x); (g[i.cat] = g[i.cat] || {cat: i.cat, name: i.catName, emoji: i.catEmoji, order: i.order, items: []}).items.push(Object.assign({}, x, {emoji: i.emoji, photo: i.photo, textEmoji: i.textEmoji})); }
  return Object.values(g).sort((a, b) => a.order - b.order).map(x => { x.items.sort((a, b) => a.name.localeCompare(b.name)); return x; });
}
const shopLine = x => fmtQty(x.qty, x.unit, x.name);
function shopText(items) { const g = shopGroups(items), n = cartActive(items).length; return n ? `🛒 *רשימת קניות* (${n})\n\n` + g.map(x => `${x.emoji} *${x.name}*\n` + x.items.map(i => `${i.textEmoji || '▫️'} ${i.name}${cartQty(i) ? ' – ' + cartQty(i) : ''}`).join('\n')).join('\n\n') : ''; }
const pastOrder = (a, b) => +!!b.fav - +!!a.fav || (b.count || 0) - (a.count || 0) || String(b.boughtAt || b.addedAt || b.updatedAt || '').localeCompare(String(a.boughtAt || a.addedAt || a.updatedAt || '')) || a.name.localeCompare(b.name);
/** מוצרים מהעבר, כל אחד פעם אחת (גם אם היה ביחידות שונות), בלי מה שבסל עכשיו */
function cartPast(items) { const on = new Set(cartActive(items).map(x => CART.stemKey(x.name))), seen = new Set(), out = []; for (const x of live(items).filter(x => x.done && !x.hidden).sort(pastOrder)) { const k = CART.stemKey(x.name); if (!on.has(k) && !seen.has(k)) { seen.add(k); out.push(x); } } return out; }
const withInfo = x => { const i = CART.info(x); return Object.assign({}, x, {emoji: i.emoji, photo: i.photo, textEmoji: i.textEmoji, dep: i.cat}); };
/** הצעות תוך כדי הקלדה, סלחניות לכתיב: קודם מהעבר, אחר כך מהמוצרים המוכרים */
function cartSuggest(items, query, max = 10) {
  const q = shopNorm(query), qw = q.split(' ').filter(Boolean); if (!q) return [];
  const near = n => { n = shopNorm(n); return n.startsWith(q) || n.includes(' ' + q) || qw.every(a => n.split(' ').some(b => CART.likeWord(a, b))); };
  const past = cartPast(items).filter(x => CART.aliases(x.name).concat(x.name).some(n => shopNorm(n).includes(q) || near(n))), all = new Set(live(items).map(x => CART.stemKey(x.name)));
  const more = CART.CATALOG.filter(x => !all.has(CART.stemKey(x.name)) && [x.name, ...x.aliases].some(near)).sort((a, b) => +!a.name.startsWith(q) - +!b.name.startsWith(q) || a.rank - b.rank).map(x => ({name: x.name, catalog: true}));
  return past.concat(more).slice(0, max).map(withInfo);
}
/** הפס בצד: עד 20 מהעבר (⭐ קודם). אם יש פחות מ-10, משלימים ל-10 מהנפוצים */
function cartQuick(items) {
  const past = cartPast(items).slice(0, 20).map(x => Object.assign({}, x, {past: true})), all = new Set(live(items).map(x => CART.stemKey(x.name)));
  const more = past.length >= 10 ? [] : CART.CATALOG.filter(x => !all.has(CART.stemKey(x.name))).sort((a, b) => a.rank - b.rank || CART.CAT[a.cat].order - CART.CAT[b.cat].order).slice(0, 10 - past.length).map(x => ({name: x.name, catalog: true}));
  return past.concat(more).map(withInfo);
}
/** כל המוצרים להגדרות: שלי, ואחריהם המוכרים שעוד לא אצלי: [{key, name, rec, cat, emoji, fav, on}] */
function cartAll(items) {
  const m = new Map(), mine = live(items); for (const x of [...cartActive(items), ...mine.filter(x => x.done).sort(pastOrder)]) { const k = CART.stemKey(x.name); if (!m.has(k)) m.set(k, x); }
  return [...m.values()].filter(x => !x.hidden).map(x => ({key: x.id, name: x.name, rec: x})).concat(CART.CATALOG.filter(x => !m.has(CART.stemKey(x.name))).map(x => ({key: 'c:' + x.name, name: x.name, rec: null})))
    .map(x => { const i = CART.info(x.rec || x.name); return Object.assign(x, {cat: i.cat, emoji: i.textEmoji, fav: !!(x.rec && x.rec.fav), on: !!(x.rec && !x.rec.done)}); });
}
/** רשומה למוצר מוכר שעוד לא היה בסל, בלי להכניס אותו לסל */
const cartRec = (x, o, at) => stamp(Object.assign({}, x.rec || fresh({name: x.name, done: true, count: 0}, at), o), at);

/** גוף תזכורת הערב: עד 3 מ"השבוע". מה שמתוכנן להיום ראשון. אין: כמה חדשים מחכים */
function eveningNote(book, byId, plan, waiting, date) {
  const today = planOf(plan, date), l = bookList(book, byId, {status: 'week'}).sort((a, b) => (today && b.b.id === today.recipeId) - (today && a.b.id === today.recipeId)).slice(0, 3).map(x => titleOf(x.r));
  return l.length ? {body: l.join(' · '), go: 'book'} : {body: waiting ? `יש ${waiting} מתכונים חדשים לעבור עליהם` : 'אפשר לבחור מהספר, או לחכות לסוכן הלילה', go: waiting ? 'rec' : 'book'};
}

/* ---------- ייצוא לאקסל ---------- */
const catList = r => [...(r.type || []).map(t => catName('type', t)), catName('cuisine', r.cuisine), catName('main', r.main), ...(r.occasion || []).map(x => catName('occasion', x)), ...(r.diet || []).map(x => catName('diet', x))].filter(x => x && x !== 'אחר');
function bookRows(book, byId) {
  return [['שם', 'סטטוס', 'קטגוריות', 'הכנה (דק׳)', 'כולל (דק׳)', 'מנות', 'קושי', 'כשרות', 'הציון שלי', 'ציון AI', 'נבחר', 'הוכן', 'הכנות ודירוג', 'הערות', 'מצרכים', 'שלבים', 'מקור', 'קישור'],
    ...bookList(book, byId).map(({b, r}) => [titleOf(r), statusOf(b.status).name, catList(r).join(', '), r.prep || '', r.total || '', r.serves || '', levelName(r.level), kosherName(r.kosher), b.rate || '', recipeScore(r) || '', String(b.at || '').slice(0, 10), (b.made || []).length,
      (b.made || []).map(m => `${String(m.at).slice(0, 10)}: ${m.stars}/5${m.note ? ' ' + m.note : ''}`).join('\n'), b.notes || '', r.ingredients.map(ingText).join('\n'), (r.steps || []).join('\n'), r.source || '', r.url || ''])];
}
function recipeRows(recipes, decisions, o) {
  const dm = decMap(decisions), learn = o && o.learn;
  return [['שם', 'התאמה', 'ציון', 'פופולריות', 'קטגוריות', 'כולל (דק׳)', 'קושי', 'כשרות', 'מקור', 'נמצא', 'מה עשיתי', 'סיבה', 'קישור'],
    ...(recipes || []).map(r => { const d = dm.get(r.id); const m = matchScore(r, o && o.profile, learn); return [titleOf(r), m.score, m.pts || '', popText(r), catList(r).join(', '), r.total || '', levelName(r.level), kosherName(r.kosher), r.source, String(r.foundAt).slice(0, 10), d ? (ACTS[d.act] || {}).name || '' : 'מחכה', d && d.reason || '', r.url]; })];
}

/* =====================================================================
   מקורות והסוכן
   ===================================================================== */
const SOURCE_KINDS = {site: '🌐 אתרים', instagram: '📸 אינסטגרם', youtube: '▶️ יוטיוב', facebook: '👥 פייסבוק', tiktok: '🎵 טיקטוק', other: '📌 אחר'};
function kindOfUrl(u) { const h = domainOf(u); return /instagram/.test(h) ? 'instagram' : /youtu/.test(h) ? 'youtube' : /facebook|fb\./.test(h) ? 'facebook' : /tiktok/.test(h) ? 'tiktok' : 'site'; }
const domainOf = u => { const m = /^https?:\/\/(?:www\.)?([^/?#:]+)/i.exec(String(u || '')); return m ? m[1].toLowerCase() : ''; };
function sourcesClean(raw) {
  return {v: 1, items: (raw && Array.isArray(raw.items) ? raw.items : []).filter(s => s && s.id && s.name).map(s => ({id: String(s.id), name: String(s.name), kind: SOURCE_KINDS[s.kind] ? s.kind : 'other', url: httpUrl(s.url),
    lang: s.lang === 'en' ? 'en' : 'he', access: s.access === 'agent' ? 'agent' : 'me', last: s.last && typeof s.last === 'object' ? {at: String(s.last.at || ''), ok: !!s.last.ok, n: +s.last.n || 0, note: String(s.last.note || '')} : null}))};
}
/** שתי קבוצות: מה שהסוכן קורא (אתרים) ומה שמיוז מביא (רשתות), וכמה כל אחד הביא: בסך הכול ובריצה האחרונה */
function sourceStats(src, recipes, notes, run) {
  const rm = new Set(notesOf(notes, 'srcdel').map(n => n.sid)), from = run && run.at ? nowIso(Date.parse(run.at) - ((run.mins || 75) + 5) * 6e4) : '9', tot = l => ({total: l.length, last: l.filter(r => r.foundAt >= from).length});
  const web = (recipes || []).filter(r => r.via !== 'muse' && r.url), muse = (recipes || []).filter(r => r.via === 'muse'), used = new Set(), dom = u => domainOf(u).replace(/^(m|food|en)\./, '');
  const list = (src || []).filter(s => !rm.has(s.id) && s.kind === 'site').map(s => { const d = dom(s.url), l = web.filter(r => { if (used.has(r.id)) return false; const x = dom(r.url); return d && (x === d || x.endsWith('.' + d) || d.endsWith('.' + x)); }); l.forEach(r => used.add(r.id)); return Object.assign({id: s.id, name: s.name, url: s.url, at: s.last ? s.last.at : '', note: s.last ? s.last.note : '', read: s.access === 'agent', ok: !!(s.last && s.last.ok)}, tot(l)); });
  const rest = new Map(); for (const r of web) if (!used.has(r.id)) { const d = domainOf(r.url); if (!rest.has(d)) rest.set(d, []); rest.get(d).push(r); }
  for (const [d, l] of rest) list.push(Object.assign({id: '', name: l[0].source || d, url: 'https://' + d, at: '', note: '', read: true, ok: true}, tot(l)));
  for (const n of notesOf(notes, 'srcadd')) if (!(src || []).some(s => s.url && s.url === n.url)) list.push({id: n.id, name: n.name, url: n.url, at: '', note: '', read: true, ok: false, pending: true, total: 0, last: 0});
  const by = (a, b) => b.total - a.total || a.name.localeCompare(b.name), net = k => Object.assign({kind: k, name: SOURCE_KINDS[k]}, tot(muse.filter(r => { const x = kindOfUrl(r.url); return (x === 'site' ? 'other' : x) === k; })));
  return {agent: list.filter(x => x.read || x.total).sort(by), blocked: list.filter(x => !x.read && !x.total).sort(by), muse: ['instagram', 'facebook', 'tiktok', 'youtube', 'other'].map(net).filter(x => x.kind !== 'other' || x.total)};
}
const notesOf = (notes, kind) => live(notes).filter(n => n.kind === kind);
/** who: האדם שבמכשיר הזה. שאלות, לימוד וצילומים של אחרים לא מוצגים */
/** גרסה שהסוכן הכין בענן, ומחכה לאישור. כל מצב אחר: null */
function releaseClean(r) {
  if (!r || typeof r !== 'object' || r.state !== 'ready' || !/^[0-9a-f]{40}$/.test(r.sha || '') || !(+r.v > 0)) return null;
  return {v: +r.v, sha: r.sha, tid: String(r.tid || ''), at: String(r.at || ''), text: String(r.text || ''), changes: strList(r.changes).slice(0, 12), shots: strList(r.shots).filter(p => /^תמונות\/גרסה\/[\w-]+\.jpg$/.test(p)).slice(0, 4)};
}
function agentClean(raw, who) {
  const arr = k => (raw && Array.isArray(raw[k]) ? raw[k] : []).filter(x => x && x.id && (!x.who || !who || x.who === who)), run = raw && raw.run && typeof raw.run === 'object' ? raw.run : null, R = x => ({at: String(x.at || ''), sites: Array.isArray(x.sites) ? x.sites.length : +x.sites || 0, n: +x.n || 0, failed: Array.isArray(x.failed) ? x.failed.length : +x.failed || 0, mins: +x.mins || 0, err: String(x.err || ''), text: String(x.text || ''), muse: +x.muse || 0, museOut: +x.museOut || 0, kind: x.kind === 'task' ? 'task' : 'run'});
  return {v: 1, run: run ? R(run) : null, runs: (raw && Array.isArray(raw.runs) ? raw.runs : []).filter(x => x && x.at).map(R).sort((a, b) => a.at < b.at ? 1 : -1).slice(0, 30),
    questions: arr('questions').map(q => ({id: String(q.id), q: String(q.q || ''), options: strList(q.options || q.opts), profile: q.profile && typeof q.profile === 'object' ? q.profile : null})),
    learned: arr('learned').map(x => ({id: String(x.id), text: String(x.text || ''), at: String(x.at || '')})),
    replies: arr('replies').map(x => ({id: String(x.id), fid: String(x.fid || ''), text: String(x.text || ''), done: x.done !== false})),
    answers: arr('answers').filter(x => x.text).map(x => ({id: String(x.id), at: String(x.at || ''), kind: x.kind === 'task' || x.kind === 'app' ? x.kind : 'run', tid: String(x.tid || ''), text: String(x.text), recipes: strList(x.recipes).slice(0, 40), ok: x.ok !== false, app: !!x.app, needsApp: !!x.needsApp})).sort((a, b) => a.at < b.at ? 1 : -1).slice(0, 40),
    imgDone: arr('imgDone').map(x => ({id: String(x.id), text: String(x.text || ''), at: String(x.at || '')})).slice(-10),
    inboxDone: arr('inboxDone').map(x => ({id: String(x.id), text: String(x.text || ''), added: +x.added || 0, dropped: +x.dropped || 0, at: String(x.at || '')})).slice(-200), app: appCfgClean(raw && raw.app), release: releaseClean(raw && raw.release)};
}
const openQuestions = (agent, notes) => (agent && agent.questions || []).filter(q => !notesOf(notes, 'answer').some(n => n.qid === q.id));
/** המשימות ששלחתי, מהחדשה: {n, a}. a = התשובה, או null כל עוד מחכים */
const taskList = (agent, notes) => notesOf(notes, 'task').slice().sort((x, y) => x.at < y.at ? 1 : -1).map(n => ({n, a: (agent && agent.answers || []).find(a => a.tid === n.id) || null}));
const learnedView = (agent, notes) => (agent && agent.learned || []).filter(x => !notesOf(notes, 'forget').some(n => n.lid === x.id));
/** הודעה ממיוז (או מכל עוזר אחר): כמה קישורים יש בה, מאיזו רשת, וכמה מתכונים נראים בה */
function inboxInfo(text) {
  const links = [...new Set((String(text || '').match(/https?:\/\/[^\s<>"')\]]+/g) || []).map(u => u.replace(/[.,;:!?]+$/, '')))];
  let js = 0; try { const j = JSON.parse(text); js = Array.isArray(j) ? j.length : Array.isArray(j && j.recipes) ? j.recipes.length : 0; } catch (e) { }
  const blocks = (String(text || '').match(/^[^\S\n]*[*_#]*\s*(?:ה?מצרכים|ה?מרכיבים|ingredients)/gim) || []).length;
  return {links, n: js || Math.max(links.length, blocks)};
}
/** "לפני 6 שעות" / "אתמול" / "לפני 3 ימים" (לריצות) */
function ago(iso, now) {
  const t = Date.parse(iso || ''); if (!t) return '';
  const h = Math.floor(((now ?? Date.now()) - t) / HOUR);
  if (h < 1) return 'עכשיו'; if (h < 24) return h === 1 ? 'לפני שעה' : h === 2 ? 'לפני שעתיים' : `לפני ${h} שעות`;
  return timeAgo(iso, now);
}
/** לפי ימים בלוח: "היום", "אתמול", "לפני 3 ימים", "לפני שבועיים" */
function timeAgo(iso, now) {
  const t = Date.parse(iso || ''); if (!t) return '';
  const d = daysBetween(todayIL(t), todayIL(now ?? Date.now()));
  if (d <= 0) return 'היום'; if (d === 1) return 'אתמול'; if (d === 2) return 'לפני יומיים'; if (d < 7) return `לפני ${d} ימים`; if (d < 14) return 'לפני שבוע'; if (d < 21) return 'לפני שבועיים';
  if (d < 45) return `לפני ${Math.round(d / 7)} שבועות`; return `לפני ${Math.round(d / 30)} חודשים`;
}
/** 24.12 */
const dm = iso => { const d = /^\d{4}-\d\d-\d\d$/.test(iso) ? iso : todayIL(Date.parse(iso)), p = d.split('-'); return +p[2] + '.' + +p[1]; };

/** חיפוש בהגדרות: סלחני לאותיות סופיות, ניקוד וטעות של אות אחת */
function fuzzyHit(q, text) {
  const Q = words(q), T = words(text); if (!Q.length) return false;
  const near = (a, b) => { if (Math.abs(a.length - b.length) > 1) return false; let i = 0, j = 0, e = 0; while (i < a.length && j < b.length) { if (a[i] === b[j]) { i++; j++; continue; } if (++e > 1) return false; if (a.length > b.length) i++; else if (a.length < b.length) j++; else { i++; j++; } } return e + (a.length - i) + (b.length - j) <= 1; };
  return Q.every(w => T.some(t => t.includes(w) || stem(t) === stem(w) || (w.length >= 4 && near(w, t))));
}

/* ---------- ייצוא לאקסל: קובץ xlsx אמיתי, בלי ספרייה (zip בלי דחיסה) ---------- */
const CRC_T = (() => { const t = new Uint32Array(256); for(let n = 0; n < 256; n++){ let c = n; for(let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(b){ let c = 0xFFFFFFFF; for(let i = 0; i < b.length; i++) c = CRC_T[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
/** zip (stored): [{name, data: Uint8Array}] → Uint8Array */
function zipStore(files){
  const enc = new TextEncoder(), parts = [], central = []; let off = 0;
  const u16 = v => [v & 255, (v >>> 8) & 255], u32 = v => [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255];
  for(const f of files){
    const name = enc.encode(f.name), data = f.data, crc = crc32(data);
    const head = [...u32(0x04034b50), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(data.length), ...u32(data.length), ...u16(name.length), ...u16(0)];
    parts.push(Uint8Array.from(head), name, data);
    central.push(Uint8Array.from([...u32(0x02014b50), ...u16(20), ...u16(20), ...u16(0x0800), ...u16(0), ...u16(0), ...u16(0x21), ...u32(crc), ...u32(data.length), ...u32(data.length),
      ...u16(name.length), ...u16(0), ...u16(0), ...u16(0), ...u16(0), ...u32(0), ...u32(off)]), name);
    off += head.length + name.length + data.length;
  }
  const cdSize = central.reduce((s, x) => s + x.length, 0);
  const end = Uint8Array.from([...u32(0x06054b50), ...u16(0), ...u16(0), ...u16(files.length), ...u16(files.length), ...u32(cdSize), ...u32(off), ...u16(0)]);
  const all = [...parts, ...central, end], out = new Uint8Array(all.reduce((s, x) => s + x.length, 0));
  let p = 0; for(const x of all){ out.set(x, p); p += x.length; }
  return out;
}
const xmlEsc = v => String(v).replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c])).replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '');
const colName = i => { let s = ''; i++; while(i){ const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; };
/** קובץ אקסל: sheets = [{name, rows: [[כותרות], [ערכים]...]}]. מימין לשמאל, שורת כותרת מודגשת וקפואה. */
function makeXlsx(sheets){
  const enc = new TextEncoder(), f = (name, x) => ({name, data: enc.encode('<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n' + x)});
  const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main', RNS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const files = [
    f('[Content_Types].xml', `<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/><Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/>${sheets.map((_, i) => `<Override PartName="/xl/worksheets/sheet${i + 1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('')}</Types>`),
    f('_rels/.rels', `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="${RNS}/officeDocument" Target="xl/workbook.xml"/></Relationships>`),
    f('xl/workbook.xml', `<workbook xmlns="${NS}" xmlns:r="${RNS}"><sheets>${sheets.map((s, i) => `<sheet name="${xmlEsc(String(s.name).replace(/[\\/?*[\]:]/g, ' ').slice(0, 31))}" sheetId="${i + 1}" r:id="rId${i + 1}"/>`).join('')}</sheets></workbook>`),
    f('xl/_rels/workbook.xml.rels', `<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">${sheets.map((_, i) => `<Relationship Id="rId${i + 1}" Type="${RNS}/worksheet" Target="worksheets/sheet${i + 1}.xml"/>`).join('')}<Relationship Id="rId${sheets.length + 1}" Type="${RNS}/styles" Target="styles.xml"/></Relationships>`),
    f('xl/styles.xml', `<styleSheet xmlns="${NS}"><fonts count="2"><font><sz val="11"/><name val="Arial"/></font><font><b/><sz val="11"/><color rgb="FFFFFFFF"/><name val="Arial"/></font></fonts><fills count="3"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FFC2410C"/><bgColor indexed="64"/></patternFill></fill></fills><borders count="1"><border><left/><right/><top/><bottom/><diagonal/></border></borders><cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs><cellXfs count="3"><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/><xf numFmtId="0" fontId="1" fillId="2" borderId="0" xfId="0" applyFont="1" applyFill="1"/><xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0" applyAlignment="1"><alignment wrapText="1" vertical="top"/></xf></cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>`)
  ];
  sheets.forEach((s, i) => {
    const rows = s.rows || [], n = Math.max(1, ...rows.map(r => r.length));
    const widths = Array.from({length: n}, (_, c) => Math.min(60, Math.max(8, ...rows.map(r => String(r[c] ?? '').split('\n').reduce((m, l) => Math.max(m, l.length), 0) + 2))));
    const cell = (v, r, c) => { const ref = colName(c) + (r + 1), st = r === 0 ? ' s="1"' : String(v).includes('\n') ? ' s="2"' : '';
      if(v === null || v === undefined || v === '') return '';
      return typeof v === 'number' && isFinite(v) ? `<c r="${ref}"${st}><v>${v}</v></c>` : `<c r="${ref}"${st} t="inlineStr"><is><t xml:space="preserve">${xmlEsc(v)}</t></is></c>`; };
    files.push(f(`xl/worksheets/sheet${i + 1}.xml`, `<worksheet xmlns="${NS}"><sheetViews><sheetView rightToLeft="1" workbookViewId="0"><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/></sheetView></sheetViews><cols>${widths.map((w, c) => `<col min="${c + 1}" max="${c + 1}" width="${w}" customWidth="1"/>`).join('')}</cols><sheetData>${rows.map((r, ri) => `<row r="${ri + 1}">${r.map((v, c) => cell(v, ri, c)).join('')}</row>`).join('')}</sheetData></worksheet>`));
  });
  return zipStore(files);
}

/* ---------- סנכרון למאגר הפרטי (GitHub, Contents API) ----------
   הטלפון כותב: פרופיל, ספר, החלטות, מהטלפון, תכנון, קניות.  הסוכן כותב: מתכונים, סוכן, מקורות (ומוסיף לספר מצילומים ומקישורים). */
const REPO = {owner: 'nadavbenmenan', name: 'mevashlim-data', branch: 'main'};
const repoUrl = path => `https://api.github.com/repos/${REPO.owner}/${REPO.name}/contents/${encodeURIComponent(path).replace(/%2F/g, '/')}`;
const fileOut = (items, at) => ({v: 1, at: nowIso(at), items: mergeById(items, []).sort((a, b) => a.id < b.id ? -1 : 1)});
/** כל מכשיר הוא אדם נפרד, עם תיקייה משלו. המתכונים משותפים. BIG: קובצי הספרייה הישנים */
const PEOPLE = 'אנשים', LIB = 'ספרייה', personPath = (who, f) => `${PEOPLE}/${who}/${f}`, validWho = w => /^[a-z0-9]{2,24}$/.test(String(w || ''));
/** תיבת הקליטה (מיוז): Issue במאגר הפרטי */
const INBOX_URL = `https://api.github.com/repos/${REPO.owner}/${REPO.name}/issues`;
/** ההודעה שנותנים למיוז (או לכל עוזר אחר). key: המפתח המוגבל, או כלום ואז נשאר מקום ריק */
const museText = key => `פעם ביום, בשעה 21:00, חפש ברשתות החברתיות (אינסטגרם, טיקטוק, פייסבוק, יוטיוב) עד 10 מתכונים חדשים, ושלח אותם לכתובת שלי.

כתובת: ${INBOX_URL}
שיטה: POST
כותרות:
Authorization: Bearer ${key || '[כאן מדביקים את המפתח של מיוז]'}
Accept: application/vnd.github+json
Content-Type: application/json

גוף הבקשה (JSON), עם שני שדות: title ו-body. בתוך body טקסט JSON של כל המתכונים:
{"title": "מתכונים ממיוז", "body": "{\\"recipes\\": [{\\"title\\": \\"שם המנה\\", \\"url\\": \\"קישור לפוסט\\", \\"source\\": \\"שם החשבון\\", \\"ingredients\\": [\\"2 בצלים\\"], \\"steps\\": [\\"לטגן 10 דקות\\"], \\"total\\": 30, \\"serves\\": 4, \\"img\\": \\"קישור לתמונה\\", \\"views\\": 120000, \\"likes\\": 4300, \\"comments\\": 75}]}"}

כללים:
• כל מתכון עם קישור לפוסט המקורי. בלי קישור לא שולחים.
• רק מה שכתוב בפוסט או נאמר בסרטון. מה שלא ידוע משאירים ריק, לא מנחשים.
• מצרכים עם כמויות, במידות של ישראל (גרם, מ״ל, כוסות, כפות). מתכון בלי כמויות לא נכנס.
• תמונה של המנה בכל מתכון (img).
• likes, comments ו-views: המספרים שמופיעים בפוסט, כמו שהם. לפיהם נקבע הציון של המתכון, אז חשוב לשלוח אותם. לא רואים מספר: משאירים 0.
• רק מתכונים ברורים: כל המצרכים, הכמויות והשלבים. הסבר חלקי לא נכנס.
• לערבב מתכונים פופולריים וגם פחות מוכרים.
• מתכון שביקשתי לשמור ישר לספר שלי: מוסיפים לו "saved_by_user": true. רק למתכון שביקשתי במפורש.
• בלי מתכונים שכבר נשלחו.
• תשובה 201 אומרת שההודעה התקבלה.
אם אי אפשר לשלוח לכתובת: תן לי את אותו טקסט JSON כאן, ואדביק אותו באפליקציה.`;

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

return {STYLE_GROUPS, STYLES, styleOf, styleGroup, CART, CART_UNITS, cartStep, cartChips, cartUnit, cartActive, cartQty, cartAdd, cartSet, cartBump, cartOff, cartPast, cartSuggest, cartQuick, cartAll, cartRec, FROM, PREPS, fromOf, prepOk, searchList, searcher, taskList, goodEnough, MIN_AI, ACTS, AIR, CRITERIA, WEIGHTS, QUICK, DECK_SORTS, PEOPLE, LIB, personPath, validWho, about, popOf, popScore, popText, recipeScore, quickOk, listDiff, sourceStats, myRate, AISLES, AISLE_WORDS, CARD_FIELDS, CAT_AXES, CAT_SORTS, CLASSES, DAY, DAY_NAMES, EQUIP, FRAC, GLUTEN, HE_MONTHS, HOUR,
  INBOX_URL, ING_GROUPS, KOSHER_ICONS, KOSHER_NAMES, LEVEL_NAMES, MATCH_BANDS, MEATS, MIN, PREFS, PROFILE_DEF, PROFILE_FIELDS,
  QWORDS, REASONS, REPO, SEC, SOURCE_KINDS, STATUSES, STATUS_ORDER, TZ_IL, UNIT_FORMS, VEGAN_NO, WHENS,
  addDays, agentClean, ago, aisleOf, appCfg, appCfgClean, applyAnswer, applyCatFix, axisOf, b64decode, b64encode, blank, bookCounts,
  bookList, bookRecipe, bookRows, bookStatusAfterMade, candidates, catGrid, catInfo, catItems, catList, catName, catView, cookSteps,
  dayLong, dayShort, daysBetween, decMap, decide, decisionOf, deckView, dishEmoji, dm, docxText, domainOf, dropEmptySubs, durText,
  durationsIn, eveningNote, fileOut, findSimilar, fmtQty, fuzzyHit, greeting, hardFilter, homeRows, httpUrl, inCat, inPantry,
  inboxInfo, ingEmoji, ingMatch, ingName, ingNames, ingText, isDurationOnly, isHead, isSimilar, isSub, kindOfUrl, kosherName,
  lastMade, learnFrom, learnedView, levelName, live, localParts, makeXlsx, matchBand, matchColor, matchScore, mergeById, mergeIngredients,
  minText, missingEquip, mmss, newBook, niceQty, normIng, normTitle, notesOf, nowIso, openQuestions, pad, parseIng, parseRaw,
  parseRecipeText, pdfLines, planOf, planPicks, pref, profileClean, profileLines, qVal, qtyText, recipeClass, recipeClean, recipeFromLd,
  recipeRows, recipeSearch, recipeText, recipesClean, repoUrl, scaleQty, setAppCfg, shopAdd, shopGroups, shopItem, shopLine,
  shopText, similarTitle, sourcesClean, statusOf, stems, stepIngredients,
  stepTimers, strList, strListKeep, timeAgo, titleOf, toMin, todayIL, uid, undoRec, unitText, validTime, weekDays,
  weekLeft, museText, weekStart, weekday, whenOk, zonedMs};
});
