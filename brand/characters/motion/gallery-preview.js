(() => {
  'use strict';

  const panel = document.getElementById('collection-panel');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const svgNamespace = 'http://www.w3.org/2000/svg';
  let active;
  let frame;
  let hoverTimer;

  function stop() {
    clearTimeout(hoverTimer);
    cancelAnimationFrame(frame);
    if (!active) return;
    active.art.removeAttribute('data-motion-playing');
    active.figure?.remove();
    active = null;
  }

  function available(preview, manual) {
    return !panel.hidden && !document.hidden && !preview.card.hidden
      && (manual || (!reduced.matches && preview.card.matches(':hover')));
  }

  async function play(preview, manual) {
    if (!available(preview, manual)) return;
    stop();
    const playback = { ...preview, manual };
    active = playback;
    try {
      const { card, art, motion } = playback;
      const source = await AISEECharacters.asset(motion.src, 'svg');
      if (active !== playback) return;
      if (!available(playback, manual)) {
        stop();
        return;
      }
      const figure = new DOMParser().parseFromString(source, 'image/svg+xml').documentElement;
      if (figure.namespaceURI !== svgNamespace || figure.localName !== 'svg') {
        throw new Error('Invalid character artwork');
      }
      figure.classList.add('character-motion-art');
      figure.setAttribute('aria-hidden', 'true');
      figure.setAttribute('focusable', 'false');
      playback.figure = art.appendChild(figure);
      const draw = AISEEHandbookMotion[card.id](figure);
      const start = performance.now();
      draw(motion.start);
      art.setAttribute('data-motion-playing', '');

      function advance(now) {
        const elapsed = (now - start) / 1000;
        if (elapsed >= motion.duration || !available(playback, manual)) {
          stop();
          return;
        }
        draw(motion.start + elapsed);
        frame = requestAnimationFrame(advance);
      }

      frame = requestAnimationFrame(advance);
    } catch (error) {
      if (active !== playback) return;
      stop();
      console.warn('Could not play ' + preview.card.id, error);
      if (manual) preview.status.textContent = 'Motion preview unavailable.';
    }
  }

  function bind(card, stage, art, { title, motion }, status) {
    const preview = { card, art, motion, status };
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'character-motion-trigger';
    button.setAttribute('aria-label', 'Play ' + title + ' preview');
    stage.append(button);
    button.addEventListener('click', () => play(preview, true));
    card.addEventListener('pointerenter', event => {
      if (event.pointerType !== 'mouse' || reduced.matches) return;
      clearTimeout(hoverTimer);
      hoverTimer = setTimeout(() => play(preview, false), 140);
    });
    card.addEventListener('pointerleave', () => {
      clearTimeout(hoverTimer);
      if (active?.card === card && !active.manual) stop();
    });
  }

  new MutationObserver(() => { if (panel.hidden) stop(); })
    .observe(panel, { attributes: true, attributeFilter: ['hidden'] });
  reduced.addEventListener('change', stop);
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  window.AISEEHandbookPreview = { bind };
})();
