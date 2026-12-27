// העתקת קישור, חיפוש וסינון. בלי עוגיות, בלי מעקב ובלי פנייה לאף אתר אחר.
const say = document.createElement('div'); say.id = 'say'; say.setAttribute('role', 'status'); document.body.append(say); let sayT;
const tell = t => { say.textContent = t; clearTimeout(sayT); sayT = setTimeout(() => { say.textContent = ''; }, 5000); };
document.addEventListener('click', async e => {
  if(e.target.closest('[data-print]')) return print();
  const b = e.target.closest('[data-copy]'); if(!b) return; const u = b.dataset.copy;
  try{ await navigator.clipboard.writeText(u); tell('הקישור הועתק'); }catch(x){ prompt('הקישור להעתקה:', u); }
});
const q = document.getElementById('q');
if(q){
  const t = document.getElementById('t'), l = [...document.querySelectorAll('#l > li')], n = document.getElementById('n');
  const run = () => { const w = q.value.toLowerCase().split(/\s+/).filter(Boolean); let c = 0; for(const x of l){ const ok = (!t.value || x.dataset.t.split(' ').includes(t.value)) && w.every(k => x.dataset.s.includes(k)); x.hidden = !ok; if(ok) c++; } n.textContent = c ? c + ' מתכונים' : 'לא נמצאו מתכונים. אפשר לנסות מילה אחרת'; };
  q.addEventListener('input', run); t.addEventListener('change', run); document.getElementById('f').addEventListener('submit', e => e.preventDefault()); if(q.value || t.value) run();
}
