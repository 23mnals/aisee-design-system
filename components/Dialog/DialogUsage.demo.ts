// Composition recipes use the public API. They deliberately do not ship the local Figma skin.
const example = (name: string, imports: string, props: string, bindings: string, body: string) => `import { ${imports} } from '@aisee/design-system';
${props.includes('ReactNode') ? "import type { ReactNode } from 'react';\n" : ''}import '@aisee/design-system/styles.css';

type Props = {
  open: boolean;
  onClose: () => void;
${props}
};

export function ${name}({ open, onClose${bindings ? `, ${bindings}` : ''} }: Props) {
  return (
${body.split('\n').map(line => `    ${line}`).join('\n')}
  );
}`;

export const dialogUsage: Record<string, { usage: string; code: string }> = {
  switch: {
    usage: 'Confirm an account-mode change and explain what happens to existing tasks.',
    code: example('SwitchModeDialog', 'Dialog, Button', '  onSwitchMode: () => void;', 'onSwitchMode', `<Dialog open={open} onClose={onClose}
  title="Switch to Multi-account?"
  description="Choose a sending account or use the project default. Existing tasks keep their assigned accounts."
  footer={<>
    <Button variant="secondary" onClick={onClose}>Keep current</Button>
    <Button variant="dark" onClick={onSwitchMode}>Switch mode</Button>
  </>}
/>`),
  },
  leave: {
    usage: 'Warn before leaving a session that still has active automation.',
    code: example('LeaveWarningDialog', 'Dialog, DialogNotice, Button', '  onTurnOff: () => void;', 'onTurnOff', `<Dialog open={open} onClose={onClose}
  title="Automation will pause if you close this tab"
  description="This is the last open AIsee tab. Scheduled publishing and managed replies will stop until you reopen AIsee."
  notice={<DialogNotice tone="warning">Tasks due while AIsee is closed may be missed.</DialogNotice>}
  footerLayout="split"
  footer={<>
    <Button variant="danger" onClick={onTurnOff}>Turn off automation</Button>
    <Button variant="dark" onClick={onClose}>Keep automation on</Button>
  </>}
/>`),
  },
  cancel: {
    usage: 'Explain when cancellation takes effect before the final subscription action.',
    code: example('CancelSubscriptionDialog', 'Dialog, DialogNotice, Button', '  endDate: string;\n  onCancelSubscription: () => void;', 'endDate, onCancelSubscription', `<Dialog open={open} onClose={onClose}
  title="Cancel subscription?"
  description="Your subscription will be set to cancel at the end of the current billing period."
  notice={<DialogNotice>Your plan will end on <strong>{endDate}.</strong></DialogNotice>}
  footerLayout="stacked"
  footer={<Button variant="danger" onClick={onCancelSubscription}>Confirm Cancellation</Button>}
/>`),
  },
  enable: {
    usage: 'Ask users to acknowledge the browser-session requirement before enabling automation.',
    code: example('EnableAutomationDialog', 'Dialog, Checkbox, Button', '  illustration: ReactNode;\n  acknowledged: boolean;\n  onAcknowledgedChange: (value: boolean) => void;\n  onEnable: () => void;', 'illustration, acknowledged, onAcknowledgedChange, onEnable', `<Dialog open={open} onClose={onClose} layout="centered"
  title="Keep AIsee open while automation runs"
  description="Automation pauses if all AIsee tabs close, the browser quits, or the device sleeps."
  illustration={illustration}
  footer={<>
    <Button variant="secondary" onClick={onClose}>Cancel</Button>
    <Button variant="dark" disabled={!acknowledged} onClick={onEnable}>Turn on automation</Button>
  </>}
>
  <Checkbox checked={acknowledged}
    onChange={event => onAcknowledgedChange(event.target.checked)}
    label="I understand that automation requires at least one AIsee tab to remain open."
  />
</Dialog>`),
  },
  resubscribe: {
    usage: 'Restore access after a subscription ends, with benefits and a clear price.',
    code: example('RestoreSubscriptionDialog', 'Dialog, DialogDetails, DialogDetailRow, Button', '  illustration: ReactNode;\n  priceLabel: string;\n  creditLabel: string;\n  onResubscribe: () => void;', 'illustration, priceLabel, creditLabel, onResubscribe', `<Dialog open={open} onClose={onClose} layout="centered" closeable={false}
  title="Restore full access"
  description="Resubscribe to Growth Loop to continue scanning, publishing, engagement, and automation."
  illustration={illustration}
  footer={<>
    <Button variant="secondary" onClick={onClose}>Not now</Button>
    <Button variant="dark" onClick={onResubscribe}>Resubscribe for {priceLabel}</Button>
  </>}
>
  <DialogDetails>
    <DialogDetailRow label="Access" value="All features" />
    <DialogDetailRow label="Monthly credits" value={creditLabel} />
  </DialogDetails>
</Dialog>`),
  },
  manage: {
    usage: 'Show the current plan and billing details, with an action inside the content area.',
    code: example('ManagePlanDialog', 'Dialog, DialogDetails, DialogDetailRow, Button', '  planName: string;\n  credits: string;\n  nextCharge: string;\n  nextDate: string;\n  onCancelPlan: () => void;', 'planName, credits, nextCharge, nextDate, onCancelPlan', `<Dialog open={open} onClose={onClose} title="Manage Plan">
  <DialogDetails>
    <DialogDetailRow label="Current plan" value={planName} />
    <DialogDetailRow label="Subscription credits" value={credits} />
    <DialogDetailRow label="Next charge" value={nextCharge} />
    <DialogDetailRow label="Next session" value={nextDate} />
  </DialogDetails>
  <Button variant="danger" onClick={onCancelPlan}>Cancel Plan</Button>
</Dialog>`),
  },
  create: {
    usage: 'Collect one or two values for a short, focused create or edit task.',
    code: example('ShortFormDialog', 'Dialog, Input, Button', '  url: string;\n  onUrlChange: (value: string) => void;\n  onConfirm: () => void;', 'url, onUrlChange, onConfirm', `<Dialog open={open} onClose={onClose} title="Create analysis"
  description="Add the website you want aisee to analyze."
  footer={<>
    <Button variant="secondary" onClick={onClose}>Cancel</Button>
    <Button onClick={onConfirm}>Confirm</Button>
  </>}
>
  <Input label="Website URL" type="url" placeholder="https://example.com"
    value={url} onChange={event => onUrlChange(event.target.value)} />
</Dialog>`),
  },
  details: {
    usage: 'Inspect tracking information; switch to read-only when tracking has stopped.',
    code: example('TrackingDetailsDialog', 'Dialog, DialogNotice, DialogDetails, DialogDetailRow, Button', '  readOnly: boolean;\n  rows: Array<{ label: string; value: ReactNode }>;\n  onSwitchMethod: () => void;\n  onStop: () => void;', 'readOnly, rows, onSwitchMethod, onStop', `<Dialog open={open} onClose={onClose} size="sm" headingSize="sm"
  title="Tracking details"
  notice={readOnly ? <DialogNotice tone="danger">Tracking stopped. Existing data remains available in read-only mode.</DialogNotice> : undefined}
  footerLayout="stacked"
  footer={readOnly ? undefined : <>
    <Button variant="secondary" onClick={onSwitchMethod}>Switch to extension tracking · Free</Button>
    <Button variant="danger" onClick={onStop}>Stop hosted tracking</Button>
  </>}
>
  <DialogDetails>
    {rows.map(row => <DialogDetailRow key={row.label} label={row.label} value={row.value} />)}
  </DialogDetails>
</Dialog>`),
  },
  choice: {
    usage: 'Compare two tracking methods and confirm one choice before starting.',
    code: example('ChoiceWorkflowDialog', 'Dialog, Checkbox, DialogSummary, Button', '  hosted: boolean;\n  onHostedChange: (value: boolean) => void;\n  estimatedCost: string;\n  onStart: () => void;', 'hosted, onHostedChange, estimatedCost, onStart', `<Dialog open={open} onClose={onClose} size="sm" headingSize="sm"
  title="Track this reply" description="Choose how aisee follows this reply’s performance."
  footerLayout="split"
  footer={<>
    <Button variant="secondary" onClick={onClose}>Cancel</Button>
    <Button variant="dark" onClick={onStart}>Start {hosted ? 'hosted' : 'extension'} tracking</Button>
  </>}
>
  <Checkbox checked={!hosted} onChange={() => onHostedChange(false)} label="Extension tracking" />
  <Checkbox checked={hosted} onChange={() => onHostedChange(true)} label="Hosted tracking" />
  <DialogSummary>Estimated cost (next 7 days): {estimatedCost}</DialogSummary>
</Dialog>`),
  },
  credits: {
    usage: 'Explain a balance shortfall and offer top-up or a free alternative.',
    code: example('InsufficientBalanceDialog', 'Dialog, DialogSummary, DialogDetailRow, EmptyStateIllustration, Button', '  estimatedSpend: string;\n  balance: string;\n  onUseFree: () => void;\n  onTopUp: () => void;', 'estimatedSpend, balance, onUseFree, onTopUp', `<Dialog open={open} onClose={onClose} layout="centered"
  title="Not enough credits"
  description="The estimated cost is higher than your current balance."
  illustration={<EmptyStateIllustration name="no-credit" size={64} />}
  footerLayout="stacked"
  footer={<>
    <Button variant="secondary" onClick={onUseFree}>Use extension tracking · Free</Button>
    <Button variant="dark" onClick={onTopUp}>Top up credits</Button>
  </>}
>
  <DialogSummary>
    <DialogDetailRow label="Est. spend · 7d" value={estimatedSpend} />
    <DialogDetailRow label="Current balance" value={balance} valueTone="muted" />
  </DialogSummary>
</Dialog>`),
  },
  split: {
    usage: 'Edit several related sections in one bounded task. Use a page for longer workflows.',
    code: example('MultiSectionDialog', 'Dialog, Button', '  sectionNavigation: ReactNode;\n  sectionContent: ReactNode;\n  onSave: () => void;', 'sectionNavigation, sectionContent, onSave', `<Dialog open={open} onClose={onClose} layout="split" size="lg"
  title="Edit tracking rule"
  description="Use split layout only when one task has several local sections."
  sidebar={sectionNavigation} sidebarLabel="Tracking rule sections"
  footer={<>
    <Button variant="secondary" onClick={onClose}>Cancel</Button>
    <Button onClick={onSave}>Save changes</Button>
  </>}
>
  {sectionContent}
</Dialog>`),
  },
};
