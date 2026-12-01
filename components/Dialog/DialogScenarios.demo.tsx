import { useState, type ReactNode } from 'react';
import { DialogExample } from './DialogExample.demo';
import { dialogUsage } from './DialogUsage.demo';
import { Button } from '../../src/components/Button';
import { Checkbox } from '../../src/components/Checkbox';
import { Dialog, DialogNotice } from '../../src/components/Dialog';
import { Toast, ToastViewport } from '../../src/components/Toast';
import automation from '../../assets/dialog-scenarios/automation.png';
import subscription from '../../assets/dialog-scenarios/subscription.png';
import growthLoop from '../../assets/dialog-scenarios/growth-loop.svg';
import credits from '../../assets/dialog-scenarios/credits.svg';
import cancel from '../../assets/dialog-scenarios/cancel.svg';
import infoWarning from '../../assets/dialog-scenarios/info-warning.svg';
import infoNeutral from '../../assets/dialog-scenarios/info-neutral.svg';

// Figma-derived scenario examples for the component preview.
const scenes = [
  { id: 'switch', name: 'Account / Switch Mode', label: 'Switch account mode', content: 'Confirm', actions: 'Trailing', title: 'Switch to “Multi-account”?', description: 'Choose a sending account or use the project default. Sending waits until a matching account is signed in. Existing tasks will keep their assigned accounts.' },
  { id: 'leave', name: 'Automation / Leave Warning', label: 'Leave warning', content: 'Confirm', actions: 'Split', title: 'Automation will pause if you close this tab', description: 'This is the last open AIsee tab. Scheduled publishing and managed replies will stop until you reopen AIsee.' },
  { id: 'cancel', name: 'Subscription / Cancel Confirm', label: 'Cancel subscription', content: 'Confirm', actions: 'Full', title: 'Cancel subscription?', description: <>If you continue, your subscription will be set to <span className="dialog-scene__danger-text">cancel</span> at the end of your current billing period.</> },
  { id: 'enable', name: 'Automation / Enable Confirm', label: 'Enable automation', content: 'Illustrated', actions: 'Trailing', title: 'Keep AIsee open while automation runs', description: 'Automation uses this browser session. It will pause if all AIsee tabs are closed, the browser quits, or this device goes to sleep.' },
  { id: 'resubscribe', name: 'Subscription / Resubscribe', label: 'Restore subscription', content: 'Subscription', actions: 'WidePrimary', title: 'Restore full access', description: <>Resubscribe to Growth Loop to continue scanning, publishing, engagement, and automation.<small>Restores access to your existing Aisee project.</small></> },
  { id: 'manage', name: 'Subscription / Manage Plan', label: 'Manage plan', content: 'ManagePlan', actions: 'None', title: 'Manage Plan', description: undefined },
] as const;
type SceneId = typeof scenes[number]['id'];

