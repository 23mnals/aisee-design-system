import { useId, useRef, useState, type ReactNode } from 'react';

/** Documentation chrome only; the preview continues to use the existing Dialog. */
export function DialogExample({ title, structure, usage, code, children }: {
  title: string; structure: string; usage: string; code: string; children: ReactNode;
}) {
  const id = useId();
  const [view, setView] = useState<'preview' | 'code'>('preview');
  const [copyState, setCopyState] = useState<'idle' | 'copying' | 'copied' | 'error'>('idle');
  const tabs = useRef<Array<HTMLButtonElement | null>>([]);
  const copyCode = async () => {
    setCopyState('copying');
    try {
      await navigator.clipboard.writeText(code);
      setCopyState('copied');
    } catch {
      setCopyState('error');
    }
  };
  return <article className="dialog-example" aria-label={`${title} example`}>
    <div className="dialog-example__toolbar">
      <div className="dialog-example__tabs" role="tablist" aria-label={`${title} example view`}>
        {(['preview', 'code'] as const).map((name, index) => <button key={name} type="button"
          ref={node => { tabs.current[index] = node; }} role="tab" id={`${id}-${name}-tab`}
          aria-selected={view === name} aria-controls={`${id}-${name}`} tabIndex={view === name ? 0 : -1}
          onClick={() => { setView(name); setCopyState('idle'); }}
          onKeyDown={event => {
            if (!['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
            event.preventDefault();
            const next = event.key === 'Home' ? 0 : event.key === 'End' ? 1 : 1 - index;
            setView(next ? 'code' : 'preview');
            setCopyState('idle');
            tabs.current[next]?.focus();
          }}>{name === 'preview' ? 'Preview' : 'Code'}</button>)}
      </div>
      <span className="dialog-example__format">{view === 'code' ? 'React · TSX' : structure}</span>
    </div>
    <div id={`${id}-preview`} role="tabpanel" aria-labelledby={`${id}-preview-tab`} hidden={view !== 'preview'}>
      <div className="dialog-example__preview">
        <div><h3>{title}</h3><p>{usage}</p></div>
        <div className="dialog-example__actions">{children}</div>
      </div>
    </div>
    <div id={`${id}-code`} role="tabpanel" aria-labelledby={`${id}-code-tab`} hidden={view !== 'code'}>
      <div className="dialog-example__code-heading"><h3>{title}</h3>
        <button type="button" className="dialog-example__copy" aria-label={`Copy ${title} code`}
          disabled={copyState === 'copying'} onClick={copyCode}>
          <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></svg>
          {copyState === 'copying' ? 'Copying…' : copyState === 'copied' ? 'Copied' : 'Copy code'}
        </button>
      </div>
      <p className="dialog-example__code-note">Composition example using the current Dialog API. Preview-specific styling and product assets stay in this local demo.</p>
      <pre tabIndex={0} aria-label={`${title} React example`}><code>{code}</code></pre>
      <span className="dialog-example__status" role="status">{copyState === 'error' ? 'Copy unavailable. Select the code above and copy it manually.' : copyState === 'copied' ? 'Code copied to clipboard.' : ''}</span>
    </div>
  </article>;
}
