/* Embedded tools use the app's screen bar. Direct links get its equivalent. */
(() => {
  if (window.self === window.top) {
    const titles = {
      'sous-vide': 'Калькулятор су-вид',
      'casing-workbench': 'Оболочки и батоны',
      'casing-capacity': 'Фаршеёмкость оболочек',
      'sausage-batons': 'Калькулятор батонов',
      'curing-journal': 'Журнал вяления',
    };
    const name = window.location.pathname.split('/').pop().replace(/\.html$/, '');
    const nav = document.createElement('nav');
    nav.className = 'tool-direct-nav';
    nav.setAttribute('aria-label', 'Навигация инструмента');
    const bar = document.createElement('div');
    bar.className = 'tool-screen-bar';
    const link = document.createElement('a');
    link.className = 'tool-nav-back';
    link.href = '../?section=tools';
    link.textContent = 'Назад';
    const title = document.createElement('h1');
    title.className = 'tool-bar-title';
    title.textContent = titles[name] || document.title;
    bar.append(link, title);
    nav.append(bar);
    document.body.prepend(nav);
  }
  document.body.classList.add('tool-navigation-ready');
})();
