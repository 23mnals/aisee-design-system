(() => {
  const cache = new Map();
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
  const timers = new WeakMap();

  function asset(src, format) {
    const key = format + ':' + src;
    if (!cache.has(key)) {
      const request = fetch(src).then(response => {
        if (!response.ok) throw new Error('Artwork could not be loaded.');
        return format === 'svg' ? response.text() : response.blob();
      });
      cache.set(key, request);
      request.catch(() => cache.delete(key));
    }
    return cache.get(key);
  }

  function legacyCopy(text) {
    const active = document.activeElement;
    const selection = document.getSelection();
    const ranges = Array.from({ length: selection.rangeCount }, (_, i) => selection.getRangeAt(i).cloneRange());
    const field = document.createElement('textarea');
    field.value = text;
    field.readOnly = true;
    field.style.cssText = 'position:fixed;left:-9999px;top:0';
    document.body.append(field);
    field.select();
    const copied = document.execCommand('copy');
    field.remove();
    active?.focus({ preventScroll: true });
    selection.removeAllRanges();
    ranges.forEach(range => selection.addRange(range));
    if (!copied) throw new Error('Clipboard permission was not granted.');
  }

  async function copy(button, format, content, status) {
    if (button.getAttribute('aria-busy') === 'true') return;
    const sourceKey = button.dataset.copyKey;
    const label = button.querySelector('[data-copy-label]');
    clearTimeout(timers.get(button));
    button.setAttribute('aria-busy', 'true');
    button.dataset.copyState = 'copying';
    label.textContent = 'Copying…';
    const current = () => sourceKey === button.dataset.copyKey;
    try {
      // Start the clipboard write in the click's user-activation task. Promise
      // representations keep first-click copying working while the asset loads.
      if (navigator.clipboard?.write && window.ClipboardItem) {
        if (format === 'png') {
          await navigator.clipboard.write([new ClipboardItem({ 'image/png': content })]);
        } else {
          const representations = { 'text/plain': content.then(svg => new Blob([svg], { type: 'text/plain' })) };
          if (ClipboardItem.supports?.('image/svg+xml')) {
            representations['image/svg+xml'] = content.then(svg => new Blob([svg], { type: 'image/svg+xml' }));
          }
          await navigator.clipboard.write([new ClipboardItem(representations)]);
        }
      } else if (format === 'svg') {
        const text = await content;
        if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(text);
        else legacyCopy(text);
      } else {
        throw new Error('Image copying needs a browser with clipboard support.');
      }
      if (!current()) return;
      button.dataset.copyState = 'copied';
      label.textContent = 'Copied';
      status.textContent = format === 'svg' ? 'SVG source copied' : 'PNG image copied';
      timers.set(button, setTimeout(() => {
        if (!current()) return;
        delete button.dataset.copyState;
        label.textContent = format.toUpperCase();
        status.textContent = status.dataset.idle || '';
      }, 2000));
    } catch (error) {
      if (!current()) return;
      button.dataset.copyState = 'error';
      label.textContent = format.toUpperCase();
      status.textContent = 'Copy failed. Allow clipboard access, then try again.';
    } finally {
      // Always release the busy state, even if a pose changed mid-copy.
      button.removeAttribute('aria-busy');
    }
  }

  function animate(element, keyframes, options) {
    if (reduced.matches) return;
    element.getAnimations().filter(animation => animation.id === 'character-pose').forEach(animation => animation.cancel());
    const animation = element.animate(keyframes, options);
    animation.id = 'character-pose';
  }

  function engage(card, stage, preload) {
    card.addEventListener('pointerenter', preload);
    card.addEventListener('focusin', preload);
    stage.addEventListener('pointerdown', event => {
      if (finePointer.matches || !event.isPrimary) return;
      card.classList.add('is-touching');
    });
    for (const event of ['pointerup', 'pointercancel', 'pointerleave']) {
      stage.addEventListener(event, () => card.classList.remove('is-touching'));
    }
  }

  // Preview-only eye layer. Source assets and copied poses remain unchanged.
  function followEyes(card, art, image) {
    let overlay, pupil, geometry, frame = 0, target, position, active = false;
    const ns = 'http://www.w3.org/2000/svg';
    function reset() {
      active = false;
      cancelAnimationFrame(frame);
      frame = 0;
      if (overlay) overlay.hidden = true;
    }
    function tick() {
      frame = 0;
      if (!active || !pupil) return;
      position.x += (target.x - position.x) * .2;
      position.y += (target.y - position.y) * .2;
      pupil.setAttribute('cx', position.x);
      pupil.setAttribute('cy', position.y);
      if (Math.abs(target.x - position.x) + Math.abs(target.y - position.y) > .01) frame = requestAnimationFrame(tick);
    }
    card.addEventListener('pointermove', event => {
      if (!geometry || reduced.matches || !finePointer.matches || event.pointerType === 'touch' || !image.complete) return;
      overlay.hidden = false;
      const matrix = pupil.parentNode.getScreenCTM();
      if (!matrix) return;
      const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
      const dx = point.x - geometry.centerX, dy = point.y - geometry.centerY;
      // Smoothly saturate toward the cursor, with the eye contour clipping edges.
      const distance = Math.hypot(dx / geometry.rangeX, dy / geometry.rangeY);
      const divisor = Math.max(1, distance);
      target = { x: geometry.centerX + dx / divisor, y: geometry.centerY + dy / divisor };
      active = true;
      if (!frame) frame = requestAnimationFrame(tick);
    });
    card.addEventListener('pointerleave', reset);
    reduced.addEventListener('change', reset);
    document.addEventListener('visibilitychange', () => { if (document.hidden) reset(); });
    return variant => {
      reset();
      overlay?.remove();
      geometry = variant.eye;
      if (!geometry) return;
      overlay = document.createElementNS(ns, 'svg');
      overlay.classList.add('eye-follow');
      overlay.setAttribute('aria-hidden', 'true');
      overlay.setAttribute('viewBox', `0 0 ${variant.width} ${variant.height}`);
      const clipId = card.id + '-eye-clip';
      overlay.innerHTML = `<g transform="${geometry.transform || ''}"><defs><clipPath id="${clipId}"><path d="${geometry.path}"/></clipPath></defs><path d="${geometry.path}" fill="${geometry.fill}"/><g clip-path="url(#${clipId})"><circle r="${geometry.r}" fill="#111111"/></g></g>`;
      pupil = overlay.querySelector('circle');
      position = { x: geometry.cx, y: geometry.cy };
      pupil.setAttribute('cx', position.x);
      pupil.setAttribute('cy', position.y);
      overlay.hidden = true;
      art.append(overlay);
    };
  }

  window.AISEECharacters = { asset, copy, animate, engage, followEyes };
})();
