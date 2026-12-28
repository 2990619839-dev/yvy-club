(() => {
  'use strict';

  const grid = document.querySelector('.person-grid');
  if (grid) {
    const cards = Array.from(grid.children).filter((child) => child.classList.contains('person-card'));
    if (cards.length > 1) {
      for (let index = cards.length - 1; index > 0; index -= 1) {
        const swapIndex = Math.floor(Math.random() * (index + 1));
        [cards[index], cards[swapIndex]] = [cards[swapIndex], cards[index]];
      }
      cards.forEach((card, index) => {
        card.style.setProperty('--index', String(index));
        const number = card.querySelector('.person-card__no');
        if (number) number.textContent = `N° ${String(index + 1).padStart(2, '0')}`;
        grid.appendChild(card);
      });
    }
  }

  const lightbox = document.getElementById('offlineLightbox');
  if (!lightbox) return;

  const lightboxImage = lightbox.querySelector('.offline-lightbox__image');
  const lightboxCaption = lightbox.querySelector('.offline-lightbox__caption');
  const closeButton = lightbox.querySelector('.offline-lightbox__close');
  let opener = null;

  function closeLightbox() {
    if (lightbox.hidden) return;
    lightbox.hidden = true;
    document.body.classList.remove('offline-lightbox-open');
    if (lightboxImage) {
      lightboxImage.removeAttribute('src');
      lightboxImage.alt = '';
    }
    if (lightboxCaption) lightboxCaption.textContent = '';
    if (opener && typeof opener.focus === 'function') opener.focus();
    opener = null;
  }

  document.addEventListener('click', (event) => {
    const portrait = event.target.closest('.portrait');
    if (!portrait || !portrait.closest('.person-grid')) return;
    const sourceImage = portrait.querySelector('img');
    const href = portrait.getAttribute('href') || '';
    const source = href && href !== '#' ? href : sourceImage ? sourceImage.src : '';
    if (!source) return;

    event.preventDefault();
    opener = portrait;
    lightboxImage.src = source;
    lightboxImage.alt = sourceImage ? sourceImage.alt || '' : '';
    lightboxCaption.textContent = lightboxImage.alt;
    lightbox.hidden = false;
    document.body.classList.add('offline-lightbox-open');
    closeButton.focus();
  });

  closeButton.addEventListener('click', closeLightbox);
  lightbox.addEventListener('click', (event) => {
    if (event.target === lightbox) closeLightbox();
  });
  document.addEventListener('keydown', (event) => {
    if (event.key === 'Escape' && !lightbox.hidden) closeLightbox();
  });
})();
