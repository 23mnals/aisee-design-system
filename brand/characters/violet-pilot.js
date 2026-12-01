(() => {
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let serial = 0;
  function mount(host, initial = 'neutral') {
    let selected = initial, svg, eye, pupil, props, blinkTimer, frame, blinkAnimations = [], visible = true;
    let position = { x: 316.517, y: 27.2861 }, target = { ...position };
    const key = 'violet-' + (++serial);
    function restore() {
      cancelAnimationFrame(frame); frame = 0;
      position = target = { x: 316.517, y: 27.2861 };
      pupil?.setAttribute('x', position.x); pupil?.setAttribute('y', position.y);
    }
    function blink() {
      if (!eye || reduced.matches || document.hidden || !visible) return;
      blinkAnimations.forEach(a => a.cancel());
      blinkAnimations = [eye.animate([
        { transform: 'scaleY(1)', opacity: 1 },
        { transform: 'scaleY(.025)', opacity: 0, offset: .42 },
        { transform: 'scaleY(.025)', opacity: 0, offset: .56 },
        { transform: 'scaleY(1)', opacity: 1 }
      ], { duration: 230, easing: 'ease-in-out' }), svg.querySelector('.closed-eye').animate([
        { opacity: 0 }, { opacity: 1, offset: .42 }, { opacity: 1, offset: .56 }, { opacity: 0 }
      ], { duration: 230, easing: 'ease-in-out' })];
    }
    function schedule() {
      clearTimeout(blinkTimer);
      if (!visible || document.hidden || reduced.matches) return;
      blinkTimer = setTimeout(() => { blink(); schedule(); }, 3800 + Math.random() * 2000);
    }
    function setVariant(id, animate = true) {
      selected = id;
      if (!props) return;
      const shown = id === 'magnifier';
      props.getAnimations().forEach(a => a.cancel());
      props.style.opacity = shown ? '1' : '0';
      if (animate && !reduced.matches) props.animate([{ opacity: shown ? 0 : 1 }, { opacity: shown ? 1 : 0 }], { duration: 180, easing: 'ease-out' });
      svg.setAttribute('aria-label', shown ? 'The Detective with magnifier' : 'The Detective, neutral');
      // The body and face nodes stay mounted and untouched when a prop changes.
    }
    const ready = Promise.all([
      AISEECharacters.asset('vectors/violet/neutral.svg', 'svg'),
      AISEECharacters.asset('vectors/violet/magnifier.svg', 'svg')
    ]).then(([neutral, accessory]) => {
      const parser = new DOMParser();
      svg = parser.parseFromString(neutral, 'image/svg+xml').documentElement;
      svg.classList.add('violet-figure');
      const source = parser.parseFromString(accessory, 'image/svg+xml').documentElement;
      props = document.createElementNS(svg.namespaceURI, 'g'); props.classList.add('variant-parts');
      ['arms','prop','hands'].forEach(id => props.append(source.querySelector('#' + id).cloneNode(true)));
      svg.append(props);
      const expression = svg.querySelector('#expression');
      eye = document.createElementNS(svg.namespaceURI, 'g'); eye.classList.add('live-eye');
      while (expression.firstChild) eye.append(expression.firstChild);
      expression.append(eye);
      eye.style.transformOrigin = '320px 29.5856px';
      const closed = document.createElementNS(svg.namespaceURI, 'path');
      closed.setAttribute('d', 'M316.5 29.6 Q320 31.4 323.5 29.6'); closed.setAttribute('fill','none');
      closed.setAttribute('stroke','#111'); closed.setAttribute('stroke-width','.5'); closed.setAttribute('stroke-linecap','round');
      closed.classList.add('closed-eye'); closed.style.opacity = '0'; expression.append(closed);
      pupil = svg.querySelector('#pupil');
      // Every mounted instance gets private clipping IDs.
      for (const node of svg.querySelectorAll('[clip-path]')) node.setAttribute('clip-path', node.getAttribute('clip-path').replace('#eye-clip', '#' + key + '-eye-clip'));
      for (const node of svg.querySelectorAll('[id]')) node.id = key + '-' + node.id;
      host.append(svg); host.classList.add('pilot-ready'); setVariant(selected, false); schedule();
      return svg;
    }).catch(() => { host.dataset.pilotError = 'true'; });
    const surface = host.closest('.stage') || host;
    function tick() {
      position.x += (target.x - position.x) * .22; position.y += (target.y - position.y) * .22;
      pupil.setAttribute('x', position.x); pupil.setAttribute('y', position.y);
      frame = 0;
      if (Math.abs(target.x-position.x)+Math.abs(target.y-position.y)>.005) frame=requestAnimationFrame(tick);
    }
    surface.addEventListener('pointermove', event => {
      if (!pupil || reduced.matches || event.pointerType === 'touch') return;
      const matrix = eye.getScreenCTM(); if (!matrix) return;
      const p = new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse());
      target = { x: Math.max(316.6,Math.min(320.1,p.x-1.65)), y: Math.max(27.65,Math.min(28.3,p.y-1.64)) };
      if (!frame) frame=requestAnimationFrame(tick);
    });
    surface.addEventListener('pointerenter', () => { blink(); });
    surface.addEventListener('pointerleave', restore);
    const observer = new IntersectionObserver(entries => { visible=entries[0].isIntersecting; if (!visible) restore(); schedule(); });
    observer.observe(host);
    const suspend = () => { restore(); blinkAnimations.forEach(a=>a.cancel()); schedule(); };
    reduced.addEventListener('change', suspend); document.addEventListener('visibilitychange', suspend);
    window.addEventListener('pagehide',()=>{ clearTimeout(blinkTimer);cancelAnimationFrame(frame);observer.disconnect(); },{once:true});
    return { ready, setVariant, blink };
  }
  window.AISEEViolet = { mount };
})();