export function DialogScenariosDemo() {
  const [selected, setSelected] = useState<SceneId>('switch');
  const [open, setOpen] = useState(false);
  const [showClose, setShowClose] = useState(true);
  const [showNotice, setShowNotice] = useState(true);
  const [showIllustration, setShowIllustration] = useState(true);
  const [narrow, setNarrow] = useState(false);
  const [acknowledged, setAcknowledged] = useState(false);
  const [toast, setToast] = useState('');
  const scene = scenes.find(item => item.id === selected)!;
  const close = () => setOpen(false);
  const launch = (id: SceneId) => { setSelected(id); setAcknowledged(false); setToast(''); setOpen(true); };
  const finish = (message: string) => { close(); setToast(`Demo: ${message}`); };
  const action = (label: string, variant: 'secondary' | 'dark' | 'danger', onClick = close, disabled = false) => <Button variant={variant} onClick={onClick} disabled={disabled}>{label}</Button>;
  let footer: ReactNode;
  if (selected === 'switch') footer = <>{action('Keep current', 'secondary')}{action('Switch mode', 'dark', () => finish('Switched to Multi-account'))}</>;
  if (selected === 'leave') footer = <>{action('Turn off automation', 'danger', () => finish('Automation turned off'))}{action('Keep automation on', 'dark')}</>;
  if (selected === 'cancel') footer = action('Confirm Cancellation', 'danger', () => finish('Subscription cancelled'));
  if (selected === 'enable') footer = <>{action('Cancel', 'secondary')}{action('Turn on automation', 'dark', () => finish('Automation enabled'), !acknowledged)}</>;
  if (selected === 'resubscribe') footer = <>{action('Not now', 'secondary')}{action('Resubscribe for $99/month', 'dark', () => finish('Subscription restored'))}</>;

  let illustration: ReactNode;
  if (selected === 'enable' && showIllustration) illustration = <img src={automation} alt="" width={64} height={64} />;
  if (selected === 'resubscribe') illustration = <div className="dialog-scene__offer">
    {showIllustration && <img src={subscription} alt="" width={64} height={64} />}
    <span className="dialog-scene__plan-pill">Growth Loop</span>
    <div className="dialog-scene__price">$99<span>/month</span></div>
  </div>;
  let notice: ReactNode;
  if (showNotice && selected === 'leave') notice = <DialogNotice tone="warning" icon={<img src={infoWarning} alt="" />}>Tasks due while AIsee is closed may be missed.</DialogNotice>;
  if (showNotice && selected === 'cancel') notice = <DialogNotice icon={<img src={infoNeutral} alt="" />}>Your plan will automatically end on <strong>Oct 20, 2026.</strong></DialogNotice>;

  return <section className="dialog-scenarios" aria-labelledby="dialog-scenarios-title">
    <h2 id="dialog-scenarios-title" className="aisee-content-heading">Scenario templates <span className="aisee-content-new" data-updated-at="2026-12-01">NEW</span></h2>
    <p className="dialog-scenarios__intro">Six product scenarios built from one Dialog base. Preview the interaction or view its React composition.</p>
    <div className="dialog-scenarios__options"><span className="dialog-scenarios__options-label">Preview options</span>
    <div className="dialog-scenarios__controls" aria-label="Template preview options">
      <Checkbox label="Close button" checked={showClose} onChange={event => setShowClose(event.target.checked)} />
      <Checkbox label="Notice" checked={showNotice} onChange={event => setShowNotice(event.target.checked)} />
      <Checkbox label="Illustration" checked={showIllustration} onChange={event => setShowIllustration(event.target.checked)} />
      <Checkbox label="Narrow · 360px" checked={narrow} onChange={event => setNarrow(event.target.checked)} />
    </div>
    </div>
    <div className="dialog-scenarios__list">
      {scenes.map(item => <DialogExample key={item.id} title={item.label}
        structure={`${item.content} · ${item.actions === 'None' ? 'No footer' : item.actions}`}
        usage={dialogUsage[item.id].usage} code={dialogUsage[item.id].code}>
        <Button size="sm" variant="secondary" onClick={() => launch(item.id)} aria-label={`Preview ${item.label}`}>Open dialog</Button>
      </DialogExample>)}
    </div>
    <p className="dialog-scenarios__note">Actions are simulated. Preview options apply where relevant and do not change the code recipes; the resubscribe scenario has no close button in the source design.<a href="https://www.figma.com/design/tv7gTsQn6OipGVwHG8z0mX/aisee?node-id=11381-1956" target="_blank" rel="noreferrer">View Figma components</a></p>

    <Dialog open={open} onClose={close} title={scene.title} description={scene.description}
      layout={selected === 'enable' || selected === 'resubscribe' ? 'centered' : 'standard'}
      className={`dialog-scene dialog-scene--${selected}${narrow ? ' dialog-scene--narrow' : ''}`}
      closeable={showClose && selected !== 'resubscribe'} closeLabel="Close dialog"
      illustration={illustration} notice={notice} footer={footer}
      data-actions={scene.actions} data-content={scene.content}
      onClick={event => { if (event.target === event.currentTarget) close(); }}>
      {selected === 'enable' ? <div className="dialog-scene__acknowledgement">
        <Checkbox checked={acknowledged} onChange={event => setAcknowledged(event.target.checked)} label="I understand that automation requires at least one AIsee tab to remain open." />
      </div> : selected === 'resubscribe' ? <div className="dialog-scene__benefits">
        <div><img src={growthLoop} alt="" /><span><strong>Full access to all features</strong><small>Analysis, Growth, Engage, Publish, Verify, and Automation included.</small></span></div>
        <div><img src={credits} alt="" /><span><strong>8,000 <span>cr /mo</span></strong><small>Use credits across the full platform.</small></span></div>
      </div> : selected === 'manage' ? <div className="dialog-scene__plan">
        <div className="dialog-scene__plan-caption">Current Plan<span className="dialog-scene__selected" aria-label="Current plan">✓</span></div>
        <div className="dialog-scene__plan-heading"><img src={growthLoop} width={28} height={28} alt="" /><strong>Growth Loop</strong><span className="dialog-scene__credits"><img src={credits} alt="" />Subscription Credits: 8000</span></div>
        <dl><div><dt>Next Charge Amount:</dt><dd>$99</dd></div><div><dt>Next Session:</dt><dd>Jul 21, 2026</dd></div></dl>
        <Button variant="danger" icon={<img src={cancel} alt="" />} onClick={() => finish('Plan cancelled')}>Cancel Plan</Button>
      </div> : null}
    </Dialog>
    <ToastViewport><Toast open={Boolean(toast)} duration={4000} onDismiss={() => setToast('')}>{toast}</Toast></ToastViewport>
  </section>;
}
