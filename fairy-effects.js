(() => {
  'use strict';

  const holder = document.getElementById('fairy-effects');
  const fairy = document.getElementById('hidden-fairy');
  if (!holder || !fairy) return;

  const random = (min, max) => Math.random() * (max - min) + min;
  const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  if (!reduceMotion) {
    for (let i = 0; i < 8; i += 1) {
      const petal = document.createElement('i');
      petal.className = 'falling-petal';
      petal.style.left = `${random(1, 98)}%`;
      petal.style.animationDuration = `${random(16, 27)}s`;
      petal.style.animationDelay = `${-random(0, 25)}s`;
      petal.style.opacity = `${random(.48, .9)}`;
      holder.appendChild(petal);
    }

    for (let i = 0; i < 7; i += 1) {
      const star = document.createElementNS('http://www.w3.org/2000/svg', 'svg');
      star.setAttribute('viewBox', '0 0 24 24');
      star.setAttribute('class', 'twinkle-star');
      star.setAttribute('aria-hidden', 'true');
      star.style.left = `${random(3, 96)}%`;
      star.style.top = `${random(5, 93)}%`;
      star.style.animationDelay = `${-random(0, 3)}s`;
      star.innerHTML = '<path d="M12 1.5L14.7 9.3L22.5 12L14.7 14.7L12 22.5L9.3 14.7L1.5 12L9.3 9.3Z" fill="#fff3b0" stroke="#d8b86b" stroke-width="1"/>';
      holder.appendChild(star);
    }
  }

  fairy.style.left = `${random(4, 88)}vw`;
  fairy.style.top = `${random(12, 78)}vh`;
  const button = fairy.querySelector('button');
  button?.addEventListener('click', () => {
    fairy.classList.toggle('is-found');
    button.setAttribute('aria-label', fairy.classList.contains('is-found') ? 'Hadita encontrada' : 'Encontraste una hadita');
  });
})();
