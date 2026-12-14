const labels = {en:'Alpha Research Lab', zh:'Alpha 研究灵感'};
function update(language) {
  const locale = language === 'zh' ? 'zh' : 'en';
  for (const link of document.querySelectorAll('[data-alpha-nav]')) link.textContent = labels[locale];
}
let initial = 'en';
try { initial = localStorage.getItem('ponyma777:language') || 'en'; } catch {}
update(initial);
for (const button of document.querySelectorAll('.language-switch [data-lang]')) button.addEventListener('click', () => update(button.dataset.lang));
window.addEventListener('storage', event => { if (event.key === 'ponyma777:language' || event.key === null) update(event.newValue); });
