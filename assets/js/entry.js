(() => {
  'use strict';

  const gate = document.getElementById('entryGate');
  const button = document.getElementById('entryButton');
  if (!gate || !button) return;

  document.body.classList.add('entry-open');
  let leaving = false;

  const keepFocusOnEntry = (event) => {
    if (event.key !== 'Tab' || leaving) return;
    event.preventDefault();
    button.focus({ preventScroll: true });
  };

  document.addEventListener('keydown', keepFocusOnEntry);
  window.setTimeout(() => {
    if (!leaving && !gate.hidden) button.focus({ preventScroll: true });
  }, 80);

  button.addEventListener('click', () => {
    if (leaving) return;
    leaving = true;

    document.body.classList.remove('entry-open');
    gate.classList.add('is-leaving');
    gate.setAttribute('aria-hidden', 'true');

    window.setTimeout(() => {
      gate.hidden = true;
      gate.classList.remove('is-leaving');
      document.removeEventListener('keydown', keepFocusOnEntry);
    }, 700);
  });
})();
