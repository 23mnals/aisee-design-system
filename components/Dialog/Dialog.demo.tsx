import { useRef, useState, type ReactNode } from 'react';
import { createRoot } from 'react-dom/client';
import { Button } from '../../src/components/Button';
import { Checkbox } from '../../src/components/Checkbox';
import {
  Dialog,
  DialogDetailRow,
  DialogDetails,
  DialogNotice,
  DialogSummary,
  type DialogProps,
} from '../../src/components/Dialog';
import { EmptyStateIllustration } from '../../src/components/EmptyStateIllustration';
import { Input } from '../../src/components/Input';
import { Toast, ToastViewport } from '../../src/components/Toast';
import { DialogScenariosDemo } from './DialogScenarios.demo';
import { DialogExample } from './DialogExample.demo';
import { dialogUsage } from './DialogUsage.demo';
import '../../src/tokens/tokens.css';
import '../../src/styles/base.css';
import '../../src/styles/components.css';
import './Dialog.demo.css';
import './DialogScenarios.demo.css';

type Scenario = 'create' | 'details' | 'choice' | 'credits' | 'split';

const scenarios: Array<{ id: Scenario; title: string; structure: string; example: string }> = [
  { id: 'create', title: 'Short form', structure: 'Standard · Form', example: 'Create, edit, input a URL' },
  { id: 'details', title: 'Tracking details', structure: 'Standard · Details', example: 'Actionable or read-only state' },
  { id: 'choice', title: 'Choice workflow', structure: 'Standard · Selection', example: 'Choose a tracking method' },
  { id: 'credits', title: 'Insufficient balance', structure: 'Centered · Summary', example: 'Top up or use free mode' },
  { id: 'split', title: 'Multi-section editor', structure: 'Split · Form', example: 'Complex settings and editing' },
];

