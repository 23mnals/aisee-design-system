import { useLayoutEffect, useRef, useState } from 'react';
import { createRoot } from 'react-dom/client';
import AIseeInkCursor from '../../src/components/AIseeInkCursor';
import './AIseeInkCursor.demo.css';

type Point = { x: number; y: number };
const navItems = ['Overview', 'Components', 'Motion'] as const;
type NavItem = typeof navItems[number];

function SidebarSelectionPreview({ color }: { color: string }) {
  const [selected, setSelected] = useState<NavItem>('Overview');
  const navRef = useRef<HTMLElement>(null);
  const dotRef = useRef<HTMLSpanElement>(null);
  const labelsRef = useRef<Partial<Record<NavItem, HTMLSpanElement | null>>>({});
  const selectedRef = useRef<NavItem>('Overview');
  const positionRef = useRef<Point | null>(null);
  const frameRef = useRef(0);

  function measure(item: NavItem): Point | null {
    const nav = navRef.current, label = labelsRef.current[item];
    if (!nav || !label) return null;
    const navRect = nav.getBoundingClientRect();
    const labelRect = label.getBoundingClientRect();
    return {
      x: labelRect.right - navRect.left + 13,
      y: labelRect.top + labelRect.height / 2 - navRect.top,
    };
  }

  function place(point: Point, scale = 1) {
    const dot = dotRef.current;
    if (!dot) return;
    positionRef.current = point;
    dot.style.transform = `translate3d(${point.x}px, ${point.y}px, 0) translate(-50%, -50%) scale(${scale})`;
    dot.classList.add('is-ready');
  }

  useLayoutEffect(() => {
    const snap = () => {
      cancelAnimationFrame(frameRef.current);
      const point = measure(selectedRef.current);
      if (point) place(point);
    };
    snap();
    const observer = new ResizeObserver(snap);
    if (navRef.current) observer.observe(navRef.current);
    navItems.forEach(item => {
      const label = labelsRef.current[item];
      if (label) observer.observe(label);
    });
    window.addEventListener('resize', snap);
    return () => {
      cancelAnimationFrame(frameRef.current);
      observer.disconnect();
      window.removeEventListener('resize', snap);
    };
  }, []);

  function select(item: NavItem) {
    if (item === selectedRef.current) return;
    const end = measure(item);
    if (!end) return;
    cancelAnimationFrame(frameRef.current);
    const start = positionRef.current || measure(selectedRef.current) || end;
    selectedRef.current = item;
    setSelected(item);
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      place(end);
      return;
    }

    // The indicator arcs out from the labels and returns at the new selection.
    const distance = Math.abs(end.y - start.y);
    const outsideX = Math.max(start.x, end.x) + Math.min(34, Math.max(18, distance * .24));
    const c1 = { x: outsideX, y: start.y + (end.y - start.y) * .12 };
    const c2 = { x: outsideX, y: end.y - (end.y - start.y) * .12 };
    const cubic = (a: number, b: number, c: number, d: number, t: number) =>
      (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t ** 2 * c + t ** 3 * d;
    let began = 0;
    const tick = (now: number) => {
      if (!began) began = now;
      const progress = Math.min((now - began) / 520, 1);
      const eased = progress < .5 ? 4 * progress ** 3 : 1 - (-2 * progress + 2) ** 3 / 2;
      place({
        x: cubic(start.x, c1.x, c2.x, end.x, eased),
        y: cubic(start.y, c1.y, c2.y, end.y, eased),
      }, 1 + .12 * Math.sin(Math.PI * progress));
      if (progress < 1) frameRef.current = requestAnimationFrame(tick);
      else frameRef.current = 0;
    };
    frameRef.current = requestAnimationFrame(tick);
  }

  return <section className="ink-demo__selection-stage" aria-labelledby="ink-demo-selection-title">
    <div className="ink-demo__selection-heading">
      <h2 id="ink-demo-selection-title">Sidebar selection path <span className="aisee-content-new" data-updated-at="2026-12-01">NEW</span></h2>
      <p>Click a different item to watch the dot travel between selections.</p>
    </div>
    <nav ref={navRef} className="ink-demo__nav" aria-label="Sidebar selection preview">
      <span ref={dotRef} className="ink-demo__selection-dot" style={{ backgroundColor: color }} aria-hidden="true" />
      {navItems.map(item => <button
        className="ink-demo__nav-item"
        type="button"
        key={item}
        aria-current={selected === item ? 'page' : undefined}
        onClick={() => select(item)}
      ><span ref={element => { labelsRef.current[item] = element; }}>{item}</span></button>)}
    </nav>
  </section>;
}

function App() {
  const [enabled, setEnabled] = useState(true);
  const [color, setColor] = useState('#111111');
  return <main data-aisee-config={JSON.stringify([{scope:'Global website effect',component:'AIseeInkCursor',props:{enabled,color}}])}>
    <header>
      <h1>Ink Cursor <span className="aisee-content-new" data-updated-at="2026-10-14">NEW</span></h1>
      <p>An optional site-wide cursor effect based on the AIsee About v37 cursor. Try the sidebar selection path below, then move, click, scroll and use Tab to inspect the cursor.</p>
    </header>
    <div className="ink-demo__controls">
      <label><input type="checkbox" checked={enabled} onChange={event => setEnabled(event.target.checked)} /> Enable cursor</label>
      <label>Ink color <input type="color" value={color} onChange={event => setColor(event.target.value)} /></label>
    </div>
    <SidebarSelectionPreview color={color} />
    <section className="ink-demo__stage" aria-label="Cursor interaction preview">
      <div className="ink-demo__row"><button type="button">Button target</button><a href="#usage">Link target</a></div>
      <label htmlFor="ink-demo-input">Text field keeps the system text cursor</label>
      <input id="ink-demo-input" placeholder="Type here" />
      <div className="ink-demo__scroll" tabIndex={0} aria-label="Scrollable cursor test area">
        <p>Scroll inside this panel while the pointer stays still.</p>
        <div aria-hidden="true" />
        <button type="button">Button after scrolling</button>
      </div>
    </section>
    <section id="usage" className="ink-demo__usage">
      <h2>Usage</h2>
      <pre><code>{`// In a React or Next.js shared layout, mount once:
<AIseeInkCursor />

// Optional site control and ink color:
<AIseeInkCursor enabled={cursorEnabled} color="#111111" />`}</code></pre>
      <p>Use one instance per document. Remove an older custom cursor before enabling this effect. Standalone HTML and iframes each manage their own document.</p>
      <p>Fine pointers only; text fields, keyboard navigation, touch and reduced-motion preferences keep appropriate native behavior. This preview affects only its own document.</p>
      <p>The sidebar selection path above runs in this demo. Integrating it into an application requires a separate navigation implementation.</p>
    </section>
    <AIseeInkCursor enabled={enabled} color={color} />
  </main>;
}

createRoot(document.getElementById('ink-cursor-demo')!).render(<App />);
