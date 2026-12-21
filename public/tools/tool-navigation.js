/* The app supplies its own back button when tools are opened inside it. */
if (window.self === window.top) {
  const nav = document.createElement('nav');
  nav.className = 'tool-direct-nav';
  nav.setAttribute('aria-label', 'Навигация инструмента');
  const link = document.createElement('a');
  link.className = 'tool-nav-back';
  link.href = '../?section=tools';
  link.textContent = 'Назад';
  nav.append(link);
  document.body.classList.add('tool-direct-view');
  document.body.prepend(nav);
}
