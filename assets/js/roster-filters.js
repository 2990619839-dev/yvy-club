(() => {
  'use strict';

  const root = document.getElementById('rosterFilters');
  const mount = document.getElementById('rosterMount');
  const empty = document.getElementById('filterEmpty');
  if (!root || !mount) return;

  const groups = Array.from(root.querySelectorAll('[data-filter-group]'));

  function datasetKey(groupKey) {
    return 'filter' + groupKey.charAt(0).toUpperCase() + groupKey.slice(1);
  }

  function applyFilters() {
    const selected = new Map();
    groups.forEach((group) => {
      const groupKey = group.dataset.filterGroup;
      const values = new Set(
        Array.from(group.querySelectorAll('.filter-chip[aria-pressed="true"]')).map(
          (chip) => chip.dataset.filterOption
        )
      );
      selected.set(datasetKey(groupKey), values);
    });

    const cards = Array.from(mount.querySelectorAll('.person-card'));
    let visible = 0;

    cards.forEach((card) => {
      let matches = true;
      selected.forEach((values, key) => {
        if (!matches) return;
        const tags = (card.dataset[key] || '').split('|').filter(Boolean);
        if (!tags.some((tag) => values.has(tag))) matches = false;
      });
      card.hidden = !matches;
      if (matches) visible += 1;
    });

    const count = mount.querySelector('.roster__count');
    if (count) count.textContent = `共 ${visible} 位成员`;

    if (empty) {
      empty.hidden = !(cards.length > 0 && visible === 0);
    }
  }

  root.addEventListener('click', (event) => {
    const chip = event.target.closest('.filter-chip');
    if (!chip) return;
    const pressed = chip.getAttribute('aria-pressed') === 'true';
    chip.setAttribute('aria-pressed', pressed ? 'false' : 'true');
    applyFilters();
  });

  // Live updates rewrite #rosterMount; reapply the current selection without
  // resetting the filter controls outside it.
  const observer = new MutationObserver(applyFilters);
  observer.observe(mount, { childList: true });

  applyFilters();
})();
