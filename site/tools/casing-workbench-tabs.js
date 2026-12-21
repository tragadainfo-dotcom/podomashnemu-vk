(() => {
  const modes = ['simple', 'pro'];
  const tabs = modes.map(mode => document.getElementById('tab-' + mode));
  const panels = modes.map(mode => document.getElementById('pane-' + mode));
  const shared = ['farceInput', 'batonWeightInput', 'allowanceInput'];
  let active = 0;

  function select(index) {
    if (index === active) return;
    for (const id of shared) {
      const source = document.getElementById(modes[active] + '-' + id);
      const target = document.getElementById(modes[index] + '-' + id);
      target.value = source.value;
      target.dispatchEvent(new Event('input', { bubbles: true }));
    }
    active = index;
    tabs.forEach((tab, i) => {
      tab.setAttribute('aria-selected', String(i === active));
      tab.tabIndex = i === active ? 0 : -1;
      panels[i].hidden = i !== active;
    });
  }
  tabs.forEach((tab, i) => {
    tab.addEventListener('click', () => select(i));
    tab.addEventListener('keydown', event => {
      if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
      event.preventDefault();
      const target = event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length - 1 : 1 - i;
      select(target);
      tabs[target].focus();
    });
  });
})();
