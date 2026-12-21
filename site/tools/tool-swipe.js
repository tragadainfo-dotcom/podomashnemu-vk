/* The same horizontal gesture for each segmented control in Tools. */
(() => {
  const selector = '.tool-switch';
  const activeSelector = '[aria-selected="true"],[aria-pressed="true"]';
  let gesture = null;
  let ignoreClick = null;
  const groupOf = event => event.target instanceof Element && event.target.closest(selector);

  document.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0) return;
    ignoreClick = null;
    const group = groupOf(event);
    if (!group) return;
    group.classList.add('tool-switch-pointer');
    const buttons = Array.from(group.children).filter(node => node.matches('button:not(:disabled)'));
    const active = buttons.findIndex(node => node.matches(activeSelector));
    const index = active >= 0 ? active : buttons.indexOf(event.target.closest('button'));
    if (buttons.length < 2 || index < 0) return;
    const position = buttons[index].offsetLeft;
    gesture = {
      id: event.pointerId, x: event.clientX, y: event.clientY, group, buttons, index,
      min: buttons[0].offsetLeft - position,
      max: buttons[buttons.length - 1].offsetLeft - position,
      dragging: false,
    };
  }, {passive: true});

  function reset() {
    const current = gesture;
    gesture = null;
    if (current) {
      current.group.classList.remove('tool-swipe-dragging');
      current.group.style.removeProperty('--switch-drag');
    }
    return current;
  }

  document.addEventListener('pointermove', event => {
    if (!gesture || event.pointerId !== gesture.id) return;
    const { group, min, max } = gesture;
    const dx = event.clientX - gesture.x;
    const dy = event.clientY - gesture.y;
    if (!gesture.dragging) {
      if (Math.abs(dy) >= 10 && Math.abs(dy) >= Math.abs(dx)) { reset(); return; }
      if (Math.abs(dx) < 10 || Math.abs(dx) < Math.abs(dy) * 1.3) return;
      gesture.dragging = true;
      group.classList.add('tool-swipe-dragging');
      try { group.setPointerCapture(event.pointerId); } catch (_) {}
    }
    const offset = Math.max(min, Math.min(max, dx));
    group.style.setProperty('--switch-drag', offset + 'px');
  }, {passive: true});

  document.addEventListener('pointerup', event => {
    if (!gesture || event.pointerId !== gesture.id) return;
    const current = reset();
    if (!current.dragging) return;
    ignoreClick = current.group;
    if (current.group.contains(document.activeElement)) document.activeElement.blur();
    const dx = event.clientX - current.x;
    const threshold = Math.max(24, Math.min(54, current.group.clientWidth * 0.14));
    if (Math.abs(dx) < threshold) return;
    const next = current.buttons[current.index + Math.sign(dx)];
    if (next && next.isConnected) next.click();
  }, {passive: true});

  document.addEventListener('pointercancel', event => {
    if (gesture && event.pointerId === gesture.id) reset();
  }, {passive: true});
  document.addEventListener('lostpointercapture', event => {
    if (gesture && event.pointerId === gesture.id && event.target === gesture.group) reset();
  }, {passive: true});
  document.addEventListener('keydown', event => {
    if (event.key === 'Tab') {
      document.querySelectorAll('.tool-switch-pointer').forEach(group => group.classList.remove('tool-switch-pointer'));
    } else {
      groupOf(event)?.classList.remove('tool-switch-pointer');
    }
  }, true);

  document.addEventListener('keydown', event => {
    if (event.defaultPrevented || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    const group = groupOf(event);
    if (!group) return;
    const buttons = Array.from(group.children).filter(node => node.matches('button:not(:disabled)'));
    const from = buttons.indexOf(event.target);
    if (from < 0 || buttons.length < 2) return;
    const next = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1
      : (buttons.length + from + (event.key === 'ArrowRight' ? 1 : -1)) % buttons.length;
    event.preventDefault();
    buttons[next].click();
    buttons[next].focus({preventScroll:true});
  });

  // Some browsers synthesize a click on release after a drag. Keep regular taps
  // and keyboard activation; ignore only the pointer click from this gesture.
  document.addEventListener('click', event => {
    if (!ignoreClick || !event.isTrusted || event.detail === 0 || groupOf(event) !== ignoreClick) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    ignoreClick = null;
  }, true);
})();