function App() {
  const [scenario, setScenario] = useState<Scenario | null>(null);
  const [url, setUrl] = useState('');
  const [hosted, setHosted] = useState(true);
  const [readOnlyDetails, setReadOnlyDetails] = useState(false);
  const [toastOpen, setToastOpen] = useState(false);
  const [toastMessage, setToastMessage] = useState('Action completed');
  const inputRef = useRef<HTMLInputElement>(null);
  const close = () => setScenario(null);
  const open = (next: Scenario) => {
    setScenario(next);
    if (next === 'create' || next === 'split') requestAnimationFrame(() => inputRef.current?.focus());
  };
  const finish = (message = 'Changes saved') => {
    close();
    setToastOpen(false);
    requestAnimationFrame(() => {
      setToastMessage(message);
      setToastOpen(true);
    });
  };

  const common: Pick<DialogProps, 'open' | 'onClose'> = { open: scenario !== null, onClose: close };
  let activeDialog: ReactNode = null;

  if (scenario === 'create') activeDialog = <Dialog
    {...common}
    className="dialog-demo--form"
    title="Create analysis"
    description="Add the website you want aisee to analyze."
    onClick={event => { if (event.target === event.currentTarget) close(); }}
    footer={<><Button variant="secondary" onClick={close}>Cancel</Button><Button onClick={() => finish('Analysis created')}>Confirm</Button></>}
  >
    <Input ref={inputRef} label="Website URL" type="url" placeholder="https://example.com" value={url} onChange={event => setUrl(event.target.value)} />
  </Dialog>;

  if (scenario === 'details') activeDialog = <Dialog
    {...common}
    size="sm"
    headingSize="sm"
    title="Tracking details"
    notice={readOnlyDetails ? <DialogNotice tone="danger">Tracking stopped. Existing data remains available in read-only mode.</DialogNotice> : undefined}
    footerLayout="stacked"
    footer={readOnlyDetails ? undefined : <><Button variant="secondary" onClick={() => finish('Tracking mode changed')}>Switch to extension tracking · Free</Button><Button variant="danger" onClick={close}>Stop hosted tracking</Button></>}
  >
    <DialogDetails>
      <DialogDetailRow label="Method" value={readOnlyDetails ? 'Hosted (stopped)' : 'Hosted'} />
      <DialogDetailRow label="Started" value="2025-05-20 14:30" />
      {readOnlyDetails ? <>
        <DialogDetailRow label="Collected data" value="Kept · read-only" />
        <DialogDetailRow label="Stop reason" value="Original post deleted" valueTone="danger" />
      </> : <>
        <DialogDetailRow label="Frequency" value="Smart · auto-adjusts" />
        <DialogDetailRow label="Spent today" value="5 Credits" />
      </>}
      <DialogDetailRow label="Total spent · 3 days" value="15 Credits" />
    </DialogDetails>
  </Dialog>;

  if (scenario === 'choice') activeDialog = <Dialog
    {...common}
    size="sm"
    headingSize="sm"
    title="Track this reply"
    description="Choose how aisee follows this reply's performance."
    footerLayout="split"
    footer={<><Button variant="secondary" onClick={close}>Cancel</Button><Button variant="dark" onClick={() => finish('Tracking started')}>Start {hosted ? 'hosted' : 'extension'} tracking</Button></>}
  >
    <div className="dialog-demo-choices">
      <div className={`dialog-demo-choice${!hosted ? ' is-selected' : ''}`} onClick={() => setHosted(false)}>
        <Checkbox checked={!hosted} onChange={() => setHosted(false)} label="Extension tracking" />
        <span>Free · refreshes when the browser extension opens the page.</span>
      </div>
      <div className={`dialog-demo-choice${hosted ? ' is-selected' : ''}`} onClick={() => setHosted(true)}>
        <Checkbox checked={hosted} onChange={() => setHosted(true)} label="Hosted tracking · Recommended" />
        <span>24/7 cloud monitoring · 5 Credits per reply / day.</span>
      </div>
      <DialogSummary><strong>Estimated cost (next 7 days)</strong><span>14 Credits</span></DialogSummary>
    </div>
  </Dialog>;

  if (scenario === 'credits') activeDialog = <Dialog
    {...common}
    layout="centered"
    title="Not enough credits"
    description="This reply will cost ~14 Credits over the next 7 days — more than your current balance."
    illustration={<EmptyStateIllustration name="no-credit" size={64} />}
    footerLayout="stacked"
    footer={<><Button variant="secondary" onClick={() => finish('Extension tracking selected')}>Use extension tracking · Free</Button><Button variant="dark" onClick={() => finish('Top up selected')}>Top up credits</Button></>}
  >
    <DialogSummary>
      <DialogDetailRow label="Est. spend · 7d" value="~14 credits" />
      <DialogDetailRow label="Current balance" value="6 credits" valueTone="muted" />
    </DialogSummary>
  </Dialog>;

  if (scenario === 'split') activeDialog = <Dialog
    {...common}
    layout="split"
    size="lg"
    className="dialog-demo--form"
    title="Edit tracking rule"
    description="Use split layout only when one task has several local sections."
    sidebar={<nav className="dialog-demo-sidebar"><button className="is-current">Basics</button><button>Schedule</button><button>Notifications</button></nav>}
    footer={<><Button variant="secondary" onClick={close}>Cancel</Button><Button onClick={() => finish('Tracking rule saved')}>Save changes</Button></>}
  >
    <div className="dialog-demo-form">
      <Input ref={inputRef} label="Rule name" defaultValue="Priority reply tracking" />
      <Input label="Source URL" placeholder="https://example.com/post" />
    </div>
  </Dialog>;

  return <main>
    <h1>Dialog</h1>
    <p className="intro">Reusable dialogs for focused decisions, forms and details. Choose a scenario, try it, then use its composition code.</p>

    <DialogScenariosDemo />

    <h2 className="aisee-content-heading">Classification <span className="aisee-content-new" data-updated-at="2026-09-17" aria-label="New or updated content">NEW</span></h2>
    <section className="dialog-demo-taxonomy">
      <article><strong>1 · Shell</strong><span>Standard · Centered · Split</span></article>
      <article><strong>2 · Content</strong><span>Form · Choice · Details · Summary</span></article>
      <article><strong>3 · Intent</strong><span>Create · Edit · Upgrade · Manage</span></article>
    </section>
    <p className="dialog-demo-guidance">Use structure for the component API. Function names belong to examples and product copy. Destructive yes/no decisions continue to use Confirmation Dialog.</p>

    <section className="dialog-demo-additional">
    <h2 className="aisee-content-heading">Additional patterns <span className="aisee-content-new" data-updated-at="2026-11-03" aria-label="New or updated content">NEW</span></h2>
    <div className="dialog-demo-examples">
      {scenarios.map(item => <DialogExample key={item.id} title={item.title} structure={item.structure}
        usage={dialogUsage[item.id].usage} code={dialogUsage[item.id].code}>
        {item.id === 'details' && <Checkbox label="Read-only state" checked={readOnlyDetails} onChange={event => setReadOnlyDetails(event.target.checked)} />}
        <Button size="sm" variant="secondary" aria-label={`Open ${item.title}`} onClick={() => open(item.id)}>Open dialog</Button>
      </DialogExample>)}
    </div>

    </section>
    <h2 className="aisee-content-heading">Selection rule <span className="aisee-content-new" data-updated-at="2026-09-17" aria-label="New or updated content">NEW</span></h2>
    <section className="dialog-demo-spec">
      <p><strong>Standard</strong> for short forms, choices and details. <strong>Centered</strong> for a single decision with illustration and summary. <strong>Split</strong> only for a bounded multi-section task; use a page or drawer when navigation is persistent or the work is long.</p>
      <p>The product scenarios above cover illustrated decisions and plan management. These additional patterns cover forms, stateful details, choices, balance recovery and split editing. Optional illustration, notice, sidebar, close control and footer compose independently. Footer supports inline, split and stacked actions.</p>
    </section>

    <section className="dialog-demo-usage" aria-labelledby="dialog-usage-title">
      <h2 id="dialog-usage-title">How to use</h2>
      <ol>
        <li><strong>Preview</strong> — open a dialog and try its controls.</li>
        <li><strong>Code</strong> — copy the React example for that scenario.</li>
        <li><strong>Connect</strong> — control <code>open</code> in the parent, set it to <code>false</code> in <code>onClose</code>, and connect action callbacks to your existing flow.</li>
      </ol>
      <p>Examples use the existing Dialog API. Keep business data and success/error handling in the caller. Use the page header’s <strong>Copy for AI</strong> for guidance on integration.</p>
    </section>

    {activeDialog}
    <ToastViewport><Toast open={toastOpen} duration={5000} onDismiss={() => setToastOpen(false)}>{toastMessage}</Toast></ToastViewport>
  </main>;
}

createRoot(document.getElementById('dialog-demo')!).render(<App />);
