import { createRoot } from 'react-dom/client';
import { Dropdown, type DropdownItem } from '../../src/components/Dropdown';
import { SegmentedChoice } from '../../src/components/SegmentedChoice';
import '../../src/tokens/tokens.css';
import '../../src/styles/components.css';

type Layer = 'colour' | 'shape' | 'outline' | 'gaze' | 'hat' | 'wear' | 'pose';
type Accessory = 'hat' | 'wear' | 'prop';
type Axis = { min: number; max: number; value: number; valueText: string };
type Controls = {
  selection: Record<Layer, string | undefined>;
  colours: Record<Accessory, string>;
  hasColour: Record<Accessory, boolean>;
  x: Axis;
  y: Axis;
};
type Actions = {
  select: (layer: Layer, value: string) => void;
  colour: (layer: Accessory, value: string) => void;
  gaze: (axis: 'x' | 'y', value: number) => void;
};

const palette = [
  ['#C9FE12', 'Lemon green'], ['#A5D500', 'Lime green'], ['#D3F6A8', 'Pale green'],
  ['#43C65D', 'Fresh green'], ['#426746', 'Deep green'], ['#FCEB63', 'Pale yellow'],
  ['#FFDD06', 'Bright yellow'], ['#90F4F8', 'Pale cyan'], ['#A7CBF6', 'Pale blue'],
  ['#4353FF', 'Bright blue'], ['#A7ACF6', 'Periwinkle'], ['#8D57EA', 'Violet'],
  ['#FFB9B9', 'Pale pink'], ['#FF88B5', 'Bright pink'], ['#FC594C', 'Coral'],
  ['#E93A2C', 'Red'], ['#FF7A06', 'Orange'], ['#EC5212', 'Red-orange'],
  ['#EFF2F6', 'Mist grey'], ['#E1E9F2', 'Blue-grey'], ['#111111', 'Ink black'],
] as const;

const toOptions = (entries: [string, string][]): DropdownItem[] =>
  entries.map(([id, label]) => ({ id, label }));
const shapes = toOptions([['rounded', 'Rounded'], ['pointed', 'Pointed']]);
const outlines = toOptions([['off', 'Off'], ['on', 'On']]);
const presets = toOptions([['centre', 'Forward'], ['left', 'Left'], ['right', 'Right'], ['up', 'Up'], ['down', 'Down']]);

const customPresets = [...presets, { id: 'custom', label: 'Custom gaze', disabled: true }];

const colourOptions: DropdownItem[] = [
  { id: '', label: 'Original' },
  ...palette.map(([id, label]) => ({
    id, label, leading: <span className="accent-swatch" style={{ backgroundColor: id }} />,
  })),
];

const accessories = [
  {
    layer: 'hat', accent: 'hat', label: 'Headwear', colourLabel: 'Headwear colour',
    options: toOptions([['', 'None'], ['cap', 'Cap'], ['goggles', 'Goggles'], ['crown', 'Crown'],
      ['sprout', 'Sprout'], ['chef', 'Chef hat'], ['party', 'Party hat']]),
  },
  {
    layer: 'wear', accent: 'wear', label: 'Clothing', colourLabel: 'Clothing colour',
    options: toOptions([['', 'None'], ['scarf', 'Scarf']]),
  },
  {
    layer: 'pose', accent: 'prop', label: 'Gestures & props', colourLabel: 'Prop colour',
    options: toOptions([['relaxed', 'Relaxed'], ['wave', 'Wave'], ['book', 'Book'],
      ['magnifier', 'Magnifier'], ['pencil', 'Pencil'], ['checklist', 'Checklist']]),
  },
] as const;

