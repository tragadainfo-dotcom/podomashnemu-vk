/* Shared segmented switch. Tool-specific state and calculations stay in each tool. */
window.bindToolSwitch = function (group, onSelect) {
  const buttons = Array.from(group.querySelectorAll('button'));
  const state = button => button.getAttribute('role') === 'tab' ? 'aria-selected' : 'aria-pressed';
  let active = Math.max(0, buttons.findIndex(button => button.getAttribute(state(button)) === 'true'));
  const select = index => {
    if (active === index) return;
    onSelect(index, active);
    active = index;
    buttons.forEach((button, i) => {
      button.setAttribute(state(button), String(i === active));
      button.tabIndex = i === active ? 0 : -1;
    });
  };
  buttons.forEach((button, i) => {
    button.tabIndex = i === active ? 0 : -1;
    button.addEventListener('click', () => select(i));
    button.addEventListener('keydown', event => {
      const last = buttons.length - 1;
      const next = {
        ArrowLeft: i === 0 ? last : i - 1,
        ArrowRight: i === last ? 0 : i + 1,
        Home: 0, End: last,
      }[event.key];
      if (next === undefined) return;
      event.preventDefault();
      select(next);
      buttons[next].focus();
    });
  });
};
