import { build } from 'vite';
import { fileURLToPath } from 'node:url';
import { buildWorkbenchControls } from '../brand/characters/build-preview.mjs';

// Bundle the actual React component for the existing static preview server and Pages.
// Keep generated files beside the HTML so a checkout opens without a separate dev server.
for (const [component, bundle] of [['AIseeInkCursor', 'ink-cursor-demo'], ['AutomationRunner', 'automation-runner-demo'], ['ThinkingIndicator', 'thinking-indicator-demo'], ['ConfirmationDialog', 'confirmation-dialog-demo'], ['TooltipToast', 'tooltip-toast-demo'], ['SidebarNavigation', 'sidebar-navigation-demo'], ['PlanCardCurrent', 'plan-card-demo'], ['FeatureOverview', 'feature-overview-demo'], ['SegmentedChoice', 'segmented-choice-demo'], ['Card', 'card-demo'], ['Toggle', 'toggle-demo'], ['Button', 'button-demo'], ['Badge', 'badge-demo'], ['Steps', 'steps-demo'], ['EmptyState', 'empty-state-demo'], ['ToggleSelectionGroup', 'toggle-selection-demo'], ['StatCardCurrent', 'stat-card-demo'], ['CreditBar', 'credit-bar-demo'], ['Dialog', 'dialog-demo']]) {
await build({
  configFile: false,
  publicDir: false,
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  build: {
    emptyOutDir: false,
    outDir: fileURLToPath(new URL(`../components/${component}/`, import.meta.url)),
    lib: {
      entry: fileURLToPath(new URL(`../components/${component}/${component}.demo.tsx`, import.meta.url)),
      name: `Aisee${component}Demo`,
      formats: ['iife'],
      fileName: () => `${bundle}.js`,
      cssFileName: bundle,
    },
  },
});

}

await build({
  configFile: false,
  publicDir: false,
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  build: {
    emptyOutDir: false,
    outDir: fileURLToPath(new URL('../ui_kits/webapp/', import.meta.url)),
    lib: {
      entry: fileURLToPath(new URL('../ui_kits/webapp/WebAppSidebar.demo.tsx', import.meta.url)),
      name: 'AiseeWebAppSidebar',
      formats: ['iife'],
      fileName: () => 'webapp-sidebar.js',
      cssFileName: 'webapp-sidebar',
    },
  },
});

await buildWorkbenchControls();
