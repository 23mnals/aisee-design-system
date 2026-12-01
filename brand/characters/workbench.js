// SVG artwork and options imported from the user-provided character-workbench.html.
(() => {
const root = document.getElementById("workbench-panel");

const art = {"body": "M76 165 C77 138 84 101 99 82 C111 68 126 64 140 64 C163 64 181 78 191 98 C199 116 203 142 204 165 Q204 176 192 176 H87 Q76 176 76 165Z", "eye": "M111 109 Q128 92 151 94 Q167 96 179 109 Q166 121 145 123 Q125 123 111 113 Q109 111 111 109Z", "gaze": {"centre": [145, 108], "left": [125, 108], "right": [165, 108], "up": [145, 103.5], "down": [145, 113]}, "defaultColour": "#C9FE12", "hat": {"": "", "cap": "<path d=\"M85 101 C80 90 80 75 87 64 C97 46 122 41 142 46 Q157 49 163 58 C154 62 147 69 133 79 Q112 87 85 101Z\" fill=\"#FFFEF8\"/><defs><clipPath id=\"cap-crown-clip\"><path d=\"M85 101 C80 90 80 75 87 64 C97 46 122 41 142 46 Q157 49 163 58 C154 62 147 69 133 79 Q112 87 85 101Z\"/></clipPath></defs><g clip-path=\"url(#cap-crown-clip)\"><path d=\"M83 63 Q90 79 101 100 L92 105 Q83 91 77 83Z M96 47 Q107 63 118 91 L107 98 Q100 74 89 56Z M119 40 Q135 57 147 76 L137 84 Q126 63 112 43Z M144 40 Q157 47 174 63 L163 69 Q153 58 134 43Z\" fill=\"#FFE455\"/><path d=\"M88 78 Q92 63 100 59 M111 48 Q125 44 139 49\" fill=\"none\" stroke=\"#FFFBE0\" stroke-width=\"1.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></g><path d=\"M85 101 C80 90 80 75 87 64 C97 46 122 41 142 46 Q157 49 163 58 M133 79 Q112 87 85 101\" fill=\"none\" stroke=\"#111111\" stroke-width=\"2.75\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M133 79 C147 69 154 62 163 58 C173 52 181 50 183 53 C187 60 169 74 151 79 Q141 82 133 79Z\" fill=\"#FFFEF8\"/><defs><clipPath id=\"cap-brim-clip\"><path d=\"M133 79 C147 69 154 62 163 58 C173 52 181 50 183 53 C187 60 169 74 151 79 Q141 82 133 79Z\"/></clipPath></defs><g clip-path=\"url(#cap-brim-clip)\"><path d=\"M132 81 C147 68 161 55 180 50 Q174 62 159 71 Q146 79 132 81Z\" fill=\"#FFE455\"/></g><path d=\"M133 79 C147 69 154 62 163 58 C173 52 181 50 183 53 C187 60 169 74 151 79 Q141 82 133 79Z\" fill=\"none\" stroke=\"#111111\" stroke-width=\"2.65\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>", "goggles": "<path d=\"M99 75 L89 111 M184 74 L197 111 M135 69 Q144 61 153 68\" fill=\"none\" stroke=\"#111111\" stroke-width=\"2.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><g transform=\"rotate(-19 115 68)\"><ellipse cx=\"115\" cy=\"68\" rx=\"25\" ry=\"15\" fill=\"#FFE455\" stroke=\"#111111\" stroke-width=\"2.6\"/><path d=\"M95 68 C94 54 135 54 135 68 C135 82 95 82 95 68Z\" fill=\"#FFFEF8\"/><defs><clipPath id=\"left-goggle-lens-clip\"><path d=\"M95 68 C94 54 135 54 135 68 C135 82 95 82 95 68Z\"/></clipPath></defs><g clip-path=\"url(#left-goggle-lens-clip)\"><path d=\"M112 79 Q114 67 120 58 M123 77 L127 62\" fill=\"none\" stroke=\"#BBCBD0\" stroke-width=\"1.35\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></g><path d=\"M95 68 C94 54 135 54 135 68 C135 82 95 82 95 68Z\" fill=\"none\" stroke=\"#111111\" stroke-width=\"2.1\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></g><g transform=\"rotate(20 165 68)\"><ellipse cx=\"165\" cy=\"68\" rx=\"25\" ry=\"15\" fill=\"#FFE455\" stroke=\"#111111\" stroke-width=\"2.6\"/><path d=\"M145 68 C144 54 185 54 185 68 C185 82 145 82 145 68Z\" fill=\"#FFFEF8\"/><defs><clipPath id=\"right-goggle-lens-clip\"><path d=\"M145 68 C144 54 185 54 185 68 C185 82 145 82 145 68Z\"/></clipPath></defs><g clip-path=\"url(#right-goggle-lens-clip)\"><path d=\"M159 80 Q160 66 166 58 M169 76 L174 62\" fill=\"none\" stroke=\"#BBCBD0\" stroke-width=\"1.35\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></g><path d=\"M145 68 C144 54 185 54 185 68 C185 82 145 82 145 68Z\" fill=\"none\" stroke=\"#111111\" stroke-width=\"2.1\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></g>", "crown": "<path d=\"M106 44 L122 51 L133 35 L144 51 L160 45 L152 70 Q135 73 113 69Z\" fill=\"#FFE455\" stroke=\"#111111\" stroke-width=\"2.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M117 64 Q132 66 147 65\" fill=\"none\" stroke=\"#FFF6BB\" stroke-width=\"1.4\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><circle cx=\"106\" cy=\"44\" r=\"2.3\" fill=\"#111111\"/><circle cx=\"133\" cy=\"35\" r=\"2.5\" fill=\"#111111\"/><circle cx=\"160\" cy=\"45\" r=\"2.3\" fill=\"#111111\"/>", "sprout": "<path d=\"M138 65 Q140 54 136 48 M136 49 C127 57 114 53 110 44 Q122 35 136 49Z\" fill=\"#D9F65D\" stroke=\"#111111\" stroke-width=\"2.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M136 49 Q143 30 165 32 C163 43 150 54 136 49Z\" fill=\"#D9F65D\" stroke=\"#111111\" stroke-width=\"2.6\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M120 44 Q130 44 136 49 Q145 43 153 39\" fill=\"none\" stroke=\"#111111\" stroke-width=\"1.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>", "chef": "<path d=\"M125 66 L129 48 C115 46 114 33 123 29 Q130 23 141 28 C146 14 160 15 167 23 Q172 28 172 33 C188 30 197 45 187 53 Q182 58 177 58 L174 70 Q150 64 125 66Z\" fill=\"#FFFEF8\" stroke=\"#111111\" stroke-width=\"2.9\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M132 61 Q148 59 168 65\" fill=\"none\" stroke=\"#E7DDCA\" stroke-width=\"1.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>", "party": "<path d=\"M103 34 Q117 39 141 61 Q128 77 98 83Z\" fill=\"#FFFEF8\"/><defs><clipPath id=\"party-hat-clip\"><path d=\"M103 34 Q117 39 141 61 Q128 77 98 83Z\"/></clipPath></defs><g clip-path=\"url(#party-hat-clip)\"><path d=\"M96 59 Q113 50 116 40 L123 46 Q120 59 96 71Z M97 75 Q124 65 128 52 L134 58 Q129 75 96 87Z\" fill=\"#FFE455\"/></g><path d=\"M103 34 Q117 39 141 61 Q128 77 98 83Z\" fill=\"none\" stroke=\"#111111\" stroke-width=\"2.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M96 28 Q94 23 99 21 Q100 16 105 19 Q111 17 112 23 Q117 27 112 31 Q108 36 103 34 Q97 35 96 28Z\" fill=\"#FFFEF8\" stroke=\"#111111\" stroke-width=\"2.5\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>"}, "wear": {"": "", "scarf": "<path d=\"M194 126 Q209 123 226 124 L227 143 L215 145 L226 154 L215 166 Q204 158 196 146Z\" fill=\"#FFFEF8\"/><defs><clipPath id=\"scarf-tail-clip\"><path d=\"M194 126 Q209 123 226 124 L227 143 L215 145 L226 154 L215 166 Q204 158 196 146Z\"/></clipPath></defs><g clip-path=\"url(#scarf-tail-clip)\"><path d=\"M203 119 L211 119 Q213 133 217 149 L208 151Z M221 146 L230 150 L214 167 L208 160Z\" fill=\"#FFE455\"/></g><path d=\"M194 126 Q209 123 226 124 L227 143 L215 145 L226 154 L215 166 Q204 158 196 146Z\" fill=\"none\" stroke=\"#111111\" stroke-width=\"2.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M78 137 Q131 139 196 120 Q200 125 200 134 L203 145 Q151 166 79 164 Q75 155 78 137Z\" fill=\"#FFFEF8\"/><defs><clipPath id=\"scarf-band-clip\"><path d=\"M78 137 Q131 139 196 120 Q200 125 200 134 L203 145 Q151 166 79 164 Q75 155 78 137Z\"/></clipPath></defs><g clip-path=\"url(#scarf-band-clip)\"><path d=\"M84 132 L94 132 L96 169 L85 169Z M107 132 L117 130 L121 166 L110 167Z M129 129 L140 127 L146 162 L135 164Z M153 125 L164 122 L170 157 L159 160Z M176 120 L187 117 L194 150 L182 154Z\" fill=\"#FFE455\"/></g><path d=\"M78 137 Q131 139 196 120 Q200 125 200 134 L203 145 Q151 166 79 164 Q75 155 78 137Z\" fill=\"none\" stroke=\"#111111\" stroke-width=\"2.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>"}, "pose": {"relaxed": {"arm": "<path d=\"M88 120 C77 115 65 119 65 130 Q65 140 75 146\" fill=\"none\" stroke=\"#111111\" stroke-width=\"2.65\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><g transform=\"translate(280 0) scale(-1 1)\"><path d=\"M88 120 C77 115 65 119 65 130 Q65 140 75 146\" fill=\"none\" stroke=\"#111111\" stroke-width=\"2.65\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></g>", "hand": "<circle cx=\"75\" cy=\"146\" r=\"3.2\" fill=\"#FFFEF8\" stroke=\"#111111\" stroke-width=\"2.4\"/><g transform=\"translate(280 0) scale(-1 1)\"><circle cx=\"75\" cy=\"146\" r=\"3.2\" fill=\"#FFFEF8\" stroke=\"#111111\" stroke-width=\"2.4\"/></g>"}, "wave": {"arm": "<path d=\"M86 141 Q68 136 66 110 M194 141 Q211 133 214 110\" fill=\"none\" stroke=\"#111111\" stroke-width=\"2.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>", "hand": "<circle cx=\"66\" cy=\"110\" r=\"4\" fill=\"#FFFEF8\" stroke=\"#111111\" stroke-width=\"2.4\"/><circle cx=\"214\" cy=\"110\" r=\"4\" fill=\"#FFFEF8\" stroke=\"#111111\" stroke-width=\"2.4\"/>"}, "book": {"arm": "<path d=\"M84 137 C74 148 78 157 95 153 M194 135 C206 144 209 156 186 152\" fill=\"none\" stroke=\"#111111\" stroke-width=\"2.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>", "prop": "<path d=\"M95 175 L91 130 Q113 123 139 136 Q164 122 188 129 L183 175 Q140 178 95 175Z\" fill=\"#FFE455\"/><path d=\"M140 137 Q165 124 186 130 L181 173 Q159 174 140 175Z\" fill=\"#FFDE45\"/><path d=\"M95 175 L91 130 Q113 123 139 136 Q164 122 188 129 L183 175\" fill=\"none\" stroke=\"#111111\" stroke-width=\"3\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M139 137 Q138 155 140 175\" fill=\"none\" stroke=\"#111111\" stroke-width=\"2.55\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M98 133 Q116 129 133 138 M147 139 Q165 129 181 132\" fill=\"none\" stroke=\"#FFF3A3\" stroke-width=\"1.35\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>", "hand": "<circle cx=\"95\" cy=\"152\" r=\"3.7\" fill=\"#FFFEF8\" stroke=\"#111111\" stroke-width=\"2.4\"/><circle cx=\"184\" cy=\"151\" r=\"3.8\" fill=\"#FFFEF8\" stroke=\"#111111\" stroke-width=\"2.4\"/>"}, "magnifier": {"arm": "<path d=\"M200 131 Q215 130 208 143 Q204 149 192 141\" fill=\"none\" stroke=\"#111111\" stroke-width=\"2.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>", "prop": "<path d=\"M200 121 Q197 131 190 153\" fill=\"none\" stroke=\"#111111\" stroke-width=\"4.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><circle cx=\"203\" cy=\"105\" r=\"21\" fill=\"#FFFEFC\" fill-opacity=\".48\" stroke=\"#111111\" stroke-width=\"3.4\"/><circle cx=\"203\" cy=\"105\" r=\"18.5\" fill=\"none\" stroke=\"#FFFEFC\" stroke-width=\"1.4\"/><path d=\"M211 116 Q218 110 218 104\" fill=\"none\" stroke=\"#C5E2E4\" stroke-width=\"2\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>", "hand": "<circle cx=\"193\" cy=\"139\" r=\"3.8\" fill=\"#FFFEF8\" stroke=\"#111111\" stroke-width=\"2.4\"/>"}, "pencil": {"arm": "<path d=\"M164 143 Q175 145 188 138\" fill=\"none\" stroke=\"#111111\" stroke-width=\"2.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>", "prop": "<path d=\"M185 141 L211 106 Q214 102 218 105 L223 109 Q226 112 224 115 L195 149 L180 157Z\" fill=\"#FFE455\"/><defs><clipPath id=\"pencil-clip\"><path d=\"M185 141 L211 106 Q214 102 218 105 L223 109 Q226 112 224 115 L195 149 L180 157Z\"/></clipPath></defs><g clip-path=\"url(#pencil-clip)\"><path d=\"M205 111 L218 101 L229 111 L221 122Z\" fill=\"#F6AED3\"/><path d=\"M184 140 L196 149 L178 159Z\" fill=\"#FFF6D9\"/><path d=\"M181 150 L187 154 L178 159Z\" fill=\"#111111\"/><path d=\"M208 111 L221 121 M185 141 L195 149\" fill=\"none\" stroke=\"#111111\" stroke-width=\"2.3\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M188 141 Q198 127 210 114\" fill=\"none\" stroke=\"#FFF5AD\" stroke-width=\"1\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/></g><path d=\"M185 141 L211 106 Q214 102 218 105 L223 109 Q226 112 224 115 L195 149 L180 157Z\" fill=\"none\" stroke=\"#111111\" stroke-width=\"2.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>", "hand": "<circle cx=\"187\" cy=\"139\" r=\"4.2\" fill=\"#FFFEF8\" stroke=\"#111111\" stroke-width=\"2.4\"/><circle cx=\"202\" cy=\"139\" r=\"3.7\" fill=\"#FFFEF8\" stroke=\"#111111\" stroke-width=\"2.4\"/>"}, "checklist": {"arm": "<path d=\"M91 145 Q73 142 67 121 M196 139 C206 144 209 154 197 159\" fill=\"none\" stroke=\"#111111\" stroke-width=\"2.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/>", "prop": "<path d=\"M155 131 L195 132 Q201 132 200 137 L193 179 Q192 182 188 182 L146 180 Q140 180 141 175 L149 136 Q150 131 155 131Z\" fill=\"#FFFEF8\" stroke=\"#111111\" stroke-width=\"2.8\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><path d=\"M157 143 L160 146 L166 140 M155 155 L158 158 L164 152 M153 167 L156 170 L162 164 M171 145 L187 145 M169 157 L185 157 M167 169 L183 169\" fill=\"none\" stroke=\"#111111\" stroke-width=\"2.35\" stroke-linecap=\"round\" stroke-linejoin=\"round\"/><circle cx=\"193.5\" cy=\"137\" r=\"1.35\" fill=\"#111111\"/>", "hand": "<circle cx=\"67\" cy=\"121\" r=\"3.9\" fill=\"#FFFEF8\" stroke=\"#111111\" stroke-width=\"2.4\"/><circle cx=\"197\" cy=\"158\" r=\"3.5\" fill=\"#FFFEF8\" stroke=\"#111111\" stroke-width=\"2.4\"/>"}}};
const figure = root.querySelector('#workbench-figure');
const topPreset = art.gaze.up[1];
const bottomPreset = art.gaze.down[1];
const minY = 90;
const maxY = 128;
const [initialX, initialY] = art.gaze.right;
const state = {
  colour:art.defaultColour, x:initialX, y:initialY, hat:'cap', wear:'', pose:'relaxed', shape:'rounded', outline:'off',
  accessoryColours:{ hat:'', wear:'', prop:'' },
};
const pupilRadius = 8.5;
const pupilEdgeOverlap = 2;
const gazeLimits = new Map();
const updateControls = AISEEWorkbenchControls.mount(root.querySelector('#workbench-controls'), {
  select(layer, value) {
    if (layer === 'gaze') {
      [state.x, state.y] = art.gaze[value];
      updateGaze();
      return;
    }
    state[layer] = value;
    render();
  },
  colour(layer, value) {
    state.accessoryColours[layer] = value;
    render();
  },
  gaze(axis, value) {
    state[axis] = value;
    updateGaze();
  },
});

// Only recolour the editable details in each drawing. Positive tones mix
// towards white; negative tones shade the selected colour towards black.
const accentTones = {
  hat:{
    cap:{'#FFE455':0,'#FFFBE0':.8},
    goggles:{'#FFE455':0},
    crown:{'#FFE455':0,'#FFF6BB':.65},
    sprout:{'#D9F65D':0},
    chef:{'#FFFEF8':.35,'#E7DDCA':.1},
    party:{'#FFE455':0},
  },
  wear:{scarf:{'#FFE455':0}},
  prop:{
    book:{'#FFE455':0,'#FFDE45':-.09,'#FFF3A3':.6},
    magnifier:{'#FFFEFC':.72,'#C5E2E4':.4},
    pencil:{'#FFE455':0,'#FFF5AD':.65},
    checklist:{'#FFFEF8':.65},
  },
};

function tint(colour, tone) {
  if (tone === 0) return colour;
  const target = tone > 0 ? 255 : 0;
  const channels = colour.match(/[\dA-F]{2}/gi).map(channel => {
    const value = parseInt(channel, 16);
    return Math.round(value + (target - value) * Math.abs(tone)).toString(16).padStart(2, '0');
  });
  return '#' + channels.join('').toUpperCase();
}

function paintAccessory(layer, variant, markup) {
  const colour = state.accessoryColours[layer];
  if (!markup || !colour) return markup;
  const tones = accentTones[layer][variant];
  return markup.replace(/(fill|stroke)="(#[\dA-F]{6})"/gi, (attribute, paint, original) => {
    const tone = tones[original];
    return tone === undefined ? attribute : `${paint}="${tint(colour, tone)}"`;
  });
}

// Geometry from Brand Handbook V5.2, work/see_variants_v52.js.
const posterAngle = 105;
const outlineWidth = 3.4;
const rounded = value => Number(value.toFixed(2));
const pointedPath = pointedBody(art.body, posterAngle);
const bodyOutlines = new Map();

// Fit each front rim or stem to the two head silhouettes in SVG viewBox units.
// Optional rotations pivot around the original left end of the rim.
const headwearFit = {
  rounded: {
    cap: 'translate(6 0)',
    goggles: 'translate(0 3)',
    crown: 'translate(5 5)',
    sprout: 'translate(2 4)',
    chef: 'translate(-6 7)',
    party: 'translate(9 0) rotate(9 98 83)',
  },
  pointed: {
    cap: 'translate(12 8) rotate(-4 85 101)',
    goggles: 'translate(0 9)',
    crown: 'translate(5 15)',
    sprout: 'translate(2 4)',
    chef: 'translate(-8 18)',
    party: 'translate(9 14) rotate(-5 98 83)',
  },
};

function fittedHeadwear() {
  const { hat, shape } = state;
  if (!hat) return '';
  let markup = art.hat[hat];
  if (hat === 'goggles') {
    // The straps converge on the temples while the bridge and lenses keep
    // their original line work. Endpoints are set before the band's offset.
    const strap = shape === 'pointed'
      ? 'M99 75 Q91 87 84 103 M184 74 Q192 87 196 103'
      : 'M99 75 Q94 89 88 107 M184 74 Q192 91 194 107';
    markup = markup.replace('M99 75 L89 111 M184 74 L197 111', strap);
  }
  return `<g id="hat" transform="${headwearFit[shape][hat]}">${paintAccessory('hat', hat, markup)}</g>`;
}

// The Signal Feed and rewrite posters use a straight-sided silhouette
// with a shallow taper and small fillets. Keep each frame's body anchors.
function pointedBody(path, angle) {
  const body = /^M([\d\s.,-]+)C([\d\s.,C-]+)Q([\d\s.,-]+)H/.exec(path);
  if (!body) return path;
  const numbers = segment => segment.match(/-?(?:\d*\.)?\d+/g).map(Number);
  const curves = numbers(body[2]);
  if (curves.length !== 24) return path;
  const [left] = numbers(body[1]);
  const right = curves[22];
  const apex = curves.slice(10, 12);
  const baseline = numbers(body[3])[3];
  const width = right - left;
  const slope = Math.tan((180 - angle) * Math.PI / 360);
  const inset = width * .065;
  const shoulder = x => [x, apex[1] + Math.abs(x - apex[0]) * slope];
  const vertices = [[left, baseline], shoulder(left + inset), apex,
    shoulder(right - inset), [right, baseline]];
  const fillets = [.04, .025, .009, .025, .04];
  const point = ([x, y]) => `${rounded(x)} ${rounded(y)}`;
  return vertices.map((vertex, index) => {
    const insetPoint = target => {
      const dx = target[0] - vertex[0], dy = target[1] - vertex[1];
      const fraction = width * fillets[index] / Math.hypot(dx, dy);
      return point([vertex[0] + dx * fraction, vertex[1] + dy * fraction]);
    };
    const before = insetPoint(vertices[(index + 4) % 5]);
    const after = insetPoint(vertices[(index + 1) % 5]);
    return `${index === 0 ? 'M' : 'L'}${before} Q${point(vertex)} ${after}`;
  }).join(' ') + 'Z';
}

function measuredOutline(path) {
  const length = path.getTotalLength();
  const count = Math.max(24, Math.ceil(length / 2));
  const points = Array.from({length: count}, (_, index) => path.getPointAtLength(index * length / count));
  const left = [];
  const right = [];
  for (const [index, point] of points.entries()) {
    const previous = points[(index + count - 1) % count];
    const next = points[(index + 1) % count];
    const dx = next.x - previous.x;
    const dy = next.y - previous.y;
    const magnitude = Math.hypot(dx, dy) || 1;
    const phase = Math.PI * 2 * index / count;
    const pressure = 1 + .24 * Math.cos(phase + .72) + .10 * Math.sin(2 * phase + .504);
    const radius = outlineWidth * .5 * pressure;
    const x = -dy * radius / magnitude;
    const y = dx * radius / magnitude;
    left.push(`${rounded(point.x + x)} ${rounded(point.y + y)}`);
    right.push(`${rounded(point.x - x)} ${rounded(point.y - y)}`);
  }
  return 'M' + left.join('L') + 'ZM' + right.reverse().join('L') + 'Z';
}

function limitsAt(y) {
  if (!gazeLimits.has(y)) {
    const eye = figure.querySelector('#eye-white');
    const bounds = eye.getBBox();
    const positions = [];
    // Keep the center just inside each corner so the iris reads as a gaze,
    // with the eyelid clipping the overhanging part of the circular pupil.
    const inset = pupilRadius / 2;
    for (let x = Math.ceil(bounds.x); x <= bounds.x + bounds.width; x += .5) {
      if (eye.isPointInFill(new DOMPoint(x - inset, y))
        && eye.isPointInFill(new DOMPoint(x + inset, y))) {
        positions.push(x);
      }
    }
    gazeLimits.set(y, [positions[0], positions.at(-1)]);
  }
  return gazeLimits.get(y);
}

function clamp(value, min, max) {
  return Math.max(min, Math.min(max, value));
}

function gazePosition(x, y) {
  const baseY = clamp(y, topPreset, bottomPreset);
  const [min, max] = limitsAt(baseY);
  const cx = clamp(x, min, max);
  if (baseY === y) return { cx, cy:y, min, max };

  // Follow the curved lid at the current X. Both diagonal and straight
  // extremes keep a small sliver of the pupil inside the actual SVG clip.
  const eye = figure.querySelector('#eye-white');
  const bounds = eye.getBBox();
  const up = y < topPreset;
  let inside = baseY;
  let outside = up ? bounds.y - 1 : bounds.y + bounds.height + 1;
  while (Math.abs(inside - outside) > .02) {
    const midway = (inside + outside) / 2;
    if (eye.isPointInFill(new DOMPoint(cx, midway))) inside = midway;
    else outside = midway;
  }
  const endY = inside + (up ? -1 : 1) * (pupilRadius - pupilEdgeOverlap);
  const progress = (y - baseY) / ((up ? minY : maxY) - baseY);
  return { cx, cy:rounded(baseY + (endY - baseY) * progress), min, max };
}

function placePupil(svg, { cx, cy }) {
  const pupil = svg.querySelector('#pupil');
  pupil.setAttribute('cx', cx);
  pupil.setAttribute('cy', cy);
}

function updateGaze() {
  const copyButton = root.querySelector('.export');
  copyButton.dataset.copyKey = JSON.stringify(state);
  copyButton.querySelector('[data-copy-label]').textContent = 'SVG';
  delete copyButton.dataset.copyState;
  root.querySelector('.workbench-copy-status').textContent = '';
  const gaze = gazePosition(state.x, state.y);
  placePupil(figure, gaze);
  const { cx, min, max } = gaze;
  const preset = Object.keys(art.gaze).find(key => {
    const [x, y] = art.gaze[key];
    return y === state.y && cx === clamp(x, min, max);
  });
  updateControls({
    selection: { ...state, gaze:preset },
    colours: state.accessoryColours,
    hasColour: { hat:!!state.hat, wear:!!state.wear, prop:!!art.pose[state.pose].prop },
    x: { min, max, value:cx, valueText:Math.round((cx - min) / (max - min) * 100) + '% right' },
    y: { min:minY, max:maxY, value:state.y, valueText:Math.round((state.y - minY) / (maxY - minY) * 100) + '% down' },
  });
}

function render() {
  const pose = art.pose[state.pose];
  const body = state.shape === 'pointed' ? pointedPath : art.body;
  const accessories = {
    wear:paintAccessory('wear', state.wear, art.wear[state.wear]),
    prop:paintAccessory('prop', state.pose, pose.prop),
  };
  figure.innerHTML = `
    <title>AISEE character combination</title>
    <defs>
      <clipPath id="pupil-eye-clip"><path d="${art.eye}"/></clipPath>
      <clipPath id="body-highlight-clip"><path d="${body}"/></clipPath>
      <linearGradient id="body-wash" x2=".74" y2="1">
        <stop stop-color="#fff" stop-opacity=".19"/>
        <stop offset=".56" stop-color="#fff" stop-opacity="0"/>
        <stop offset="1" stop-color="#111" stop-opacity=".065"/>
      </linearGradient>
      <linearGradient id="brush-light" x2=".74" y2=".75">
        <stop stop-color="#fff" stop-opacity=".25"/>
        <stop offset="1" stop-color="#fff" stop-opacity="0"/>
      </linearGradient>
    </defs>
    <g id="body">
      <path d="${body}" fill="${state.colour}"/>
      <path d="${body}" fill="url(#body-wash)"/>
      <path d="M89 113 C92 101 99 88 107 82 Q113 78 111 82 C102 92 97 102 93 116 Q90 118 89 113Z" fill="url(#brush-light)" clip-path="url(#body-highlight-clip)"/>
    </g>
    <g id="eye"><path id="eye-white" d="${art.eye}" fill="#FFFEFC"/>
      <circle id="pupil" r="${pupilRadius}" clip-path="url(#pupil-eye-clip)" fill="#111111"/>
    </g>
    <g id="arms">${pose.arm}</g>
    ${accessories.wear ? `<g id="wear">${accessories.wear}</g>` : ''}
    ${accessories.prop ? `<g id="prop">${accessories.prop}</g>` : ''}
    <g id="hands">${pose.hand}</g>
    ${fittedHeadwear()}`;
  if (state.outline === 'on') {
    const layer = figure.querySelector('#body');
    if (!bodyOutlines.has(body)) bodyOutlines.set(body, measuredOutline(layer.firstElementChild));
    layer.insertAdjacentHTML('beforeend', `<path data-body-outline="" d="${bodyOutlines.get(body)}" fill="#111111" fill-rule="evenodd"/>`);
  }
  updateGaze();
  root.querySelector('#colour-description').textContent = AISEEWorkbenchControls.describeColour(state.colour);
}

root.querySelector('.export').addEventListener('click', () => {
  const file = figure.cloneNode(true);
  placePupil(file, gazePosition(state.x, state.y));
  file.removeAttribute('id');
  file.setAttribute('width', '280');
  file.setAttribute('height', '211');
  const svg = new XMLSerializer().serializeToString(file);
  AISEECharacters.copy(root.querySelector('.export'), 'svg', Promise.resolve(svg), root.querySelector('.workbench-copy-status'));
});

const artSurface = root.querySelector('.workbench-art');
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
const finePointer = matchMedia('(hover: hover) and (pointer: fine)');
let gazeFrame = 0;
function restoreGaze() {
  cancelAnimationFrame(gazeFrame);
  gazeFrame = 0;
  if (initialized) placePupil(figure, gazePosition(state.x, state.y));
}
artSurface.addEventListener('pointermove', event => {
  if (reducedMotion.matches || !finePointer.matches || event.pointerType === 'touch') return;
  cancelAnimationFrame(gazeFrame);
  gazeFrame = requestAnimationFrame(() => {
    const matrix = figure.getScreenCTM();
    if (!matrix) return;
    const point = new DOMPoint(event.clientX, event.clientY).matrixTransform(matrix.inverse());
    const y = Math.round(clamp(point.y, topPreset, bottomPreset) * 10) / 10;
    placePupil(figure, gazePosition(point.x, y));
  });
});
artSurface.addEventListener('pointerleave', restoreGaze);
reducedMotion.addEventListener('change', restoreGaze);

let initialized = false;
root.addEventListener('workbench:show', () => { if (!initialized) { render(); initialized = true; } });

const tabs = [...document.querySelectorAll('.character-tabs [role="tab"]')];
function activateTab(tab) {
  for (const item of tabs) {
    const selected = item === tab;
    item.setAttribute('aria-selected', String(selected));
    item.tabIndex = selected ? 0 : -1;
    document.getElementById(item.getAttribute('aria-controls')).hidden = !selected;
  }
  if (tab.id === 'workbench-tab') root.dispatchEvent(new Event('workbench:show'));
}
tabs.forEach((tab, index) => {
  tab.addEventListener('click', () => activateTab(tab));
  tab.addEventListener('keydown', event => {
    const next = event.key === 'ArrowRight' ? (index+1)%tabs.length
      : event.key === 'ArrowLeft' ? (index-1+tabs.length)%tabs.length
      : event.key === 'Home' ? 0 : event.key === 'End' ? tabs.length-1 : -1;
    if (next < 0) return;
    event.preventDefault();
    tabs[next].focus();
    activateTab(tabs[next]);
  });
});
document.getElementById('workbench-tab').disabled = false;

})();
