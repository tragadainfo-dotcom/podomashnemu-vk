(() => {
 const toggle = document.querySelector('.curing-preset-toggle');
 if (toggle) {
  const list = document.getElementById(toggle.getAttribute('aria-controls'));
  toggle.addEventListener('click', () => {
   toggle.setAttribute('aria-expanded', toggle.getAttribute('aria-expanded') === 'false' ? 'true' : 'false');
  });
  list?.addEventListener('click', event => {
   if (!event.target.closest('button[data-preset]') || !matchMedia('(max-width:600px)').matches) return;
   toggle.setAttribute('aria-expanded', 'false');
   toggle.focus({ preventScroll: true });
  });
 }
 for (const preview of document.querySelectorAll('[data-mirror]')) {
  const source = document.getElementById(preview.dataset.mirror);
  if (!source) continue;
  const sync = () => {
   const value = source.textContent.trim();
   preview.textContent = (preview.hasAttribute('data-mirror-score') ? value.match(/\d+\s*\/\s*100/)?.[0] : value) || '…';
  };
  new MutationObserver(sync).observe(source, { subtree: true, childList: true, characterData: true });
  sync();
 }
 document.querySelector('.curing-overview-top a')?.addEventListener('click', event => {
  event.preventDefault();
  const results = document.getElementById('curing-results');
  results.focus({ preventScroll: true });
  results.scrollIntoView({ block: 'start' });
 });
})();