function GazeSlider({ axis, range, onChange }: {
  axis: 'x' | 'y';
  range: Axis;
  onChange: (value: number) => void;
}) {
  const vertical = axis === 'y';
  const id = `workbench-gaze-${axis}`;
  const step = 0.1;
  return <div className="gaze-control">
    <label className="aisee-field__label" htmlFor={id}>{vertical ? 'Vertical gaze' : 'Horizontal gaze'}</label>
    <input id={id} type="range" min={range.min} max={range.max} step={step} value={range.value}
      aria-valuetext={range.valueText} onChange={event => onChange(event.currentTarget.valueAsNumber)}
      onKeyDown={event => {
        if (!vertical || (event.key !== 'ArrowUp' && event.key !== 'ArrowDown')) return;
        event.preventDefault();
        const next = range.value + (event.key === 'ArrowUp' ? -step : step);
        onChange(Math.max(range.min, Math.min(range.max, Math.round(next * 10) / 10)));
      }} />
    <div className="gaze-ends" aria-hidden="true">
      <span>{vertical ? 'Up' : 'Left'}</span><span>{vertical ? 'Down' : 'Right'}</span>
    </div>
  </div>;
}

function WorkbenchControls({ controls, actions }: { controls: Controls; actions: Actions }) {
  const { selection, colours, hasColour } = controls;
  return <>
    <section className="workbench-section" aria-labelledby="workbench-body-heading">
      <h3 id="workbench-body-heading">Body</h3>
      <fieldset className="workbench-palette">
        <legend className="aisee-field__label">Body colour</legend>
        <div className="workbench-swatches">
          {palette.map(([colour, name]) => <label className="swatch" key={colour} title={`${name} ${colour}`}>
            <input type="radio" name="workbench-body-colour" value={colour} aria-label={`${name} ${colour}`}
              checked={selection.colour === colour} onChange={() => actions.select('colour', colour)} />
            <span aria-hidden="true" style={{ backgroundColor: colour }} />
          </label>)}
        </div>
      </fieldset>
      <div className="workbench-pair">
        <SegmentedChoice label="Body shape" options={shapes} value={selection.shape} onValueChange={value => actions.select('shape', value)} />
        <SegmentedChoice label="Body outline" options={outlines} value={selection.outline} onValueChange={value => actions.select('outline', value)} />
      </div>
    </section>
    <section className="workbench-section" aria-labelledby="workbench-gaze-heading">
      <h3 id="workbench-gaze-heading">Gaze</h3>
      <Dropdown ariaLabel="Gaze preset" items={selection.gaze ? presets : customPresets} value={selection.gaze ?? 'custom'}
        onValueChange={value => actions.select('gaze', value)} />
      <div className="workbench-pair gaze-adjustments">
        <GazeSlider axis="x" range={controls.x} onChange={value => actions.gaze('x', value)} />
        <GazeSlider axis="y" range={controls.y} onChange={value => actions.gaze('y', value)} />
      </div>
    </section>
    <section className="workbench-section" aria-labelledby="workbench-accessories-heading">
      <h3 id="workbench-accessories-heading">Accessories</h3>
      {accessories.map(({ layer, accent, label, colourLabel, options }) => <div className="workbench-pair accessory-row" key={layer}>
        <div className="workbench-field">
          <span className="aisee-field__label">{label}</span>
          <Dropdown ariaLabel={label} items={options} value={selection[layer]} onValueChange={value => actions.select(layer, value)} />
        </div>
        {hasColour[accent] && <div className="workbench-field">
          <span className="aisee-field__label">{colourLabel}</span>
          <Dropdown ariaLabel={colourLabel} items={colourOptions} value={colours[accent]} className="accessory-colour"
            filterable filterPlaceholder="Find a colour" fluidHover={false} gapClick={false} onValueChange={value => actions.colour(accent, value)} />
        </div>}
      </div>)}
    </section>
  </>;
}

export function mount(element: HTMLElement, actions: Actions) {
  const root = createRoot(element);
  return (controls: Controls) => root.render(<WorkbenchControls controls={controls} actions={actions} />);
}

export function describeColour(value: string) {
  return `${palette.find(([colour]) => colour === value)?.[1]} ${value}`;
}
