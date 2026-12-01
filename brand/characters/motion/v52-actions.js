// V5.2 reviewed frame functions. Sources and digests are listed in the Characters manifest.
// V6 is scoped to the two selected actors; its frame values and choreography are preserved.
(() => {
  'use strict';

  const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v));
  const mix = (a, b, t) => a + (b - a) * t;
  const ease = t => t * t * (3 - 2 * t);
  const format = n => Number(n.toFixed(3));

  function localEyeBox(actor) {
    const layer = actor.querySelector('[data-eye-layer]');
    const shape = layer.querySelector('[data-eye-white]');
    const { x, y, width, height } = shape.getBBox();
    // The mask geometry is in its eye layer's coordinates. Its own transform
    // is also present for the pink character's directly painted white path.
    let matrix = new DOMMatrix();
    for (const node of [layer, shape]) {
      const list = node.transform.baseVal;
      for (let i = 0; i < list.numberOfItems; i += 1) matrix = matrix.multiply(list.getItem(i).matrix);
    }
    const topLeft = new DOMPoint(x, y).matrixTransform(matrix);
    const bottomRight = new DOMPoint(x + width, y + height).matrixTransform(matrix);
    return { x: topLeft.x, y: topLeft.y, width: bottomRight.x - topLeft.x, height: bottomRight.y - topLeft.y };
  }

  function sample(keys, time) {
    if (time <= keys[0][0]) return keys[0].slice(1);
    for (let i = 1; i < keys.length; i += 1) {
      const [end, ...to] = keys[i];
      if (time <= end) {
        const [start, ...from] = keys[i - 1];
        const amount = ease((time - start) / (end - start));
        return from.map((value, index) => mix(value, to[index], amount));
      }
    }
    return keys.at(-1).slice(1);
  }

  function bendOutline(node) {
    const original = node.getAttribute('d');
    const segments = Array.from(original.matchAll(/([MLCQAZ])([^MLCQAZ]*)/g), match => {
      const values = Array.from(match[2].matchAll(/-?(?:\d+\.?\d*|\.\d+)/g), value => Number(value[0]));
      return { command: match[1], values };
    });
    return function (displacement) {
      if (!displacement) {
        if (node.getAttribute('d') !== original) node.setAttribute('d', original);
        return;
      }
      const d = segments.map(({ command, values }) => {
        if (command === 'Z') return command;
        const coords = values.slice();
        const first = command === 'A' ? 5 : 0;
        for (let i = first; i + 1 < coords.length; i += 2) {
          const [x, y] = [coords[i], coords[i + 1]];
          const [dx, dy] = displacement(x, y);
          coords[i] = format(x + dx);
          coords[i + 1] = format(y + dy);
        }
        return command + coords.join(' ');
      }).join('');
      node.setAttribute('d', d);
    };
  }

  function cubic(points, t) {
    const u = 1 - t;
    const weights = [u * u * u, 3 * u * u * t, 3 * u * t * t, t * t * t];
    return [0, 1].map(axis => points.reduce((sum, point, i) => sum + weights[i] * point[axis], 0));
  }

  function curveDirection(points, index) {
    const before = points[Math.max(index - 1, 0)];
    const after = points[Math.min(index + 1, points.length - 1)];
    return Math.atan2(after[1] - before[1], after[0] - before[0]);
  }

  function articulatedArm(node, from) {
    const bend = bendOutline(node);
    const count = 80;
    const original = Array.from({ length: count + 1 }, (_, i) => cubic(from, i / count));
    const closest = new Map();
    return function (to) {
      if (!to) {
        bend(null);
        return;
      }
      const target = original.map((_, i) => cubic(to, i / count));
      bend((x, y) => {
        const id = x + ' ' + y;
        let index = closest.get(id);
        if (index === undefined) {
          let distance = Infinity;
          for (let i = 0; i < original.length; i += 1) {
            const d = (original[i][0] - x) ** 2 + (original[i][1] - y) ** 2;
            if (d < distance) {
              index = i;
              distance = d;
            }
          }
          closest.set(id, index);
        }
        const [originalX, originalY] = original[index];
        const [targetX, targetY] = target[index];
        const angle = curveDirection(target, index) - curveDirection(original, index);
        const px = x - originalX, py = y - originalY;
        return [
          targetX + px * Math.cos(angle) - py * Math.sin(angle) - x,
          targetY + px * Math.sin(angle) + py * Math.cos(angle) - y,
        ];
      });
    };
  }

  function transform(node, value) {
    if (value) node.setAttribute('transform', value);
    else node.removeAttribute('transform');
  }

  function transformPoint(x, y, px, py, dx, dy, angle, sx = 1, sy = 1) {
    const r = angle * Math.PI / 180;
    const u = (x - px) * sx, v = (y - py) * sy;
    return [px + dx + u * Math.cos(r) - v * Math.sin(r), py + dy + u * Math.sin(r) + v * Math.cos(r)];
  }

  function blinkAt(time, start) {
    const elapsed = time - start;
    const close = .069, hold = .022, open = .117;
    if (elapsed <= 0 || elapsed >= close + hold + open) return 0;
    if (elapsed < close) return ease(elapsed / close);
    return 1 - ease(clamp((elapsed - close - hold) / open, 0, 1));
  }

  function drawEye(eye, time) {
    const amount = Math.max(...eye.blinks.map(start => blinkAt(time, start)));
    if (eye.lastBlink === amount) return;
    eye.lastBlink = amount;
    const { left, right, mid, yTop, yBottom, yLid, yBend } = eye;
    if (amount === 0) {
      eye.clip.setAttribute('d', 'M0 0H280V211H0Z');
      eye.closed.setAttribute('opacity', '0');
      return;
    }
    const upper = format(mix(yTop, yLid, amount));
    const lower = format(mix(yBottom, yLid, amount));
    const upperBend = format(mix(yTop, yBend, amount));
    const lowerBend = format(mix(yBottom, yBend, amount));
    eye.clip.setAttribute('d',
      'M' + left + ' ' + upper + ' Q' + mid + ' ' + upperBend + ' ' + right + ' ' + upper +
      ' V' + lower + ' Q' + mid + ' ' + lowerBend + ' ' + left + ' ' + lower + 'Z');
    eye.closed.setAttribute('d', 'M' + left + ' ' + yLid + ' Q' + mid + ' ' + yBend + ' ' + right + ' ' + yLid);
    eye.closed.setAttribute('opacity', format(ease(clamp((amount - .75) / .25, 0, 1))));
  }

  function createEye(scene, key, blinks) {
    const actor = scene.querySelector('[data-actor="' + key + '"]');
    const { x, y, width, height } = localEyeBox(actor);
    const stage = actor.querySelector('[data-stage]');
    return {
      blinks, stage,
      baseline: Number(stage.dataset.baseline),
      clip: scene.querySelector('[data-lid="' + key + '"]'),
      closed: actor.querySelector('[data-eye-closed]'),
      left: x - .8,
      right: x + width + .8,
      mid: x + width / 2,
      yTop: y - 1,
      yBottom: y + height + 1,
      yLid: y + height * .51,
      yBend: y + height * .85,
      lastBlink: 0,
    };
  }

  function poseOnGround(eye, keys, time) {
    const [scale, shear] = sample(keys, time);
    const { stage, baseline } = eye;
    if (scale === 1 && shear === 0) stage.removeAttribute('transform');
    else stage.setAttribute('transform',
      'matrix(1 0 ' + shear + ' ' + scale + ' ' + (-baseline * shear) + ' ' + (baseline * (1 - scale)) + ')');
  }

  function createCapeAction(scene) {
    const select = name => scene.querySelector('[data-' + name + ']');
    const bendCapeArm = articulatedArm(select('cape-arm'), [[198, 134], [220, 131], [222, 152], [207, 151]]);
    const capeFabric = [...scene.querySelectorAll('[data-cape-fabric]')].map(bendOutline);
    const capeHand = select('cape-hand');
    const capePupil = select('cape-gaze');
    const capeWind = select('cape-wind');
    const capeGaze = [Number(capePupil.getAttribute('cx')), Number(capePupil.getAttribute('cy'))];
    const capeWaveKeys = [
      [3.63, 206, 151, 0], [3.85, 211, 147, .15], [4.16, 222, 97, 1],
      [4.34, 222, 97, 1], [4.52, 215, 101, 1], [4.69, 226, 93, 1],
      [4.88, 215, 99, 1], [5.03, 223, 95, 1], [5.45, 206, 151, 0],
    ];
    const capeGazeKeys = [[3.5, 0], [3.91, 1], [5.35, 1], [5.72, 0]];
    function drawCape(time) {
      const gust = ease(clamp((time - 3.20) / .46, 0, 1)) * ease(clamp((5.95 - time) / .46, 0, 1));
      const phase = (time - 3.20) * 2 * Math.PI / .91;
      for (const move of capeFabric) {
        move(gust ? (x, y) => {
          const weight = clamp((84 - x) / 64, 0, 1) ** 1.5;
          const flutter = Math.sin(phase + x * .09 + y * .025);
          return [(-2 + 2.4 * flutter) * weight * gust,
            (10 * flutter + 2.7 * Math.sin(phase * 2 + x * .12)) * weight * gust];
        } : null);
      }
      transform(capeWind, gust ? 'translate(' + format(-2 * gust * Math.sin(phase)) + ' 0)' : '');
      const [x, y, lift] = sample(capeWaveKeys, time);
      const waving = x !== 206 || y !== 151;
      transform(capeHand, waving ? 'translate(' + (x - 206) + ' ' + (y - 151) + ')' : '');
      bendCapeArm(waving ? [[198, 134], [mix(220, 211, lift), mix(131, 137, lift)],
        [mix(222, 229, lift), mix(152, y + 20, lift)], [x + 1, y]] : null);
      const [front] = sample(capeGazeKeys, time);
      capePupil.setAttribute('cx', front ? mix(capeGaze[0], 368, front) : capeGaze[0]);
      capePupil.setAttribute('cy', front ? mix(capeGaze[1], 29.5856, front) : capeGaze[1]);
    }
    const squash = [[3.62, 1, 0], [3.86, .972, .012], [4.17, 1.036, -.018], [4.76, 1.013, -.011], [5.55, 1, 0]];
    const eye = createEye(scene, 'avatar-lime-cape-review', [1.39, 3.72, 6.74]);
    return time => {
      drawEye(eye, time);
      poseOnGround(eye, squash, time);
      drawCape(time);
    };
  }

  function createMagnifierAction(scene) {
    const select = name => scene.querySelector('[data-' + name + ']');
    const bendMagnifierArm = articulatedArm(select('magnifier-arm'), [[195, 139], [213, 146], [195, 159], [181, 141]]);
    const magnifier = select('magnifier');
    const observationPupil = select('observation-pupil');
    const restingPupilRadius = observationPupil.getAttribute('r');
    const lensKeys = [
      [0, 0, 0, 0, 0], [.43, 0, 0, 0, 0],
      [.82, -8, -4, -11, .46], [1.31, -19, 0, -34, 1],
      [2.03, -19, 0, -34, 1], [2.40, -16, -.9, -31, 1],
      [2.63, -16, -.9, -31, 1], [3.36, 0, 0, 0, 0],
    ];
    // No size change while the lens is approaching or leaving the eye.
    const pupilScaleKeys = [[1.31, 1], [1.80, 1.075], [2.21, 1.075], [2.63, 1]];
    function drawMagnifier(time) {
      const [dx, dy, angle, lifted] = sample(lensKeys, time);
      const moving = dx !== 0 || dy !== 0 || angle !== 0;
      transform(magnifier, moving ? 'translate(' + dx + ' ' + dy + ') rotate(' + angle + ' 180 139)' : '');
      const handEnd = transformPoint(181, 141, 180, 139, dx, dy, angle);
      bendMagnifierArm(moving ? [[195, 139], [mix(213, 187, lifted), mix(146, 154, lifted)],
        [mix(195, 172, lifted), mix(159, 157, lifted)], handEnd] : null);

      // Use the same pupil throughout, behind the continuously transparent lens.
      const [scale] = sample(pupilScaleKeys, time);
      observationPupil.setAttribute('r', scale === 1
        ? restingPupilRadius
        : Number(restingPupilRadius) * scale);
    }
    const eye = createEye(scene, 'avatar-limegreen-magnifier', [.29, 3.44, 6.97]);
    return time => {
      drawEye(eye, time);
      drawMagnifier(time);
    };
  }

  function createLimeActions() {
    const part = (art, name) => art.querySelector(`[data-part="${name}"]`);
    const baseline = 176;
    const eyeCentre = [140, 104];
    const translate = (x, y) => x || y ? `translate(${format(x)} ${format(y)})` : '';
    const transformMatrix = (node, values) =>
      transform(node, `matrix(${values.map(format).join(' ')})`);

    function groundMatrix(width, height, lean) {
      const shear = lean / (63.5 - baseline);
      return [width, 0, shear, height, 140 * (1 - width) - baseline * shear, baseline * (1 - height)];
    }

    function point([a, b, c, d, e, f], [x, y]) {
      return [a * x + c * y + e, b * x + d * y + f];
    }

    function eyeRig(art, blinks) {
      const { x, y, width, height } = localEyeBox(art);
      const wrapper = part(art, 'eye');
      const pupil = part(art, 'pupil');
      const cx = pupil.hasAttribute('cx') ? Number(pupil.getAttribute('cx'))
        : Number(pupil.getAttribute('x')) + Number(pupil.getAttribute('width')) / 2;
      const cy = pupil.hasAttribute('cy') ? Number(pupil.getAttribute('cy'))
        : Number(pupil.getAttribute('y')) + Number(pupil.getAttribute('height')) / 2;
      const eye = {
        blinks,
        clip: part(art, 'eyelid'),
        closed: part(art, 'eye-closed'),
        left: x - .8, right: x + width + .8, mid: x + width / 2,
        yTop: y - 1, yBottom: y + height + 1, yLid: y + height * .51, yBend: y + height * .85,
        lastBlink: 0,
      };
      return (t, offset, gazeX, gazeY, size = 1) => {
        transform(wrapper, translate(...offset));
        const move = translate(gazeX / 8.9, gazeY / 8.9);
        const resize = size === 1 ? '' : `translate(${cx} ${cy}) scale(${size}) translate(${-cx} ${-cy})`;
        transform(pupil, [move, resize].filter(Boolean).join(' '));
        drawEye(eye, t);
      };
    }

    function eyeOffset(matrix) {
      return point(matrix, eyeCentre).map((coordinate, i) => coordinate - eyeCentre[i]);
    }

    function quadratic(start, control, end) {
      return [start, start.map((value, i) => mix(value, control[i], 2 / 3)),
        end.map((value, i) => mix(value, control[i], 2 / 3)), end];
    }

    function standard(art) {
      const body = part(art, 'body');
      const look = eyeRig(art, [1.31]);
      const arms = [
        ['left', [82, 137], [68, 140], [71, 152], [[82, 137], [59, 137], [61, 155], [88, 145]]],
        ['right', [197, 137], [211, 140], [208, 152], [[197, 137], [220, 137], [218, 155], [190, 145]]],
      ].map(([side, shoulder, control, grip, hip]) => {
        const rest = quadratic(shoulder, control, grip);
        const bend = articulatedArm(part(art, side + '-arm'), rest);
        const hand = part(art, side + '-hand');
        return (matrix, amount, moving) => {
          const curve = rest.map((pair, i) => point(matrix, pair.map((value, j) => mix(value, hip[i][j], amount))));
          const [x, y] = curve[3];
          bend(moving ? curve : null);
          transform(hand, translate(x - grip[0], y - grip[1]));
        };
      });
      const poses = [
        [0, 1, 1, 0, 0, 0, 1, 0],
        [.18, 1, 1, 0, 0, 0, 1, 0],
        [.38, 1.078, .90, -4, 5, -8, .91, 0],
        [.60, .95, 1.105, 2, 7.5, -12, .84, .53],
        [.85, .98, 1.033, 0, 7.5, -11.5, .84, 1],
        [1.08, 1, 1.013, 0, 7.5, -11.5, .84, 1],
        [1.53, 1, 1.013, 0, 7.5, -11.5, .84, 1],
        [1.67, 1.024, .977, 0, 5, -8.5, .89, .92],
        [1.94, .992, 1.012, 0, 1, -2, .98, .06],
        [2.12, 1, 1, 0, 0, 0, 1, 0],
      ];
      return t => {
        const [width, height, lean, gazeX, gazeY, eyeSize, hips] = sample(poses, t);
        const matrix = groundMatrix(width, height, lean);
        transformMatrix(body, matrix);
        for (const arm of arms) arm(matrix, hips, width !== 1 || height !== 1 || lean || hips);
        look(t, eyeOffset(matrix), gazeX, gazeY, eyeSize);
      };
    }

    function wave(art) {
      const shoulder = [82, 139];
      const upperArm = [70, 134];
      const restElbow = [63, 124];
      const arm = articulatedArm(part(art, 'arm'), [shoulder, upperArm, restElbow, [63, 112]]);
      const hand = part(art, 'hand');
      const marks = part(art, 'marks');
      const look = eyeRig(art, [2.09]);
      const [restX, restY] = [63, 107.3];
      const forearm = restElbow[1] - restY;
      const handRadius = 4.7;
      const poses = [
        [0, 0, 1, 0],
        [.18, 0, 1, 0],
        [.46, 8.5, .50, 8],
        [.83, -11, .56, 10],
        [1.18, 10, .49, 10],
        [1.55, -9.5, .44, 9],
        [1.83, 4, .50, 7],
        [2.06, 0, 1, 4],
        [2.32, 0, 1, 0],
      ];
      return t => {
        const [swing, alpha, gaze] = sample(poses, t);
        // Hold the hand at eye height. Let the elbow absorb the difference
        // so the forearm can pivot while keeping its length.
        const rise = Math.sqrt(forearm ** 2 - swing ** 2);
        const elbow = [restElbow[0], restY + rise];
        const wrist = [restX + swing * (1 - handRadius / forearm),
          restY + rise * handRadius / forearm];
        arm(swing ? [shoulder, upperArm, elbow, wrist] : null);
        const move = translate(swing, 0);
        transform(hand, move);
        transform(marks, move);
        marks.setAttribute('opacity', format(alpha));
        look(t, [0, 0], gaze, 0);
      };
    }

    function star(art) {
      const prop = part(art, 'held-star');
      const shine = part(art, 'shine');
      const pivot = [182, 146];
      const leftStart = [137, 143], leftGrip = [162, 145];
      const rightStart = [197, 139], rightGrip = [199, 152];
      const left = articulatedArm(part(art, 'left-arm'), quadratic(leftStart, [148, 153], leftGrip));
      const right = articulatedArm(part(art, 'right-arm'), quadratic(rightStart, [212, 145], rightGrip));
      const look = eyeRig(art, [1.76]);
      const poses = [
        [0, 0, 0, 0, 0, .78],
        [.22, 0, 0, 0, 0, .78],
        [.39, -4, 4, 5, 0, .78],
        [.73, 22, -39, -6, 0, .78],
        [.91, 21, -36, -4, 1, 1.04],
        [1.10, 22, -36, -3, .82, 1.10],
        [1.32, 20, -34, -3, 0, 1.16],
        [1.71, 0, 2, 2, 0, 1.16],
        [1.95, 0, 0, 0, 0, 1.16],
      ];
      return t => {
        const [x, y, angle, alpha, sparkle] = sample(poses, t);
        const moving = x || y || angle;
        transform(prop, moving ? `${translate(x, y)} rotate(${angle} ${pivot.join(' ')})` : '');
        left(moving ? quadratic(leftStart, [148 + x * .38, 153 + y * .32],
          transformPoint(...leftGrip, ...pivot, x, y, angle)) : null);
        right(moving ? quadratic(rightStart, [212 + x * .6, 145 + y * .60],
          transformPoint(...rightGrip, ...pivot, x, y, angle)) : null);
        shine.setAttribute('opacity', format(alpha));
        transform(shine, `translate(227 84) scale(${sparkle}) translate(-227 -84)`);
        look(t, [0, 0], x * .18, y * .24);
      };
    }

    function headphones(art) {
      const body = part(art, 'body');
      const headset = ['headband', 'earcups', 'hand'].map(name => part(art, name));
      const note = part(art, 'note');
      const arm = articulatedArm(part(art, 'arm'), [[198, 149], [219, 155], [224, 139], [211, 125]]);
      const look = eyeRig(art, [.68, 1.84]);
      const poses = [
        [0, 1, 1, 0],
        [.18, 1, 1, 0],
        [.29, .986, 1.025, 3],
        [.52, 1.115, .867, -15],
        [.68, .948, 1.068, -11],
        [.92, 1.005, .994, -1.5],
        [1.23, 1.005, .994, -1.5],
        [1.45, 1.104, .88, 15],
        [1.62, .952, 1.064, 10],
        [1.83, 1.028, .976, 4],
        [2.01, .991, 1.014, 1],
        [2.23, 1, 1, 0],
      ];
      const noteKeys = [
        [0, 0, 0, 0], [.48, 0, 0, 0], [.62, -4, -8, -10], [.76, -5, -2, -3],
        [.92, 0, 0, 0], [1.42, 0, 0, 0], [1.58, 4, -10, 11],
        [1.76, 6, -4, 6], [2.05, 0, 0, 0],
      ];
      return t => {
        const [width, height, lean] = sample(poses, t);
        const matrix = groundMatrix(width, height, lean);
        transformMatrix(body, matrix);
        const [headX, headY] = point(matrix, [140, 111]);
        const x = headX - 140, y = headY - 111, angle = lean * .35;
        const fit = `${translate(x, y)} rotate(${angle} 140 111)`;
        const moving = x || y || angle || width !== 1;
        for (const layer of headset) transform(layer, moving ? fit : '');
        const shoulder = point(matrix, [198, 149]);
        const grip = transformPoint(211, 125, 140, 111, x, y, angle);
        arm(moving ? [shoulder,
          [219 + (shoulder[0] - 198) * .7 + x * .3, 155 + (shoulder[1] - 149) * .6 + y * .4],
          [224 + (grip[0] - 211) * .72, 139 + (grip[1] - 125) * .8], grip] : null);
        look(t, eyeOffset(matrix), -lean * .25, -Math.min(2.4, Math.abs(lean) * .2));
        const [noteX, noteY, noteTurn] = sample(noteKeys, t);
        transform(note, `${translate(noteX, noteY)} rotate(${noteTurn} 224 72)`);
      };
    }

    function foldFlap(node, [x, y], [toX, toY], factor) {
      const length = Math.hypot(toX - x, toY - y);
      const nx = (y - toY) / length, ny = (toX - x) / length;
      const a = (factor - 1) * nx * nx, b = (factor - 1) * nx * ny, d = (factor - 1) * ny * ny;
      transformMatrix(node, [1 + a, b, b, 1 + d, -a * x - b * y, -b * x - d * y]);
    }

    function box(art) {
      const body = part(art, 'body');
      const leftFlap = part(art, 'left-flap');
      const rightFlap = part(art, 'right-flap');
      const marks = part(art, 'marks');
      const leftGrip = [96, 138], rightGrip = [184, 138];
      const left = articulatedArm(part(art, 'left-arm'), quadratic([84, 130], [82, 137], leftGrip));
      const right = articulatedArm(part(art, 'right-arm'), quadratic([194, 130], [197, 137], rightGrip));
      const look = eyeRig(art, [1.48]);
      const poses = [
        [0, 1, 1, 0, 1, 0, 0],
        [.13, 1, 1, 0, 1, 0, 0],
        [.50, 1.09, .515, -1, 0, -9, -2],
        [.75, 1.09, .515, -1, 0, -7, -3],
        [.93, .959, 1.096, 2, 1, 2, -7],
        [1.08, 1.035, .963, -1, .75, 1, -5],
        [1.24, .992, 1.02, 0, .91, 0, -2],
        [1.50, 1, 1, 0, 1, 0, 0],
      ];
      const lid = [[0, 1], [.83, 1], [.97, .47], [1.11, 1.21], [1.22, .87], [1.40, 1]];
      return t => {
        const [width, height, lean, alpha, gazeX, gazeY] = sample(poses, t);
        const matrix = groundMatrix(width, height, lean);
        transformMatrix(body, matrix);
        const moving = width !== 1 || height !== 1 || lean;
        left(moving ? quadratic(point(matrix, [84, 130]), point(matrix, [82, 137]), leftGrip) : null);
        right(moving ? quadratic(point(matrix, [194, 130]), point(matrix, [197, 137]), rightGrip) : null);
        foldFlap(leftFlap, [73, 141], [112, 142], sample(lid, t)[0]);
        foldFlap(rightFlap, [143, 135], [208, 141], sample(lid, t - .052)[0]);
        marks.setAttribute('opacity', format(alpha));
        transform(marks, translate(lean, (1 - height) * 67));
        look(t, eyeOffset(matrix), gazeX, gazeY);
      };
    }
    return { standard, wave, star, headphones, box };
  }

  function createLimegreenActions() {
    const part = (art, name) => art.querySelector(`[data-part="${name}"]`);
    const baseline = 176;
    const eyeCentre = [140, 104];
    const translate = (x, y) => x || y ? `translate(${format(x)} ${format(y)})` : '';
    const transformMatrix = (node, values) =>
      transform(node, `matrix(${values.map(format).join(' ')})`);

    function groundMatrix(width, height, lean) {
      const shear = lean / (63.5 - baseline);
      return [width, 0, shear, height, 140 * (1 - width) - baseline * shear, baseline * (1 - height)];
    }

    function point([a, b, c, d, e, f], [x, y]) {
      return [a * x + c * y + e, b * x + d * y + f];
    }

    function eyeRig(art, blinks) {
      const { x, y, width, height } = localEyeBox(art);
      const wrapper = part(art, 'eye');
      const pupil = part(art, 'pupil');
      const cx = pupil.hasAttribute('cx') ? Number(pupil.getAttribute('cx'))
        : Number(pupil.getAttribute('x')) + Number(pupil.getAttribute('width')) / 2;
      const cy = pupil.hasAttribute('cy') ? Number(pupil.getAttribute('cy'))
        : Number(pupil.getAttribute('y')) + Number(pupil.getAttribute('height')) / 2;
      const eye = {
        blinks,
        clip: part(art, 'eyelid'),
        closed: part(art, 'eye-closed'),
        left: x - .8, right: x + width + .8, mid: x + width / 2,
        yTop: y - 1, yBottom: y + height + 1, yLid: y + height * .51, yBend: y + height * .85,
        lastBlink: 0,
      };
      return (t, offset, gazeX, gazeY, size = 1) => {
        transform(wrapper, translate(...offset));
        const move = translate(gazeX / 8.9, gazeY / 8.9);
        const resize = size === 1 ? '' : `translate(${cx} ${cy}) scale(${size}) translate(${-cx} ${-cy})`;
        transform(pupil, [move, resize].filter(Boolean).join(' '));
        drawEye(eye, t);
      };
    }

    function eyeOffset(matrix) {
      return point(matrix, eyeCentre).map((coordinate, i) => coordinate - eyeCentre[i]);
    }

    function quadratic(start, control, end) {
      return [start, start.map((value, i) => mix(value, control[i], 2 / 3)),
        end.map((value, i) => mix(value, control[i], 2 / 3)), end];
    }


    function reading(art) {
      const look = eyeRig(art, [1.91]);
      const layer = part(art, 'page-flip');
      const page = part(art, 'page');
      const shadow = part(art, 'page-shadow');
      const ink = part(art, 'page-ink');
      const grips = [
        ['left', [83, 142], [77, 157], [101, 158], 1],
        ['right', [196, 141], [217, 147], [202, 158], -1],
      ].map(([side, shoulder, elbow, wrist, reach]) => ({
        hand: part(art, `${side}-hand`), shoulder, elbow, wrist, reach,
        bend: articulatedArm(part(art, `${side}-arm`), quadratic(shoulder, elbow, wrist)),
      }));
      // First rifle from the right edge, then switch hands and rifle back.
      const turns = [[.30, .145, 1], [.46, .126, 1], [.60, .160, 1],
        [1.01, .146, -1], [1.17, .128, -1], [1.31, .173, -1]];
      const glances = [[0, 0, 0], [.19, 0, 0]];
      for (const [start, duration, direction] of turns) {
        glances.push([start + duration * .12, direction * 12 - 5, 4],
          [start + duration * .76, direction * -13 - 5, 3]);
      }
      glances.push([1.67, 7, 5], [1.86, 0, 0]);
      return t => {
        const [x, y] = sample(glances, t);
        look(t, [0, 0], x, y);
        for (const { hand, shoulder, elbow, wrist, reach, bend } of grips) {
          let pressure = 0;
          for (const [start, duration, direction] of turns) {
            if (direction !== -reach) continue;
            const take = ease(clamp((t - start + .064) / .083, 0, 1));
            const release = 1 - ease(clamp((t - start - duration * .24) / .11, 0, 1));
            pressure = Math.max(pressure, take * release);
          }
          const dx = reach * 4.7 * pressure;
          const dy = -6.2 * pressure;
          transform(hand, translate(dx, dy));
          bend(pressure ? quadratic(shoulder, [elbow[0] + dx * .3, elbow[1] + dy * .4],
            [wrist[0] + dx, wrist[1] + dy]) : null);
        }
        const turn = turns.find(([start, duration]) => t >= start && t < start + duration);
        if (!turn) {
          layer.setAttribute('opacity', '0');
          return;
        }
        const [start, duration, direction] = turn;
        const progress = (t - start) / duration;
        // A held edge curls slightly before the page springs free.
        const travel = sample([[0, 0], [.21, .13], [.54, .63], [1, 1]], progress)[0];
        const angle = Math.PI * travel;
        const lift = Math.sin(angle);
        const span = direction * Math.cos(angle);
        // Both ends of the binding are fixed. The loose edge projects toward
        // the spine at mid-turn, then drops onto the facing page.
        const topX = 154 + 49 * span;
        const topY = 141 - Math.abs(span) * 12 - lift * 17;
        const bottomX = 152 + 48 * span;
        const bottomY = 178 - Math.abs(span) * 8 - lift * 11;
        const middleTopY = mix(141, topY, .64) - 2.5 - lift * 3;
        const middleBottomY = mix(178, bottomY, .68) - 3 - lift * 2;
        page.setAttribute('d', `M154 141 Q${154 + 25 * span} ${middleTopY} ${topX} ${topY}
          Q${topX + direction * 5 * lift} ${(topY + bottomY) / 2} ${bottomX} ${bottomY}
          Q${152 + 24 * span} ${middleBottomY} 152 178 L154 141Z`);
        page.setAttribute('fill', travel < .5 ? '#FFFCF1' : '#FFF3D2');
        shadow.setAttribute('d', `M154 141 Q${154 + 16 * span} 136 ${154 + 40 * span} ${134 + 7 * lift}
          L${152 + 39 * span} 167 Q${152 + 16 * span} 169 152 178Z`);
        const inkY = mix(topY, bottomY, .39);
        const inkX = 154 + 35 * span;
        ink.setAttribute('d', `M${154 + 11 * span} ${142 - lift * 3} Q${154 + 23 * span} ${inkY - 2} ${inkX} ${inkY}
          M${154 + 11 * span} ${149 - lift * 3} Q${154 + 23 * span} ${inkY + 4} ${154 + 31 * span} ${inkY + 6}`);
        layer.setAttribute('opacity', format(ease(clamp(progress / .10, 0, 1)) * ease(clamp((1 - progress) / .13, 0, 1))));
      };
    }
    function flag(art) {
      const look = eyeRig(art, [2.35]);
      const fabric = [...part(art, 'flag-fabric').querySelectorAll('path')].map(bendOutline);
      const tail = [...part(art, 'scarf-tail').querySelectorAll('path')].map(bendOutline);
      const gust = [[0, 0], [.20, 0], [.56, .92], [.85, 1], [1.26, .76], [1.58, .91], [1.92, .48], [2.41, 0]];
      const windPhase = t => (t - .20) * 2 * Math.PI / .81;
      return t => {
        const [strength] = sample(gust, t);
        for (const deform of fabric) {
          deform(strength ? (x, y) => {
            const pole = 199 + (y - 62) * 17 / 104;
            const edge = clamp((x - pole) / 53, 0, 1);
            const phase = windPhase(t) - edge * 2.35;
            const weight = strength * edge ** 1.2;
            return [weight * (-2.6 + 2 * Math.sin(phase)), weight * (9.3 * Math.sin(phase) + 1.9 * Math.sin(phase * 2 + y * .025))];
          } : null);
        }
        const followTime = t - .13;
        const [follow] = sample(gust, followTime);
        for (const deform of tail) {
          deform(follow ? x => {
            const edge = clamp((88 - x) / 34, 0, 1);
            const phase = windPhase(followTime) - edge * 1.85;
            const weight = follow * edge ** 1.35;
            return [weight * (4.8 + 2.2 * Math.sin(phase)), weight * (-3.4 + 7.2 * Math.sin(phase))];
          } : null);
        }
        look(t, [0, 0], strength * 3.3, strength * -5);
      };
    }
    function party(art) {
      const look = eyeRig(art, [.77, 2.57]);
      const horn = part(art, 'horn');
      const confetti = part(art, 'confetti');
      const flakes = [...confetti.children].map(node => {
        const { x, y, width, height } = node.getBBox();
        return { node, x: x + width / 2, y: y + height / 2 };
      });
      const burst = part(art, 'confetti-burst');
      const pieces = [...burst.children];
      const grip = [211, 141];
      const hornKeys = [[0, 0], [.18, 0], [.34, 3], [.60, -13], [.75, -13], [.83, -6], [1.02, -10], [1.48, -8], [2.18, 0]];
      const falls = [
        [.76, 1.30, 60, 176, 170, 4.3],
        [.87, 1.33, 223, 177, -210, 3.7],
        [.97, 1.35, 237, 183, 145, 4.1],
        [.82, 1.15, 71, 182, -175, 3.4],
      ];
      const throws = [
        [0, 37, -94, 146, .12],
        [.018, 50, -64, -192, 1.2],
        [.047, 32, -76, 165, 2.1],
        [.065, 41, -43, -232, 3],
        [.079, 55, -83, 211, 4],
        [.098, 42, -54, -124, 5.15],
      ];
      return t => {
        const [angle] = sample(hornKeys, t);
        transform(horn, angle ? `rotate(${angle} ${grip.join(' ')})` : '');
        flakes.forEach(({ node, x, y }, index) => {
          const [start, travel, floorX, floorY, spin, phase] = falls[index];
          const progress = clamp((t - start) / travel, 0, 1);
          const settle = ease(clamp((t - start - travel) / .12, 0, 1));
          const [opacity] = sample([[0, 1], [start + travel + .11, 1], [2.57, 0], [2.64, 0], [2.86, 1]], t);
          const drift = Math.sin(Math.PI * progress) * Math.sin(phase + progress * 12) * 6;
          const dx = mix(x, floorX, progress ** .76) - x + drift;
          const dy = (floorY - y) * progress ** 1.3;
          const turn = spin * progress;
          const face = .6 + .4 * Math.abs(Math.cos(turn * Math.PI / 150));
          const width = mix(face, 1, settle);
          const height = mix(1, .38, settle);
          const reset = t >= 2.64;
          transform(node, progress && !reset ? `${translate(x + dx, y + dy)}
            rotate(${format(turn)}) scale(${format(width)} ${format(height)}) ${translate(-x, -y)}` : '');
          node.setAttribute('opacity', format(opacity));
        });
        const [eyeX, eyeY] = sample([[0, 0, 0], [.34, 0, 1], [.62, 3, -1],
          [.83, 11, -4], [1.28, 4, -5], [1.78, -4, 2], [2.18, -11, 6], [2.52, 0, 0]], t);
        look(t, [0, 0], eyeX, eyeY);
        burst.setAttribute('opacity', t < .75 || t > 2.55 ? '0' : '1');
        pieces.forEach((piece, index) => {
          const [delay, speedX, speedY, spin, phase] = throws[index];
          const born = .75 + delay;
          const age = t - born;
          if (age < 0 || t > 2.55) {
            piece.setAttribute('opacity', '0');
            return;
          }
          const [release] = sample(hornKeys, born);
          const [tipX, tipY] = transformPoint(240, 125, ...grip, 0, 0, release);
          const floorY = 174 + index % 3 * 3.5;
          const acceleration = 112;
          const impact = (-speedY + Math.sqrt(speedY ** 2 + 4 * acceleration * (floorY - tipY))) / (2 * acceleration);
          const flight = Math.min(age, impact);
          const x = tipX + speedX * (1 - Math.exp(-flight * 2.4)) / 2.4 +
            (Math.sin(phase + flight * 9) - Math.sin(phase)) * flight * 2.2;
          const y = tipY + speedY * flight + acceleration * flight ** 2;
          const turn = phase * 15 + spin * flight;
          const settle = ease(clamp((age - impact) / .10, 0, 1));
          const width = .65 + .35 * Math.abs(Math.cos(turn * Math.PI / 180));
          transform(piece, `${translate(x, y)} rotate(${format(turn)}) scale(${format(width)} ${format(mix(1, .4, settle))})`);
          piece.setAttribute('opacity', format(ease(clamp(age / .045, 0, 1)) * ease(clamp((2.55 - t) / .28, 0, 1))));
        });
      };
    }
    function camera(art) {
      const look = eyeRig(art, [1.00]);
      const camera = part(art, 'held-camera');
      const shutter = part(art, 'shutter');
      const flash = part(art, 'flash');
      const glow = part(art, 'lens-glow');
      const strap = [...part(art, 'strap').querySelectorAll('path')].map(bendOutline);
      const leftGrip = [116, 146], rightGrip = [194, 152];
      const leftArm = articulatedArm(part(art, 'left-arm'), quadratic([82, 145], [98, 160], leftGrip));
      const rightArm = articulatedArm(part(art, 'right-arm'), quadratic([197, 141], [208, 150], rightGrip));
      const pivot = [156, 152];
      const poses = [[0, 0, 0, 0], [.18, 0, 0, 0], [.30, -1, 1.5, -1.8],
        [.65, 0, -15, -1], [.94, 0, -15, -1], [.99, -.4, -16.5, -2.2],
        [1.07, .7, -13.4, 1], [1.21, 0, -14.6, 0], [1.45, 0, -14.6, 0],
        [1.97, 0, .6, .5], [2.20, 0, 0, 0]];
      const flashKeys = [[0, 0, 1], [.93, 0, 1], [.99, 1, 1.40],
        [1.08, .64, 1.18], [1.22, 0, 1], [2.10, 0, 1]];
      return t => {
        const [x, y, angle] = sample(poses, t);
        const moving = x || y || angle;
        transform(camera, moving ? `${translate(x, y)} rotate(${angle} ${pivot.join(' ')})` : '');
        const reach = grip => transformPoint(...grip, ...pivot, x, y, angle);
        leftArm(moving ? quadratic([82, 145], [98 + x * .4, 160 + y * .65], reach(leftGrip)) : null);
        rightArm(moving ? quadratic([197, 141], [208 + x * .4, 150 + y * .62], reach(rightGrip)) : null);
        const [, pull] = sample(poses, t - .05);
        for (const deform of strap) {
          deform(pull ? x => [0, pull * .32 * Math.sin(Math.PI * clamp((x - 82) / 114, 0, 1))] : null);
        }
        const [press] = sample([[0, 0], [.94, 0], [.99, 2.3], [1.07, .5], [1.14, 0]], t);
        transform(shutter, translate(0, press));
        const [light, scale] = sample(flashKeys, t);
        glow.setAttribute('opacity', format(light * .94));
        transform(flash, light ? `translate(214 115) scale(${scale}) translate(-214 -115)` : '');
        const [eyeX, eyeY] = sample([[0, 0, 0], [.20, 0, 0], [.62, -9, -3], [1.32, -9, -3],
          [1.63, 2, 4], [2.16, 0, 0]], t);
        look(t, [0, 0], eyeX, eyeY);
      };
    }
    function space(art) {
      const look = eyeRig(art, [2.06]);
      const light = part(art, 'helmet-light');
      const main = part(art, 'glint');
      const trail = part(art, 'glint-trail');
      const left = part(art, 'left-star');
      const right = part(art, 'right-star');
      const arcLength = main.getTotalLength();
      return t => {
        const progress = clamp((t - .42) / 1.46, 0, 1);
        const travel = ease(progress);
        const opacity = ease(clamp(progress / .11, 0, 1)) * ease(clamp((1 - progress) / .16, 0, 1));
        light.setAttribute('opacity', format(opacity));
        main.setAttribute('stroke-dashoffset', format(-travel * 94));
        trail.setAttribute('stroke-dashoffset', format(-Math.max(0, travel * 94 - 8)));
        const target = main.getPointAtLength(arcLength * clamp(travel + .055, 0, 1));
        const attention = sample([[0, 0], [.23, 0], [.44, 1], [1.84, 1], [2.22, 0]], t)[0];
        look(t, [0, 0], attention * clamp((target.x - 151) * .32, -22, 12),
          attention * clamp((target.y - 100) * .18, -9, 5));
        const [leftScale] = sample([[0, 1], [.24, 1], [.39, 1.23], [.60, 1]], t);
        const [rightScale] = sample([[0, 1], [1.68, 1], [1.84, 1.19], [2.10, 1]], t);
        transform(left, leftScale === 1 ? '' : `translate(44 99) scale(${leftScale}) translate(-44 -99)`);
        transform(right, rightScale === 1 ? '' : `translate(241 137) scale(${rightScale}) translate(-241 -137)`);
      };
    }
    return { reading, flag, party, camera, space };
  }

  function createSproutgreenActions() {
    const part = (art, name) => art.querySelector(`[data-part="${name}"]`);
    const baseline = 176;
    const eyeCentre = [140, 104];
    const translate = (x, y) => x || y ? `translate(${format(x)} ${format(y)})` : '';
    const transformMatrix = (node, values) =>
      transform(node, `matrix(${values.map(format).join(' ')})`);

    function groundMatrix(width, height, lean) {
      const shear = lean / (63.5 - baseline);
      return [width, 0, shear, height, 140 * (1 - width) - baseline * shear, baseline * (1 - height)];
    }

    function point([a, b, c, d, e, f], [x, y]) {
      return [a * x + c * y + e, b * x + d * y + f];
    }

    function eyeRig(art, blinks) {
      const { x, y, width, height } = localEyeBox(art);
      const wrapper = part(art, 'eye');
      const pupil = part(art, 'pupil');
      const cx = pupil.hasAttribute('cx') ? Number(pupil.getAttribute('cx'))
        : Number(pupil.getAttribute('x')) + Number(pupil.getAttribute('width')) / 2;
      const cy = pupil.hasAttribute('cy') ? Number(pupil.getAttribute('cy'))
        : Number(pupil.getAttribute('y')) + Number(pupil.getAttribute('height')) / 2;
      const eye = {
        blinks,
        clip: part(art, 'eyelid'),
        closed: part(art, 'eye-closed'),
        left: x - .8, right: x + width + .8, mid: x + width / 2,
        yTop: y - 1, yBottom: y + height + 1, yLid: y + height * .51, yBend: y + height * .85,
        lastBlink: 0,
      };
      return (t, offset, gazeX, gazeY, size = 1) => {
        transform(wrapper, translate(...offset));
        const move = translate(gazeX / 8.9, gazeY / 8.9);
        const resize = size === 1 ? '' : `translate(${cx} ${cy}) scale(${size}) translate(${-cx} ${-cy})`;
        transform(pupil, [move, resize].filter(Boolean).join(' '));
        drawEye(eye, t);
      };
    }

    function eyeOffset(matrix) {
      return point(matrix, eyeCentre).map((coordinate, i) => coordinate - eyeCentre[i]);
    }

    function quadratic(start, control, end) {
      return [start, start.map((value, i) => mix(value, control[i], 2 / 3)),
        end.map((value, i) => mix(value, control[i], 2 / 3)), end];
    }


    function rotate(angle, x, y) {
      return angle ? `rotate(${format(angle)} ${x} ${y})` : '';
    }

    function opacity(node, value) {
      node.setAttribute('opacity', format(value));
    }

    function painter(art) {
      const look = eyeRig(art, [2.14]);
      const hold = part(art, 'held-pencil');
      const pencil = part(art, 'pencil');
      const hand = part(art, 'hand');
      const matrix = pencil.transform.baseVal.consolidate().matrix;
      const coordinates = (x, y) => new DOMPoint(x, y).matrixTransform(matrix);
      const { x: tipX, y: tipY } = coordinates(213.5, 164);
      const { x: gripX, y: gripY } = coordinates(hand.cx.baseVal.value, hand.cy.baseVal.value);
      const arm = articulatedArm(part(art, 'arm'), [[196, 141], [203, 148], [209, 144], [gripX, gripY]]);
      const paper = part(art, 'paper');
      const line = part(art, 'star-drawing');
      const length = line.getTotalLength();
      const drawKeys = [[0, 0], [.57, 0], [.72, .20], [.88, .41], [1.09, .64],
        [1.23, .83], [1.40, 1], [2.62, 1]];
      const holdKeys = [[0, 0, 0, 0], [.20, 0, 0, 0], [.39, 10, -7, -14],
        [.57, 0, 0, -17], [1.40, 0, 0, -18], [1.57, 4, -10, -12],
        [1.91, 8, -14, -6], [2.33, 0, 0, 0]];
      return t => {
        const [paperAlpha, paperY] = sample([[0, 0, 4], [.19, 0, 4], [.42, 1, 0],
          [2.38, 1, 0], [2.62, 0, 2]], t);
        opacity(paper, paperAlpha);
        transform(paper, translate(0, paperY));
        const [progress] = sample(drawKeys, t);
        const [offsetX, offsetY, angle] = sample(holdKeys, t);
        const { x, y } = line.getPointAtLength(length * progress);
        const [engaged] = sample([[0, 0], [.26, 0], [.57, 1], [1.61, 1], [2.28, 0]], t);
        const dx = (x - tipX) * engaged + offsetX;
        const dy = (y - tipY) * engaged + offsetY;
        transform(hold, `${translate(dx, dy)} ${rotate(angle, tipX, tipY)}`.trim());
        const grip = transformPoint(gripX, gripY, tipX, tipY, dx, dy, angle);
        arm(dx || dy || angle ? [[196, 141], [203, 148], [209 + dx * .6, 144 + dy * .6], grip] : null);
        opacity(line, progress > 0 ? 1 : 0);
        line.setAttribute('stroke-dashoffset', format(100 * (1 - progress)));
        const [attention] = sample([[0, 0], [.23, 0], [.56, 1], [1.98, 1], [2.29, 0]], t);
        look(t, [0, 0], attention * clamp((x - 225) * .14 - 2, -5, 4), attention * 8);
      };
    }
    function summer(art) {
      const look = eyeRig(art, [1.98]);
      const raft = part(art, 'raft');
      const hand = part(art, 'hand');
      const arm = articulatedArm(part(art, 'arm'), quadratic([198, 132], [214, 137], [211, 151]));
      const ripples = part(art, 'ripples');
      const droplets = part(art, 'droplets');
      const impact = .69;
      const reach = [[0, 0, 0], [.22, 0, 0], [.44, 14, -14], [.53, 18, -11],
        [impact, 20, 13], [.83, 17, 1], [1.02, 9, -6], [1.29, 0, 0]];
      const rocking = [[0, 0, 0], [.4, -.6, -.6], [impact, 0, 0], [.91, 3.1, 1.4],
        [1.24, -2.1, -1], [1.54, 1.15, .5], [1.88, 0, 0]];
      return t => {
        const [angle, bob] = sample(rocking, t);
        transform(raft, `${translate(0, bob)} ${rotate(angle, 140, 161)}`.trim());
        const [dx, dy] = sample(reach, t);
        transform(hand, translate(dx, dy));
        arm(dx || dy ? quadratic([198, 132], [214 + dx * .37, 137 + dy * .35], [211 + dx, 151 + dy]) : null);
        opacity(ripples, t >= impact ? 1 : 0);
        [...ripples.children].forEach((ring, index) => {
          const age = clamp((t - impact - index * .16) / .91, 0, 1);
          const spread = 1 - (1 - age) ** 2;
          ring.setAttribute('rx', format(1 + spread * (index ? 13 : 20)));
          ring.setAttribute('ry', format(.3 + spread * (index ? 3.3 : 5.4)));
          opacity(ring, ease(clamp(age * 12, 0, 1)) * (1 - age));
        });
        const age = clamp(t - impact, 0, .39);
        opacity(droplets, t > impact && age < .39 ? 1 - ease(clamp((age - .25) / .14, 0, 1)) : 0);
        [...droplets.children].forEach((drop, index) => {
          drop.setAttribute('cx', format(231 + (20 + index * 13) * age));
          drop.setAttribute('cy', format(166 - (35 + index * 15) * age + 128 * age ** 2));
        });
        const [eyeX, eyeY] = sample([[0, 0, 0], [.23, 0, 0], [.5, 7, 2], [.76, 8, 8],
          [1.25, 10, 7], [1.76, 0, 0]], t);
        look(t, [0, 0], eyeX, eyeY);
      };
    }
    function growth(art) {
      const look = eyeRig(art, [1.15, 2.31]);
      const leaves = [...part(art, 'sprout').querySelectorAll('path')].map(bendOutline);
      const breeze = part(art, 'breeze');
      const body = part(art, 'growth-body');
      const arms = [
        ['left', [82, 138], [63, 136], [63, 120], [93, 94]],
        ['right', [198, 137], [219, 132], [219, 116], [187, 94]],
      ].map(([side, shoulder, elbow, rest, contact]) => ({
        hand: part(art, `${side}-hand`),
        arm: articulatedArm(part(art, `${side}-arm`), quadratic(shoulder, elbow, rest)),
        shoulder, elbow, rest, contact,
      }));
      const gust = [[0, 0], [.34, 0], [.67, 11], [.84, 15], [1.00, 13],
        [1.23, -5], [1.42, 3.1], [1.60, -1.8], [1.84, 0]];
      const shake = [[0, 0, 1], [.72, 0, 1], [.91, -7, .97], [1.09, 8.5, .96],
        [1.25, -8, .96], [1.45, 7, .97], [1.63, -3, .978], [1.82, 0, .984], [2.14, 0, 1]];
      const handsUp = [[0, 0], [.48, 0], [.85, 1], [1.88, 1], [2.23, 0]];
      return t => {
        const [lean, height] = sample(shake, t);
        if (lean || height !== 1) transformMatrix(body, groundMatrix(1, height, lean));
        else transform(body, '');
        const force = sample(gust, t)[0] - (lean - sample(shake, t - .07)[0]) * .42;
        const trailing = sample(gust, t - .11)[0] - sample(shake, t - .09)[0] * .37;
        for (const bend of leaves) {
          bend(force || trailing ? (x, y) => {
            const height = clamp((64 - y) / 35, 0, 1.1);
            const leaf = clamp((x - 138) / 29, 0, 1);
            const distance = mix(force, trailing, .76 * leaf) * height ** 1.52;
            return [distance, distance * (.07 + (x - 139) / 83)];
          } : null);
        }
        const [air, windX] = sample([[0, 0, 0], [.22, 0, 0], [.43, .77, 22],
          [.75, .43, 46], [1.03, 0, 67]], t);
        opacity(breeze, air);
        transform(breeze, translate(windX, -2 * air));
        arms.forEach(({ hand, arm, shoulder, elbow, rest, contact }, index) => {
          const [up] = sample(handsUp, t - index * .045);
          const [dx, dy] = [mix(rest[0], contact[0], up) - rest[0],
            mix(rest[1] - 3.5, contact[1], up) - (rest[1] - 3.5)];
          transform(hand, translate(dx, dy));
          arm(up ? quadratic(shoulder, [elbow[0] + dx * .31, elbow[1] + dy * .86],
            [rest[0] + dx, rest[1] + dy]) : null);
        });
        const [attention] = sample([[0, 0], [.28, 0], [.59, 1], [.81, 1], [1.15, .27], [1.81, .23], [2.14, 0]], t);
        look(t, [0, 0], .42 * force - lean * .57, -8 * attention);
      };
    }
    function trophy(art) {
      const look = eyeRig(art, [2.04]);
      const cup = part(art, 'held-trophy');
      const glint = part(art, 'glint');
      const arm = articulatedArm(part(art, 'arm'), [[197, 136], [215, 139], [225, 124], [221, 109.3]]);
      const lift = [[0, 0, 0, 0], [.23, 0, 0, 0], [.49, -5, 10, -4],
        [.64, -4, 10, -3], [1.02, 4, -18, .7], [1.16, 4, -16, 0], [1.56, 4, -16, 0],
        [2.18, 0, .9, -.2], [2.39, 0, 0, 0]];
      return t => {
        const [dx, dy, angle] = sample(lift, t);
        transform(cup, `${translate(dx, dy)} ${rotate(angle, 221, 105)}`.trim());
        const grip = transformPoint(221, 109.3, 221, 105, dx, dy, angle);
        arm(dx || dy || angle ? [[197, 136], [215 + dx * .4, 139 + dy * .27],
          [225 + dx * .65, 124 + dy * .70], grip] : null);
        const [shine, scale] = sample([[0, 0, .5], [1.12, 0, .55], [1.29, 1, 1], [1.45, .56, .75], [1.61, 0, .3]], t);
        opacity(glint, shine);
        transform(glint, shine ? `translate(238 48) scale(${format(scale)}) translate(-238 -48)` : '');
        const [attention] = sample([[0, 0], [.24, 0], [.54, 1], [1.70, 1], [2.16, 0]], t);
        look(t, [0, 0], attention * 5, attention * clamp(dy * .29 - 3, -9, 2));
      };
    }
    function graduate(art) {
      const look = eyeRig(art, [.72, 2.35]);
      const cap = part(art, 'cap');
      const body = part(art, 'body');
      const hand = part(art, 'hand');
      const shoulder = [198, 138];
      const restHand = [217, 109.5];
      const arm = articulatedArm(part(art, 'arm'), quadratic(shoulder, [218, 130], [217, 113]));
      const cord = [...part(art, 'cord').children].map(bendOutline);
      const tassel = part(art, 'tassel');
      const nod = [[0, 1, 0], [.21, 1, 0], [.42, 1.024, -2.4],
        [.76, .915, 5.5], [.95, .95, 2.5], [1.19, 1, 0]];
      const slip = [[0, 0, 0], [.40, 0, -2], [.76, 5, 13.5], [.99, 6, 12],
        [1.34, 6, 12], [1.76, 0, -.7], [1.88, 0, 0]];
      const reach = [[0, 0], [.91, 0], [1.04, .10], [1.33, 1], [1.90, 1], [2.10, .64], [2.33, 0]];
      const swing = [[0, 0], [.52, 0], [.77, -6], [.99, -13], [1.23, 8],
        [1.45, -4], [1.68, 9], [1.91, -7], [2.10, 3], [2.29, 0]];
      return t => {
        const [height, lean] = sample(nod, t);
        const [shift, angle] = sample(slip, t);
        const matrix = groundMatrix(1, height, lean);
        const moving = height !== 1 || lean;
        if (moving) transformMatrix(body, matrix);
        else transform(body, '');
        const [, crown] = point(matrix, [140, 63.5]);
        const capX = lean + shift;
        const capY = crown - 63.5 + shift * .31;
        transform(cap, `${translate(capX, capY)} ${rotate(angle, 140, 63.5)}`.trim());
        const [touch] = sample(reach, t);
        const contact = transformPoint(185, 51.5, 140, 63.5, capX, capY, angle);
        const neutral = point(matrix, restHand);
        const handX = mix(neutral[0], contact[0], touch) + 12 * Math.sin(Math.PI * touch);
        const handY = mix(neutral[1], contact[1], touch);
        transform(hand, translate(handX - restHand[0], handY - restHand[1]));
        const elbow = [mix(218, 231, touch), mix(130, 82, touch)];
        arm(touch || moving ? quadratic(point(matrix, shoulder), elbow, [handX, handY + 3.5]) : null);
        const [dangle] = sample(swing, t);
        for (const bend of cord) {
          bend(dangle ? (x, y) => y > 61 ? transformPoint(x, y, 100, 61, 0, 0, dangle)
            .map((coordinate, axis) => coordinate - [x, y][axis]) : [0, 0] : null);
        }
        transform(tassel, rotate(dangle, 100, 61));
        const [up, gazeX] = sample([[0, 0, 0], [.7, 0, -3], [.88, 2, 1], [1.22, 1, 6],
          [1.7, 1, 4], [2.13, 0, 0]], t);
        look(t, eyeOffset(matrix), gazeX, (1 - height) * 40 - 9 * up);
      };
    }
    function coffee(art) {
      const look = eyeRig(art, [2.25]);
      const arm = articulatedArm(part(art, 'arm'), [[198, 132], [198, 139], [204, 145], [210, 142]]);
      const cup = part(art, 'held-cup');
      const stillSteam = part(art, 'rest-steam');
      const steam = part(art, 'steam-trails');
      const mouth = part(art, 'blow-mouth');
      const air = part(art, 'breath-lines');
      const cupKeys = [[0, 0, 0], [.20, 0, 0], [.61, -7, -15], [1.75, -7, -15],
        [2.31, 0, 0]];
      const breaths = [[0, 0], [.68, 0], [.77, .35], [.86, 1], [1.06, .12], [1.20, 0],
        [1.33, .95], [1.54, .13], [1.73, 0]];
      return t => {
        const [dx, dy] = sample(cupKeys, t);
        transform(cup, translate(dx, dy));
        const lift = -dy / 15;
        arm(lift ? [[198, 132], [198 + lift, mix(139, 131, lift)],
          [mix(204, 201, lift), mix(145, 129, lift)], [210 + dx, 142 + dy]] : null);
        const [switchSteam] = sample([[0, 0], [.22, 0], [.54, 1], [2.21, 1], [2.50, 0]], t);
        opacity(stillSteam, 1 - switchSteam);
        opacity(steam, switchSteam);
        [...steam.children].forEach((trail, index) => {
          const x = 234 + index * 10;
          const [puff] = sample(breaths, t - .065 - index * .055);
          const sideways = 25 * puff;
          const swirl = Math.sin((t - index * .10) * 8) * (1.8 - puff);
          trail.setAttribute('d', `M${x} 122 C${x - 5 + sideways * .24} 117 ${x + 5 + sideways * .65} ${111 + 4 * puff} ${x + sideways * .76} ${109 + 5 * puff}
            Q${x - 5 + sideways + swirl} ${104 + 9 * puff} ${x + sideways + swirl} ${101 + 11 * puff}`);
          opacity(trail, .84 - index * .19 - .20 * puff);
        });
        const [puff] = sample(breaths, t);
        const [attention] = sample([[0, 0], [.22, 0], [.61, 1], [1.81, 1], [2.13, 0]], t);
        const [opened] = sample([[0, 0], [.655, 0], [.79, 1], [.99, 1], [1.13, 0],
          [1.19, 0], [1.31, 1], [1.49, 1], [1.68, 0]], t);
        opacity(mouth, opened);
        transform(mouth, `translate(${format(173 + puff * 1.25)} ${format(125 - puff * .8)})
          rotate(-13) scale(${format(.64 + puff * .36)} ${format(.26 + opened * .77)})`);
        opacity(air, puff * .76);
        transform(air, translate(puff * 3, -puff * 1.8));
        look(t, [0, 0], attention * 5, attention * 3 - puff * 2, 1 - puff * .13);
      };
    }
    return { painter, summer, growth, trophy, graduate, coffee };
  }

  function createKiteAction(scene) {
    const select = name => scene.querySelector('[data-' + name + ']');
    const bendKiteThread = bendOutline(select('kite-thread'));
    const kite = select('kite');
    const kiteTail = select('kite-tail');
    function drawKite(time) {
      const gust = t => ease(clamp((t - 2.25) / .47, 0, 1)) * ease(clamp((7.05 - t) / .60, 0, 1));
      const breeze = t => (t - 2.29) * Math.PI * 2 / 2.07;
      const strength = gust(time);
      const lagged = time - .16;
      const dx = 12 * Math.sin(breeze(time)) * strength;
      const dy = (-4 - 4.8 * Math.sin(breeze(time) + .8)) * strength;
      const tilt = 11 * Math.sin(breeze(time) + .66) * strength;
      const tailX = 7.5 * Math.sin(breeze(lagged)) * gust(lagged);
      const tailY = (-2.6 - 2.8 * Math.sin(breeze(lagged) + .8)) * gust(lagged);
      const tailTilt = -19 * Math.sin(breeze(lagged) + .39) * gust(lagged);
      transform(kite, strength ? 'translate(' + dx + ' ' + dy + ') rotate(' + tilt + ' 233 57)' : '');
      transform(kiteTail, tailX || tailY ? 'translate(' + tailX + ' ' + tailY + ') rotate(' + tailTilt + ' 228 79)' : '');
      bendKiteThread(strength || tailX || tailY ? (x, y) => {
        if (y < 79) {
          const p = ease(clamp((y - 57) / 22, 0, 1));
          return [mix(dx, tailX, p), mix(dy, tailY, p)];
        }
        const p = 1 - ease(clamp((y - 79) / 57, 0, 1));
        return [tailX * p, tailY * p];
      } : null);
    }
    const squash = [[2.3, 1, 0], [2.7, 0.978, -0.02], [3.04, 1.028, 0.028], [3.75, 1, 0]];
    const eye = createEye(scene, 'avatar-paleyellow-kite', [0.73, 3.22, 6.58]);
    return time => {
      drawEye(eye, time);
      poseOnGround(eye, squash, time);
      drawKite(time);
    };
  }

  function createStampAction(scene) {
    const select = name => scene.querySelector('[data-' + name + ']');
    const bendStampArm = articulatedArm(select('stamp-arm'), [[197, 139], [187, 145], [173, 145], [161, 140]]);
    const stamp = select('stamp');
    const stampHand = select('stamp-hand');
    const stampInk = select('stamp-ink');
    const stampKeys = [
      [4.88, 0, 0, 0], [5.09, -1, -12, -6], [5.39, -4, -13, -3],
      [5.58, -7, 6.2, 0], [5.70, -7, 6.2, 0], [5.91, -4, -8, -5], [6.30, 0, 0, 0],
    ];
    const inkContact = 5.58;
    function drawStamp(time, animated) {
      const [dx, dy, angle] = sample(stampKeys, time);
      const moving = dx || dy || angle;
      const grip = [161 + dx, 140 + dy];
      transform(stamp, moving ? 'translate(' + dx + ' ' + dy + ') rotate(' + angle + ' 161 140)' : '');
      transform(stampHand, moving ? 'translate(' + dx + ' ' + dy + ')' : '');
      bendStampArm(moving ? [[197, 139], [187, 145 + dy * .20], [173 + dx * .45, 145 + dy * .64], grip] : null);
      // When playing, the postcard starts blank and the original heart appears at contact.
      if (animated && time < inkContact) stampInk.setAttribute('opacity', '0');
      else stampInk.removeAttribute('opacity');
    }
    const squash = [[4.94, 1, 0], [5.27, 1.016, -0.007], [5.58, 0.963, 0.012], [5.75, 1.022, -0.008], [6.28, 1, 0]];
    const eye = createEye(scene, 'avatar-paleblue-stamp', [1.72, 4.94, 6.92]);
    return time => {
      drawEye(eye, time);
      poseOnGround(eye, squash, time);
      drawStamp(time, true);
    };
  }

  function createBowAction(scene) {
    const select = name => scene.querySelector('[data-' + name + ']');
    const bendBowLeft = bendOutline(select('bow-arm-left'));
    const bendBowRight = bendOutline(select('bow-arm-right'));
    const bow = select('bow');
    const ribbons = select('bow-ribbons');
    const bowHands = [select('bow-hand-left'), select('bow-hand-right')];
    const bowKeys = [
      [5.46, 0, 0, 0, 1, 1], [5.62, 0, -2, 0, .96, 1.04],
      [5.84, -4, -4, -12, 1.15, .92], [6.01, -4, -4, -12, 1.15, .92],
      [6.23, 3, -4, 8, 1.10, .96], [6.37, -1, -1, -5, 1.05, 1.05],
      [6.54, 0, -2, 2, .98, 1.04], [6.82, 0, 0, 0, 1, 1],
    ];
    function drawBow(time) {
      const [dx, dy, angle, sx, sy] = sample(bowKeys, time);
      const moving = dx || dy || angle || sx !== 1 || sy !== 1;
      transform(bow, moving ? 'translate(' + (140 + dx) + ' ' + (139 + dy) + ') rotate(' + angle +
        ') scale(' + sx + ' ' + sy + ') translate(-140 -139)' : '');
      const [ribbonAngle] = sample([[5.68, 0], [5.97, 9], [6.18, -4], [6.43, 11], [6.60, -7],
        [6.75, 3], [6.96, 0]], time);
      transform(ribbons, ribbonAngle ? 'rotate(' + ribbonAngle + ' 140 141)' : '');
      const grips = [116, 164].map((x, index) => {
        const [newX, newY] = transformPoint(x, 139, 140, 139, dx, dy, angle, sx, sy);
        const delta = [newX - x, newY - 139];
        transform(bowHands[index], moving ? 'translate(' + delta.join(' ') + ')' : '');
        return delta;
      });
      bendBowLeft(moving ? x => grips[0].map(value => value * ease(clamp((x - 82) / 34, 0, 1))) : null);
      bendBowRight(moving ? x => grips[1].map(value => value * ease(clamp((197 - x) / 33, 0, 1))) : null);
    }
    const squash = [[5.54, 1, 0], [5.73, 0.962, -0.012], [6.06, 1.033, 0.028], [6.3, 0.983, -0.019], [6.61, 1.026, 0.012], [6.94, 1, 0]];
    const eye = createEye(scene, 'avatar-hotpink-bow', [1.08, 4.5, 6.55, 6.87]);
    return time => {
      drawEye(eye, time);
      poseOnGround(eye, squash, time);
      drawBow(time);
    };
  }

  function createFreshgreenActions() {
    const part = (art, name) => art.querySelector(`[data-part="${name}"]`);
    const baseline = 176;
    const eyeCentre = [140, 104];
    const translate = (x, y) => x || y ? `translate(${format(x)} ${format(y)})` : '';
    const transformMatrix = (node, values) =>
      transform(node, `matrix(${values.map(format).join(' ')})`);

    function groundMatrix(width, height, lean) {
      const shear = lean / (63.5 - baseline);
      return [width, 0, shear, height, 140 * (1 - width) - baseline * shear, baseline * (1 - height)];
    }

    function point([a, b, c, d, e, f], [x, y]) {
      return [a * x + c * y + e, b * x + d * y + f];
    }

    function eyeRig(art, blinks) {
      const { x, y, width, height } = localEyeBox(art);
      const wrapper = part(art, 'eye');
      const pupil = part(art, 'pupil');
      const cx = pupil.hasAttribute('cx') ? Number(pupil.getAttribute('cx'))
        : Number(pupil.getAttribute('x')) + Number(pupil.getAttribute('width')) / 2;
      const cy = pupil.hasAttribute('cy') ? Number(pupil.getAttribute('cy'))
        : Number(pupil.getAttribute('y')) + Number(pupil.getAttribute('height')) / 2;
      const eye = {
        blinks,
        clip: part(art, 'eyelid'),
        closed: part(art, 'eye-closed'),
        left: x - .8, right: x + width + .8, mid: x + width / 2,
        yTop: y - 1, yBottom: y + height + 1, yLid: y + height * .51, yBend: y + height * .85,
        lastBlink: 0,
      };
      return (t, offset, gazeX, gazeY, size = 1) => {
        transform(wrapper, translate(...offset));
        const move = translate(gazeX / 8.9, gazeY / 8.9);
        const resize = size === 1 ? '' : `translate(${cx} ${cy}) scale(${size}) translate(${-cx} ${-cy})`;
        transform(pupil, [move, resize].filter(Boolean).join(' '));
        drawEye(eye, t);
      };
    }

    function eyeOffset(matrix) {
      return point(matrix, eyeCentre).map((coordinate, i) => coordinate - eyeCentre[i]);
    }

    function quadratic(start, control, end) {
      return [start, start.map((value, i) => mix(value, control[i], 2 / 3)),
        end.map((value, i) => mix(value, control[i], 2 / 3)), end];
    }


    function rotate(angle, x, y) {
      return angle ? `rotate(${format(angle)} ${x} ${y})` : '';
    }

    function move(node, dx, dy, angle = 0, x = 0, y = 0) {
      transform(node, `${translate(dx, dy)} ${rotate(angle, x, y)}`.trim());
    }

    function opacity(node, value) {
      node.setAttribute('opacity', format(value));
    }

    function announce(art) {
      const look = eyeRig(art, [1.94]);
      const horn = part(art, 'held-megaphone');
      const mouth = part(art, 'shout-mouth');
      const lines = part(art, 'sound-lines');
      const grip = [216, 138];
      const arm = articulatedArm(part(art, 'arm'), [[197, 143], [203, 152], [212, 149], grip]);
      const reach = [[0, 0], [.19, 0], [.34, -.08], [.57, 1], [1.50, 1], [1.94, 0]];
      const calls = [[0, 0, 0], [.60, 0, 0], [.70, .74, 1.1], [.78, 1, 4.6], [.87, .59, -1.35],
        [.99, .09, 0], [1.06, 0, 0], [1.13, .58, 0], [1.21, 1, 5.1], [1.28, .66, -1.45], [1.43, 0, 0]];
      return t => {
        const [close] = sample(reach, t);
        const [voice, recoil] = sample(calls, t);
        const dx = -36 * close + recoil * .62;
        const dy = -.5 * close - recoil * .33;
        const angle = close * 1.6 + recoil;
        move(horn, dx, dy, angle, ...grip);
        arm(dx || dy || angle ? [[197, 143], [203 + close * 3, 152 + close * 3], [212 - close * 20, 149 + dy * .55],
          transformPoint(...grip, ...grip, dx, dy, angle)] : null);
        opacity(mouth, ease(clamp(voice * 2.6, 0, 1)));
        transform(mouth, `translate(152.5 ${format(128.8 - voice * 1.6)})
          scale(${format(.82 + .18 * voice)} ${format(.16 + .92 * voice)})`);
        const [restMarks] = sample([[0, 1], [.12, 1], [.37, 0], [1.79, 0], [2.19, 1]], t);
        const scale = mix(.55, 1.57, voice);
        opacity(lines, Math.max(restMarks, voice));
        transform(lines, restMarks ? '' : `translate(240 123) scale(${format(scale)}) translate(-240 -123)`);
        look(t, [0, 0], 3.6 * close, -3 * voice, 1 - voice * .12);
      };
    }
    function gift(art) {
      const look = eyeRig(art, [1.27, 2.34]);
      const box = part(art, 'held-gift');
      const leftBow = part(art, 'left-bow');
      const rightBow = part(art, 'right-bow');
      const sides = [
        ['left', [82, 139], [79, 152], [99, 157], [110, 149]],
        ['right', [196, 139], [206, 151], [186, 158], [178, 149]],
      ].map(([side, shoulder, elbow, wrist, grip]) => ({
        shoulder, elbow, wrist, grip,
        bend: articulatedArm(part(art, `${side}-arm`), [shoulder, elbow, wrist, grip]),
      }));
      const pose = [[0, 0, 0, 1, 0], [.21, 0, 0, 1, 0], [.36, -1, 2.8, .985, -2],
        [.73, 1.8, -10, 1.12, 1.7], [.89, 1, -9, 1.105, 0],
        [1.58, 1, -9, 1.105, 0], [2.15, -.5, 1, .993, -.6], [2.31, 0, 0, 1, 0]];
      const bow = [[0, 0], [.65, 0], [.77, 7], [.96, -8.4], [1.10, 5], [1.23, -2],
        [1.42, 0], [2.03, 3], [2.19, -3], [2.34, 0]];
      return t => {
        const [dx, dy, scale, angle] = sample(pose, t);
        const changing = dx || dy || scale !== 1 || angle;
        transform(box, changing ? `translate(${format(144 + dx)} ${format(150 + dy)}) rotate(${format(angle)})
          scale(${format(scale)}) translate(-144 -150)` : '');
        for (const { shoulder, elbow, wrist, grip, bend } of sides) {
          const end = transformPoint(...grip, 144, 150, dx, dy, angle, scale, scale);
          bend(changing ? [shoulder, [elbow[0], elbow[1] + dy * .37],
            [wrist[0] + (end[0] - grip[0]) * .65, wrist[1] + dy * .7], end] : null);
        }
        transform(leftBow, rotate(sample(bow, t)[0], 146, 128));
        transform(rightBow, rotate(-sample(bow, t - .045)[0] * .78, 146, 128));
        const [x, y] = sample([[0, 0, 0], [.32, -2.5, 3], [.77, -8, -3], [1.56, -8, -3],
          [1.72, 3, 3.5], [2.24, 0, 0]], t);
        look(t, [0, 0], x, y);
      };
    }
    function explorer(art) {
      const look = eyeRig(art, [2.22]);
      const goggles = part(art, 'goggles');
      const hand = part(art, 'hand');
      const eye = part(art, 'eye');
      const { x, y, width, height } = localEyeBox(art);
      const centre = [x + width / 2, y + height / 2];
      const grip = [181, 85];
      const arm = articulatedArm(part(art, 'arm'), [[198, 130], [214, 116], [201, 98], grip]);
      const gogglesPose = [[0, 0, 0], [.22, 0, 0], [.40, -.8, .5], [.68, -6.6, -3.8],
        [.84, -6.4, -3.3], [1.02, -2.4, 1.3], [1.14, -3.5, -.65], [1.35, -3.1, 0], [2.18, 0, 0]];
      const handAway = [[0, 0, 0], [.82, 0, 0], [1.05, 16, 11], [1.30, 21, 19], [1.95, 21, 19], [2.38, 0, 0]];
      const eyes = [[0, 1, 0, 0], [.25, 1, 0, 0], [.62, .87, -9, -8], [.86, .75, -3, -4],
        [1.06, .47, 9, 0], [1.38, .46, 11, 0], [1.51, 1.23, 11, -1],
        [1.80, 1.16, 10, -1], [2.06, 1, 0, 0]];
      return t => {
        const [up, tilt] = sample(gogglesPose, t);
        const [awayX, awayY] = sample(handAway, t);
        move(goggles, 0, up, tilt, 140, 76);
        const [gx, gy] = transformPoint(...grip, 140, 76, 0, up, tilt);
        const handX = gx + awayX, handY = gy + awayY;
        transform(hand, translate(handX - grip[0], handY - grip[1]));
        arm(up || tilt || awayX ? [[198, 130], [214 + awayX * .28, 116],
          [201 + awayX * .62, 98 + awayY * .68 + up * .47], [handX, handY]] : null);
        const [open, gazeX, gazeY] = sample(eyes, t);
        look(t, [0, 0], gazeX, gazeY, open > 1 ? 1.06 : 1);
        if (open !== 1) transform(eye, `translate(${centre.join(' ')}) scale(1 ${format(open)})
          translate(${-centre[0]} ${-centre[1]})`);
      };
    }
    function plane(art) {
      const look = eyeRig(art, [2.03]);
      const body = part(art, 'body');
      const hand = part(art, 'hand');
      const planeArt = part(art, 'plane');
      const trail = part(art, 'flight-trail');
      const grip = [238, 112];
      const arm = articulatedArm(part(art, 'arm'), [[198, 130], [211, 130], [225, 119], [234, 114]]);
      const release = .78;
      const flightDuration = 1.02;
      const launch = [[0, 238, 112, 2], [.18, 238, 112, 2], [.46, 198, 126, 17],
        [.59, 200, 126, 15], [release, 229, 103, -10], [.94, 245, 94, -13],
        [1.16, 241, 99, -4], [1.69, 231, 122, 0], [2.15, 238, 112, 0]];
      const origin = sample(launch, release);
      return t => {
        const [handX, handY, handAngle] = sample(launch, t);
        const airborne = t >= release;
        const p = clamp((t - release) / flightDuration, 0, 1);
        const pathX = origin[0] + 94 * p - 7 * p ** 2;
        const pathY = origin[1] - 33 * p + 49 * p ** 2;
        const pitch = sample([[0, -10], [.19, -12], [.43, -3], [.72, 10], [1, 19]], p)[0];
        const [x, y, angle] = airborne ? [pathX, pathY, pitch] : [handX, handY, handAngle];
        move(planeArt, x - 245, y - 79, angle, 245, 79);
        transform(hand, translate(handX - grip[0], handY - grip[1]));
        const [follows] = sample([[0, 0], [.40, -3.9], [.57, -4.3], [.81, 4.7], [1.18, 1.35], [1.55, 0]], t);
        const matrix = groundMatrix(1, 1, follows);
        if (follows) transformMatrix(body, matrix);
        else transform(body, '');
        arm(handX !== grip[0] || handY !== grip[1] || follows ? [point(matrix, [198, 130]),
          [211 + (handX - grip[0]) * .30, 130 + (handY - grip[1]) * .16],
          [225 + (handX - grip[0]) * .72, 119 + (handY - grip[1]) * .54], [handX - 4, handY + 2]] : null);
        opacity(trail, airborne ? ease(clamp(p * 12, 0, 1)) * (1 - ease(clamp((p - .71) / .26, 0, 1))) : 0);
        [...trail.children].forEach((dot, index) => {
          dot.setAttribute('cx', format(x - 21 - index * 6));
          dot.setAttribute('cy', format(y - 1 - (pitch * .13) + index * 1.9));
        });
        const [gazeX, gazeY] = sample([[0, 0, 0], [.47, -2, 6], [.77, 8, -3], [1.08, 12, -7],
          [1.52, 13, -3], [1.79, 8, 4], [2.18, 0, 0]], t);
        look(t, eyeOffset(matrix), gazeX, gazeY);
      };
    }
    function chef(art) {
      const look = eyeRig(art, [2.31]);
      const spatula = part(art, 'held-spatula');
      const inner = part(art, 'spatula-art');
      const hand = part(art, 'spatula-hand');
      const food = part(art, 'pancake');
      const face = part(art, 'pancake-face');
      const flourish = part(art, 'flourish');
      const base = inner.transform.baseVal.consolidate().matrix;
      const grip = new DOMPoint(228, 116).matrixTransform(base);
      const blade = new DOMPoint(232, 78).matrixTransform(base);
      const arm = articulatedArm(part(art, 'arm'), [[197, 135], [209, 149], [217, 130], [grip.x, grip.y]]);
      const launch = .92, land = 1.52;
      const beats = [[0, 0, 0, 0], [.20, 0, 0, 0], [.48, -19, 17, 57], [.66, -22, 24, 75],
        [.79, -22, 29, 80], [launch, -19, 6, 61], [1.04, -18, 9, 66],
        [1.35, -21, 14, 73], [land, -20, 16, 73], [1.60, -20, 23, 79],
        [1.77, -20, 17, 72], [2.08, -20, 17, 72], [2.45, 0, 0, 0]];
      function foodContact(t) {
        const [dx, dy, angle] = sample(beats, t);
        const [x, y] = transformPoint(blade.x, blade.y, grip.x, grip.y, dx, dy, angle);
        return [x, y - 6, angle - 68];
      }
      const takeOff = foodContact(launch);
      const landing = foodContact(land);
      return t => {
        const [dx, dy, angle] = sample(beats, t);
        move(spatula, dx, dy, angle, grip.x, grip.y);
        const turnPalm = ease(clamp((angle - 6) / 49, 0, 1));
        const reachAcross = 10 * turnPalm;
        const rollAlong = 3.5 * Math.sin(Math.PI * turnPalm);
        transform(hand, translate(reachAcross, rollAlong));
        const palm = new DOMPoint(228 + reachAcross, 116 + rollAlong).matrixTransform(base);
        const [hx, hy] = transformPoint(palm.x, palm.y, grip.x, grip.y, dx, dy, angle);
        const level = clamp(angle / 73, 0, 1);
        arm(dx || dy || angle ? [[mix(197, 199, level), mix(135, 141, level)],
          [mix(209, mix(199, hx, .34), level), mix(149, Math.max(144, hy + 5.5), level)],
          [mix(217, mix(199, hx, .82), level), mix(130, hy + 5, level)], [hx, hy]] : null);
        const [show] = sample([[0, 0], [.45, 0], [.62, 1], [2.00, 1], [2.32, 0]], t);
        opacity(food, show);
        opacity(flourish, 1 - show * .78);
        const airborne = t > launch && t < land;
        const p = clamp((t - launch) / (land - launch), 0, 1);
        const [x, y, tilt] = airborne ? [mix(takeOff[0], landing[0], p),
          mix(takeOff[1], landing[1], p) - 4 * 46 * p * (1 - p),
          mix(takeOff[2], landing[2], p) - 17 * Math.sin(Math.PI * p)] : foodContact(t);
        const fold = Math.cos(Math.PI * p);
        face.setAttribute('fill', fold >= 0 ? '#FFE6A0' : '#E2A15B');
        transform(food, `translate(${format(x)} ${format(y)}) rotate(${format(tilt)})
          scale(1 ${format(Math.max(.18, Math.abs(fold)))})`);
        const [ey, ex] = sample([[0, 0, 0], [.47, 6, 5], [.91, 0, 8], [1.19, -12, 6],
          [1.55, 6, 9], [1.87, 4, 6], [2.20, 0, 0]], t);
        look(t, [0, 0], ex, ey);
      };
    }
    function flower(art) {
      const look = eyeRig(art, [.77, 2.45]);
      const body = part(art, 'body');
      const flowerArt = part(art, 'flower');
      const bloom = part(art, 'bloom');
      const hand = part(art, 'hand');
      const glints = part(art, 'sparkles');
      const bends = [...flowerArt.children].filter(node => node.tagName === 'path').map(bendOutline);
      const grip = [221, 146];
      const neck = [219, 99];
      const arm = articulatedArm(part(art, 'arm'), [[198, 139], [202, 147], [213, 150], grip]);
      const pose = [[0, 0, 0, 0, 0], [.16, 0, 0, 0, 0], [.42, -4, -3, -1, 6],
        [.68, -8, -6, -6, 10], [.87, -7, -6, -5, 9], [1.19, 1, 1, 2.1, -1.7], [1.44, 0, 0, 0, 0]];
      const wind = [[0, 0], [.52, 0], [.81, -3.2], [1.15, 8], [1.44, -9],
        [1.71, 11], [1.99, -8.2], [2.24, 6.3], [2.49, -3.1], [2.73, 0]];
      return t => {
        const [dx, dy, tilt, lean] = sample(pose, t);
        const matrix = groundMatrix(1, 1, lean);
        if (lean) transformMatrix(body, matrix);
        else transform(body, '');
        move(flowerArt, dx, dy, tilt, ...grip);
        transform(hand, translate(dx, dy));
        arm(dx || dy || lean ? [point(matrix, [198, 139]), [202 + dx * .25, 147 + dy * .35],
          [213 + dx * .64, 150 + dy * .75], [grip[0] + dx, grip[1] + dy]] : null);
        const [sway] = sample(wind, t);
        for (const bend of bends) {
          bend(sway ? (_, y) => {
            const flex = clamp((grip[1] - y) / (grip[1] - neck[1]), 0, 1);
            return [sway * flex ** 1.55, Math.abs(sway) * flex ** 2 * .075];
          } : null);
        }
        move(bloom, sway, Math.abs(sway) * .075, sway * 1.26, ...neck);
        opacity(glints, sample([[0, 1], [.36, 1], [.61, .48], [1.39, .74], [2.46, .84], [2.73, 1]], t)[0]);
        const [focus] = sample([[0, 0], [.30, 0], [.68, 1], [2.28, .82], [2.66, 0]], t);
        look(t, eyeOffset(matrix), focus * 4 + sway * .32, -5 * focus);
      };
    }
    return { announce, gift, explorer, plane, chef, flower };
  }

  function createDeepleafActions() {
    const part = (art, name) => art.querySelector(`[data-part="${name}"]`);
    const baseline = 176;
    const eyeCentre = [140, 104];
    const translate = (x, y) => x || y ? `translate(${format(x)} ${format(y)})` : '';
    const transformMatrix = (node, values) =>
      transform(node, `matrix(${values.map(format).join(' ')})`);

    function groundMatrix(width, height, lean) {
      const shear = lean / (63.5 - baseline);
      return [width, 0, shear, height, 140 * (1 - width) - baseline * shear, baseline * (1 - height)];
    }

    function point([a, b, c, d, e, f], [x, y]) {
      return [a * x + c * y + e, b * x + d * y + f];
    }

    function eyeRig(art, blinks) {
      const { x, y, width, height } = localEyeBox(art);
      const wrapper = part(art, 'eye');
      const pupil = part(art, 'pupil');
      const cx = pupil.hasAttribute('cx') ? Number(pupil.getAttribute('cx'))
        : Number(pupil.getAttribute('x')) + Number(pupil.getAttribute('width')) / 2;
      const cy = pupil.hasAttribute('cy') ? Number(pupil.getAttribute('cy'))
        : Number(pupil.getAttribute('y')) + Number(pupil.getAttribute('height')) / 2;
      const eye = {
        blinks,
        clip: part(art, 'eyelid'),
        closed: part(art, 'eye-closed'),
        left: x - .8, right: x + width + .8, mid: x + width / 2,
        yTop: y - 1, yBottom: y + height + 1, yLid: y + height * .51, yBend: y + height * .85,
        lastBlink: 0,
      };
      return (t, offset, gazeX, gazeY, size = 1) => {
        transform(wrapper, translate(...offset));
        const move = translate(gazeX / 8.9, gazeY / 8.9);
        const resize = size === 1 ? '' : `translate(${cx} ${cy}) scale(${size}) translate(${-cx} ${-cy})`;
        transform(pupil, [move, resize].filter(Boolean).join(' '));
        drawEye(eye, t);
      };
    }

    function eyeOffset(matrix) {
      return point(matrix, eyeCentre).map((coordinate, i) => coordinate - eyeCentre[i]);
    }

    function quadratic(start, control, end) {
      return [start, start.map((value, i) => mix(value, control[i], 2 / 3)),
        end.map((value, i) => mix(value, control[i], 2 / 3)), end];
    }


    function rotate(angle, x, y) {
      return angle ? `rotate(${format(angle)} ${x} ${y})` : '';
    }

    function move(node, dx, dy, angle = 0, x = 0, y = 0) {
      transform(node, `${translate(dx, dy)} ${rotate(angle, x, y)}`.trim());
    }

    function opacity(node, value) {
      node.setAttribute('opacity', format(value));
    }

    function stretch(node, cx, cy, sx, sy, dx = 0, dy = 0) {
      transform(node, sx !== 1 || sy !== 1 || dx || dy
        ? `translate(${format(cx + dx)} ${format(cy + dy)}) scale(${format(sx)} ${format(sy)}) translate(${-cx} ${-cy})`
        : '');
    }

    function expressiveEye(art, blinks) {
      const draw = eyeRig(art, blinks);
      const eye = part(art, 'eye');
      const { x, y, width, height } = localEyeBox(art);
      const cx = x + width / 2, cy = y + height / 2;
      return (t, offset, gazeX, gazeY, opening = 1) => {
        draw(t, offset, gazeX, gazeY, opening > 1 ? 1.05 : 1);
        stretch(eye, cx, cy, 1, Math.max(.03, opening), ...offset);
        opacity(eye, ease(clamp(opening / .27, 0, 1)));
      };
    }

    function motionMarks(art, name) {
      return [...part(art, name).children].map(node => {
        const { x, y, width, height } = node.getBBox();
        return { node, x: x + width / 2, y: y + height / 2 };
      });
    }

    function graduate(art) {
      const look = eyeRig(art, [1.02, 2.80]);
      const body = part(art, 'body');
      const cap = part(art, 'cap');
      const tassel = part(art, 'tassel');
      const cords = [...part(art, 'cord').children].map(bendOutline);
      const hand = part(art, 'hand');
      const marks = motionMarks(art, 'marks');
      const rest = [216, 114.5], shoulder = [198, 139];
      const arm = articulatedArm(part(art, 'arm'), [shoulder, [209, 143], [221, 132], [216, 119]]);
      const wave = [[0, 0, 0], [.18, 0, 0], [.36, 5, -12], [.48, 13, -16],
        [.59, 4, -17], [.70, 13, -15], [.82, 5, -14], [.98, 2, -12], [1.10, 0, -9], [1.33, 0, 0]];
      const pose = [[0, 1, 0], [.20, 1, 0], [.47, .99, .9], [.99, 1, 0], [1.34, .988, 1],
        [1.71, 1.043, -1.8], [2.00, 1.035, -.7], [2.43, 1.019, 0], [2.90, 1, 0]];
      const hat = [[0, 0, 0, 0], [1.30, 0, 0, 0], [1.43, 0, -.5, -1.8], [1.72, 4.5, -15.5, -9],
        [1.97, 5, -15, -7.5], [2.27, 0, 0, .8], [2.43, 0, 0, 0]];
      const touch = [[0, 0], [.90, 0], [1.17, .79], [1.31, 1], [2.33, 1], [2.56, .61], [2.84, 0]];
      const ribbon = [[0, 0], [.41, 0], [.56, 3.8], [.83, -2], [1.17, 0], [1.45, -1],
        [1.68, 13], [1.88, -4], [2.10, 2], [2.29, -11], [2.46, 7], [2.70, -3], [2.91, 0]];
      const accents = [[0, 1, 0], [.12, .9, 1], [.25, .32, 3], [.42, 1, 4],
        [.55, .38, 9], [.70, .96, 4], [.86, 0, 11], [2.88, 0, 0], [3.10, 1, 0]];
      return t => {
        const [height, lean] = sample(pose, t);
        const matrix = groundMatrix(1, height, lean);
        if (height !== 1 || lean) transformMatrix(body, matrix);
        else transform(body, '');
        const [shift, lift, tilt] = sample(hat, t);
        const [, y] = point(matrix, [140, 63.5]);
        const capX = lean + shift, capY = y - 63.5 + lift;
        move(cap, capX, capY, tilt, 140, 65);
        const [swing] = sample(ribbon, t);
        for (const bend of cords) {
          bend(swing ? (x, y) => {
            if (y <= 53) return [0, 0];
            const [xx, yy] = transformPoint(x, y, 97, 53, 0, 0, swing);
            return [xx - x, yy - y];
          } : null);
        }
        transform(tassel, rotate(swing, 97, 53));
        const [wx, wy] = sample(wave, t);
        const [hold] = sample(touch, t);
        const edge = transformPoint(187, 52, 140, 65, capX, capY, tilt);
        const neutral = point(matrix, rest);
        const handX = mix(neutral[0] + wx, edge[0], hold) + 10 * Math.sin(Math.PI * hold);
        const handY = mix(neutral[1] + wy, edge[1], hold);
        move(hand, handX - rest[0], handY - rest[1]);
        arm(wx || wy || hold || height !== 1 || lean ? [point(matrix, shoulder),
          [mix(209, 235, hold) + wx * .16, mix(143, 129, hold)],
          [mix(221, 228, hold) + wx * .66, mix(132 + wy * .55, 79, hold)], [handX, handY + 4.5]] : null);
        marks.forEach(({ node, x, y }, index) => {
          const [alpha, spread] = sample(accents, t - index * .033);
          const settling = t > 2.84;
          const dx = settling ? 0 : handX - rest[0] + (index ? 1 : -1) * spread * .66;
          const dy = settling ? 0 : handY - rest[1] - spread * .78;
          const size = .66 + .34 * alpha;
          stretch(node, x, y, size, size, dx, dy);
          opacity(node, alpha);
        });
        look(t, eyeOffset(matrix), -4 * (1 - hold) * Math.min(1, Math.abs(wy) / 12), -7 * hold);
      };
    }
    function telescope(art) {
      const look = expressiveEye(art, [2.57]);
      const scope = part(art, 'scope-rig');
      const inside = part(art, 'scope-base').transform.baseVal.consolidate().matrix;
      const mount = new DOMPoint(222, 112).matrixTransform(inside);
      const grip = new DOMPoint(206, 108).matrixTransform(inside);
      const top = new DOMPoint(207, 78).matrixTransform(inside);
      const hand = part(art, 'hand');
      const marks = motionMarks(art, 'tap-marks');
      const arm = articulatedArm(part(art, 'arm'), [[197, 137], [206, 143], [212, 129], [grip.x, grip.y]]);
      const angles = [[0, 0], [.19, 0], [.58, -12.5], [.77, -11], [1.20, 17],
        [1.43, 12.5], [1.68, 10.5], [1.73, 13.1], [1.81, 10.5], [1.97, 10.5],
        [2.02, 12.4], [2.13, 10.0], [2.31, 9.2], [2.68, 0]];
      const taps = [[0, 0, 0], [1.35, 0, 0], [1.51, -3, 8], [1.68, -4.2, 1.8],
        [1.76, -4, 6.8], [1.86, -3.9, 8], [1.97, -4.2, 1.8], [2.06, -3.7, 7], [2.36, 0, 0]];
      const spark = [[0, 1, 0], [.12, .85, 1], [.36, 0, 4], [1.63, 0, 0],
        [1.71, .94, 3], [1.82, 0, 9], [1.94, 0, 0], [2.01, 1, 3], [2.14, 0, 9],
        [2.42, 0, 0], [2.83, 1, 0]];
      return t => {
        const [angle] = sample(angles, t);
        const [hx, hy] = sample(taps, t);
        transform(scope, rotate(angle, mount.x, mount.y));
        move(hand, hx, hy);
        const p = new DOMPoint(206 + hx, 108 + hy).matrixTransform(inside);
        const end = transformPoint(p.x, p.y, mount.x, mount.y, 0, 0, angle);
        arm(angle || hx || hy ? [[197, 137], [204.9, 142], [211 + (end[0] - grip.x) * .74,
          129 + (end[1] - grip.y) * .73], end] : null);
        const [topX, topY] = transformPoint(top.x, top.y, mount.x, mount.y, 0, 0, angle);
        marks.forEach(({ node, x, y }, index) => {
          const local = t - index * .032;
          const [alpha, spread] = sample(spark, local);
          const tapping = local > 1.62 && local < 2.21;
          const dx = tapping ? topX - x + (index ? 4 : -8) - spread * (index ? -.4 : .64) : -spread * .45;
          const dy = tapping ? topY - y - (index ? 10 : 14) - spread * .67 : -spread;
          const size = .62 + .38 * alpha;
          stretch(node, x, y, size, size, dx, dy);
          opacity(node, alpha);
        });
        const [open] = sample([[0, 1], [.21, 1], [.54, 1.11], [.92, 1.08], [1.39, 1.19],
          [1.69, 1.24], [2.15, 1.15], [2.46, 1]], t);
        look(t, [0, 0], Math.abs(angle) * .14, angle * .39, open);
      };
    }
    function cheer(art) {
      const look = eyeRig(art, [.27, 2.52]);
      const marks = motionMarks(art, 'marks');
      const arms = [
        ['left', [82, 136], [75, 146], [90, 143], -1],
        ['right', [197, 136], [206, 145], [191, 141], 1],
      ].map(([side, shoulder, elbow, grip, sign]) => ({
        hand: part(art, `${side}-hand`), pom: part(art, `${side}-pom`),
        bend: articulatedArm(part(art, `${side}-arm`), quadratic(shoulder, elbow, grip)), shoulder, elbow, grip, sign,
        marks: marks.filter(mark => (mark.x - 140) * sign > 0),
      }));
      const raise = [[0, 0], [.14, 0], [.34, -.10], [.72, 1], [1.93, 1], [2.39, 0]];
      function spinAt(t) {
        const progress = clamp((t - .28) / 2.04, 0, 1);
        return 720 * (progress - Math.sin(2 * Math.PI * progress) / (2 * Math.PI));
      }
      return t => {
        for (const { hand, pom, bend, shoulder, elbow, grip, sign, marks } of arms) {
          const local = t - (sign > 0 ? .07 : 0);
          const [amount] = sample(raise, local);
          const spin = spinAt(local);
          const theta = spin * Math.PI / 180;
          const dx = sign * amount * (24 + 4.2 * Math.sin(theta));
          const dy = amount * (-32 + 4 * Math.cos(theta + sign * .35));
          const skirt = 1 + .055 * amount * Math.sin(theta * 2);
          const edge = 1 - amount * (.15 + .09 * Math.cos(theta));
          move(hand, dx, dy);
          transform(pom, amount || spin % 360 ? `translate(${format(grip[0] + dx)} ${format(grip[1] + dy)})
            scale(${format(skirt)} ${format(edge)}) rotate(${format(sign * spin)}) translate(${-grip[0]} ${-grip[1]})` : '');
          bend(amount ? quadratic(shoulder, [elbow[0] + dx * .75, elbow[1] + dy * .34],
            [grip[0] + dx, grip[1] + dy]) : null);
          const lifted = clamp(amount, 0, 1);
          marks.forEach(({ node, x, y }, index) => {
            const flick = .5 + .5 * Math.sin(theta * 2 - index * 1.35);
            const mx = grip[0] + dx + sign * (20 + index * 8 + flick * 6);
            const my = grip[1] + dy - (29 + index * 12 + flick * 4);
            const size = 1 + lifted * (-.28 + .43 * flick);
            stretch(node, x, y, size, size, (mx - x) * lifted, (my - y) * lifted);
            opacity(node, 1 - lifted * (.48 - .43 * flick));
          });
        }
        const [amount] = sample(raise, t);
        const spin = spinAt(t);
        look(t, [0, 0], Math.sin(spin * Math.PI / 210) * 7 * amount, -3.4 * amount);
      };
    }
    function idea(art) {
      const look = expressiveEye(art, [2.33]);
      const bulb = part(art, 'bulb');
      const glass = part(art, 'bulb-glass');
      const rays = part(art, 'rays');
      const bubbles = [
        ['thought-dot-small', 202, 113, .38], ['thought-dot-large', 212, 99, .56], ['thought-cloud', 224, 61, .74],
      ].map(([name, x, y, start]) => ({ node: part(art, name), x, y, start }));
      return t => {
        const [wait, gazeX, gazeY] = sample([[0, 1, 0, 0], [.22, 1, 0, 0], [.57, .56, -6, 1], [.91, .58, 3, -2],
          [1.16, .64, 6, -2], [1.30, 1.24, 10, -8], [1.62, 1.13, 8, -6], [2.16, 1, 0, 0]], t);
        look(t, [0, 0], gazeX, gazeY, wait);
        for (const { node, x, y, start } of bubbles) {
          const [alpha, scale] = sample([[0, 0, .45], [start, 0, .45], [start + .18, 1, 1.13],
            [start + .32, 1, 1], [2.24, 1, 1], [2.48, 0, .86]], t);
          opacity(node, alpha);
          stretch(node, x, y, scale, scale);
        }
        const [power, size] = sample([[0, 0, .96], [1.11, 0, .96], [1.29, 1, 1.10],
          [1.49, .78, 1], [1.84, .68, 1], [2.20, .55, 1], [2.51, 0, .90]], t);
        opacity(bulb, sample([[0, 0], [.89, 0], [1.08, 1], [2.24, 1], [2.48, 0]], t)[0]);
        glass.setAttribute('fill', power ? '#FFE253' : '#E9DBB2');
        stretch(bulb, 224, 57, size, size);
        opacity(rays, power * .93);
        stretch(rays, 224, 55, size, size);
      };
    }
    function umbrella(art) {
      const look = expressiveEye(art, [2.91]);
      const body = part(art, 'body');
      const canopy = part(art, 'canopy');
      const shaft = part(art, 'shaft');
      const hand = part(art, 'hand');
      const rain = part(art, 'wind-rain');
      const restRain = part(art, 'rest-rain');
      const grip = [209, 137];
      const arm = articulatedArm(part(art, 'arm'), [[198, 139], [202, 145], [209, 144], grip]);
      const edge = part(art, 'rain-edge');
      const trace = Array.from({ length: 73 }, (_, i) => edge.getPointAtLength(edge.getTotalLength() * i / 72));
      const right = trace.reduce((a, p, i) => p.x > trace[a].x ? i : a, 0);
      const roof = trace.slice(0, right + 1);
      const streams = [...rain.children].map((node, index) => ({
        node, index, seed: index * 11.67 + 17, phase: (index * .137) % .91,
        speed: 238 + (index * 19) % 115, period: .70 + (index % 8) * .034, length: 8 + (index * 7) % 10,
      }));
      const wind = [[0, 0, 0, 1, 0], [.23, 0, 0, 1, 0], [.54, -5, -10, .99, .62],
        [.85, -11, -16, .967, 1], [1.06, -10, -14.4, .967, .96], [1.36, -8.8, -11, .978, .88],
        [1.60, -11, -13.2, .968, .94], [1.89, -6.8, -8.5, .983, .78], [2.21, -2.4, -3.6, .991, .67],
        [2.43, .45, 1.9, 1, .46], [2.66, 0, -.65, 1, .22], [2.98, 0, 0, 1, 0]];
      return t => {
        const [shift, tilt, height, downpour] = sample(wind, t);
        const lift = -Math.abs(tilt) * .63;
        const matrix = groundMatrix(1 + .02 * downpour, height, shift * .53);
        if (downpour) transformMatrix(body, matrix);
        else transform(body, '');
        move(canopy, shift, lift, tilt, ...grip);
        move(shaft, shift, lift, tilt, ...grip);
        move(hand, shift, lift);
        arm(shift || lift ? [point(matrix, [198, 139]), [204 + shift * .32, 147],
          [212 + shift * .77, 143 + lift * .54], [grip[0] + shift, grip[1] + lift]] : null);
        opacity(restRain, 1 - ease(clamp(downpour * 2.75, 0, 1)));
        opacity(rain, downpour);
        if (downpour > 0) {
          const slope = .53 + .47 * downpour;
          const arch = roof.map(({ x, y }) => {
            const [xx, yy] = transformPoint(x, y - 8, ...grip, shift, lift, tilt);
            return [xx + slope * (yy + 15), yy];
          });
          for (const { node, index, seed, phase, period, speed, length } of streams) {
            const cycle = (t + phase) / period;
            const bornX = (seed + Math.floor(cycle) * (29 + index % 7 * 9)) % 471 - 12;
            const y = (cycle % 1) * period * speed - 15;
            let hitY = 178 + index % 5 * 2.6;
            for (let i = 1; i < arch.length; i += 1) {
              const [x0, y0] = arch[i - 1];
              const [x1, y1] = arch[i];
              if (bornX >= Math.min(x0, x1) && bornX < Math.max(x0, x1)) {
                hitY = Math.min(hitY, mix(y0, y1, (bornX - x0) / (x1 - x0)));
              }
            }
            const x = bornX - slope * (y + 15);
            const impact = y - hitY;
            if (impact < 0 && y > -10) {
              const tail = Math.min(length, y + 15);
              node.setAttribute('d', `M${format(x + tail * slope)} ${format(y - tail)} L${format(x)} ${format(y)}`);
              opacity(node, .62 + index % 5 * .075);
            } else if (impact >= 0 && impact < 16) {
              const contact = bornX - slope * (hitY + 15);
              const spread = 1.1 + impact * .20;
              node.setAttribute('d', `M${format(contact)} ${format(hitY - .5)} l${format(-spread)} -1.9
                M${format(contact + .8)} ${format(hitY - .5)} l${format(spread * .75)} -1.4`);
              opacity(node, 1 - impact / 16);
            } else {
              opacity(node, 0);
            }
          }
        }
        look(t, eyeOffset(matrix), tilt * .31 + downpour * 2, -downpour * 8, 1 - .29 * downpour);
      };
    }
    function sleep(art) {
      const look = expressiveEye(art, [3.33]);
      const shape = part(art, 'body').querySelector('path');
      const head = part(art, 'sleep-head');
      const restLid = part(art, 'rest-lid');
      const dozingLid = part(art, 'dozing-lid');
      const pom = part(art, 'cap-pom');
      const pillow = part(art, 'held-pillow');
      const symbols = motionMarks(art, 'sleep-symbols');
      const original = shape.getAttribute('d');
      // Split the flank curve to give the fold its own control points, with the base pinned.
      const neutral = original.replace('C198 120 200 144 202.5 165',
        'C194 110 196.5 121 198.3125 132.125 C200.125 143.25 201.25 154.5 202.5 165');
      const folded = 'M75.5 165 C76 138 88 109 108 94 C124 79 148 69 166 74 ' +
        'C188 75 206 91 209 105 C214 119 206 128 197 128 C193 137 201.25 154.5 202.5 165 ' +
        'Q203 176 192 176 H85 Q74 176 75.5 165Z';
      const coordinate = /-?(?:\d*\.)?\d+/g;
      const foldCoordinates = folded.match(coordinate).map(Number);
      const arms = [
        ['left', [82, 137], [83, 151], [100, 159], [107, 153]],
        ['right', [196, 138], [204, 151], [188, 159], [179, 153]],
      ].map(([side, shoulder, elbow, wrist, grip]) => ({
        side, shoulder, elbow, wrist, grip,
        bend: articulatedArm(part(art, `${side}-arm`), [shoulder, elbow, wrist, grip]),
      }));
      const nod = [[0, 0], [.21, 0], [.41, .12], [.72, .37], [1.19, 1], [1.37, .96],
        [1.56, .985], [2.79, .985], [3.24, 0]];
      const heaviness = [[0, 1], [.28, 1], [.54, .84], [.82, .47], [1.13, .13],
        [1.26, 0], [2.87, 0], [3.16, 1]];
      const compress = [[0, 0], [1.02, 0], [1.21, .085], [1.47, .041], [2.79, .041], [3.10, 0]];
      const doze = [[0, 1, 0], [.30, .49, 3], [.56, 0, 8], [1.34, 0, 0],
        [1.56, .91, 3], [1.97, .79, 10], [2.58, 0, 22], [2.98, 0, 0], [3.30, 1, 0]];
      return t => {
        const [low] = sample(nod, t);
        const [open] = sample(heaviness, t);
        const breath = Math.sin((t - 1.24) * Math.PI * 2 / 1.17) * low * ease(clamp((t - 1.37) / .30, 0, 1));
        const fold = low + breath * .027;
        let index = 0;
        shape.setAttribute('d', low ? neutral.replace(coordinate, value => {
          const target = foldCoordinates[index++];
          return target === Number(value) ? value : format(mix(Number(value), target, fold));
        }) : original);
        move(head, 21 * fold, 9.5 * fold, 15 * fold, 139, 88);
        const [tip] = sample([[0, 0], [.47, 0], [.83, -5], [1.10, -10], [1.38, 6],
          [1.66, -2.1], [1.93, 0], [3.22, 0]], t);
        transform(pom, rotate(tip + breath * 1.5, 187, 90));
        const px = 20 * low;
        const py = -20 * low + .65 * breath;
        const tilt = 5 * low + breath * .48;
        const pillowHeight = 1 - sample(compress, t)[0];
        transform(pillow, low ? `translate(${format(143 + px)} ${format(155 + py)})
          rotate(${format(tilt)}) scale(1 ${format(pillowHeight)}) translate(-143 -155)` : '');
        for (const { side, shoulder, elbow, wrist, grip, bend } of arms) {
          const end = transformPoint(...grip, 143, 155, px, py, tilt, 1, pillowHeight);
          const points = side === 'left'
            ? [[shoulder[0] + 4 * fold, shoulder[1]], [elbow[0] + px * .35, elbow[1] + py * .34],
              [wrist[0] + px * .66, wrist[1] + py * .8], end]
            : [[shoulder[0] + fold, shoulder[1] + 11 * fold], [elbow[0] + fold, elbow[1] - 2 * fold],
              [wrist[0] + 20 * fold, wrist[1] - 15 * fold], end];
          bend(low ? points : null);
        }
        const [lid] = sample([[0, 1], [.29, 1], [.51, 0], [2.91, 0], [3.25, 1]], t);
        opacity(restLid, lid);
        opacity(dozingLid, ease(clamp((.17 - open) / .17, 0, 1)));
        symbols.forEach(({ node, x, y }, index) => {
          const [alpha, rise] = sample(doze, t - index * .21);
          const size = .8 + .2 * alpha;
          stretch(node, x, y, size, size, -rise * (.27 + index * .09), -rise);
          opacity(node, alpha);
        });
        look(t, [0, 0], 4 * low, 7 * low, open);
      };
    }
    return { graduate, telescope, cheer, idea, umbrella, sleep };
  }

  function createPaleyellowActions() {
    const part = (art, name) => art.querySelector(`[data-part="${name}"]`);
    const baseline = 176;
    const eyeCentre = [140, 104];
    const translate = (x, y) => x || y ? `translate(${format(x)} ${format(y)})` : '';
    const transformMatrix = (node, values) =>
      transform(node, `matrix(${values.map(format).join(' ')})`);

    function groundMatrix(width, height, lean) {
      const shear = lean / (63.5 - baseline);
      return [width, 0, shear, height, 140 * (1 - width) - baseline * shear, baseline * (1 - height)];
    }

    function point([a, b, c, d, e, f], [x, y]) {
      return [a * x + c * y + e, b * x + d * y + f];
    }

    function eyeRig(art, blinks) {
      const { x, y, width, height } = localEyeBox(art);
      const wrapper = part(art, 'eye');
      const pupil = part(art, 'pupil');
      const cx = pupil.hasAttribute('cx') ? Number(pupil.getAttribute('cx'))
        : Number(pupil.getAttribute('x')) + Number(pupil.getAttribute('width')) / 2;
      const cy = pupil.hasAttribute('cy') ? Number(pupil.getAttribute('cy'))
        : Number(pupil.getAttribute('y')) + Number(pupil.getAttribute('height')) / 2;
      const eye = {
        blinks,
        clip: part(art, 'eyelid'),
        closed: part(art, 'eye-closed'),
        left: x - .8, right: x + width + .8, mid: x + width / 2,
        yTop: y - 1, yBottom: y + height + 1, yLid: y + height * .51, yBend: y + height * .85,
        lastBlink: 0,
      };
      return (t, offset, gazeX, gazeY, size = 1) => {
        transform(wrapper, translate(...offset));
        const move = translate(gazeX / 8.9, gazeY / 8.9);
        const resize = size === 1 ? '' : `translate(${cx} ${cy}) scale(${size}) translate(${-cx} ${-cy})`;
        transform(pupil, [move, resize].filter(Boolean).join(' '));
        drawEye(eye, t);
      };
    }

    function eyeOffset(matrix) {
      return point(matrix, eyeCentre).map((coordinate, i) => coordinate - eyeCentre[i]);
    }

    function quadratic(start, control, end) {
      return [start, start.map((value, i) => mix(value, control[i], 2 / 3)),
        end.map((value, i) => mix(value, control[i], 2 / 3)), end];
    }


    function place(node, [x, y], dx, dy, angle = 0, sx = 1, sy = sx) {
      const moving = dx || dy || angle || sx !== 1 || sy !== 1;
      transform(node, moving
        ? `translate(${format(x + dx)} ${format(y + dy)}) rotate(${format(angle)}) scale(${format(sx)} ${format(sy)}) translate(${-x} ${-y})`
        : '');
    }

    function opacity(node, value) {
      node.setAttribute('opacity', format(clamp(value, 0, 1)));
    }

    function expressiveEye(art, blinks) {
      const look = eyeRig(art, blinks);
      const eye = part(art, 'eye');
      const { x, y, width, height } = localEyeBox(art);
      const centre = [x + width / 2, y + height / 2];
      return (t, matrix, gazeX, gazeY, opening = 1) => {
        const offset = eyeOffset(matrix);
        look(t, offset, gazeX, gazeY);
        place(eye, centre, ...offset, 0, 1, opening);
      };
    }

    function heldArm(art, name) {
      const outline = part(art, name);
      const coordinates = outline.getAttribute('data-arm-spine').match(/-?\d+(?:\.\d+)?/g).map(Number);
      const rest = [0, 2, 4, 6].map(index => coordinates.slice(index, index + 2));
      const bend = articulatedArm(outline, rest);
      return (grip, matrix) => {
        const shoulder = point(matrix, rest[0]);
        const wrist = rest[3];
        const shoulderShift = shoulder.map((value, i) => value - rest[0][i]);
        const wristShift = grip.map((value, i) => value - wrist[i]);
        if (Math.hypot(...shoulderShift, ...wristShift) < .015) {
          bend(null);
          return;
        }
        const control = (index, influence) => rest[index].map((value, i) =>
          value + mix(shoulderShift[i], wristShift[i], influence));
        bend([shoulder, control(1, .28), control(2, .74), grip]);
      };
    }

    function groundBody(node, height, lean) {
      const matrix = groundMatrix(1, height, lean);
      if (height === 1 && lean === 0) transform(node, '');
      else transformMatrix(node, matrix);
      return matrix;
    }

    function icecream(art) {
      const body = part(art, 'body');
      const cap = part(art, 'cap');
      const held = part(art, 'held-cone');
      const scoop = part(art, 'scoop');
      const sparks = part(art, 'spark');
      const arm = heldArm(art, 'arm');
      const look = expressiveEye(art, [2.02]);
      const grip = [220, 134];
      const cone = [[0, 0, 0, 0], [.18, 0, 0, 0], [.42, -2, -2, 7], [.68, 0, 3, 16],
        [.80, 3, 5, 17], [.95, 16, 20, 2], [1.10, 23, 25, -7], [1.20, 22, 21, -6],
        [1.43, 17, 4, -4], [1.66, 16, 3, -4], [2.30, 0, 0, 0]];
      const slip = [[0, 0, 0, 0, 1], [.34, 0, 0, 0, 1], [.59, 9, -1.5, -7, 1],
        [.76, 17.5, -3.5, -14, 1.02], [.82, 20, 0, -16, 1],
        [.91, 13, -3.8, -10, 1], [1.01, 4, -3.5, -4, 1], [1.12, 0, 0, 0, .81],
        [1.26, 0, -1.8, 0, 1.066], [1.42, 0, 0, 0, 1]];
      const reaction = [[0, 0, 1, 0, 0], [.29, 0, 1, 0, 0], [.62, 1.4, 1.08, 4, 1],
        [.79, .2, 1.27, 8, 2], [1.02, 6, 1.25, 8, 3], [1.16, 7, 1.14, 7, 4],
        [1.44, 4, .95, 3, 2], [1.78, 2.1, 1, 2, 1], [2.28, 0, 1, 0, 0]];
      return t => {
        const [dx, dy, angle] = sample(cone, t);
        const [slipX, slipY, roll, softness] = sample(slip, t);
        const [lean, opening, gazeX, gazeY] = sample(reaction, t);
        const matrix = groundBody(body, 1, lean);
        if (lean) transformMatrix(cap, matrix);
        else transform(cap, '');
        place(held, grip, dx, dy, angle);
        place(scoop, [224, 116], slipX, slipY, roll, 1 + (1 - softness) * .6, softness);
        arm([grip[0] + dx, grip[1] + dy], matrix);
        const [power, rise] = sample([[0, 1, 0], [.24, 0, 3], [.57, 0, 0], [.73, .94, 4],
          [.95, 0, 8], [1.07, 0, 0], [1.19, .85, 3], [1.40, 0, 7], [2.18, 0, 2], [2.43, 1, 0]], t);
        place(sparks, [250, 77], Math.min(12, dx + slipX * .36), -rise, roll * .25, .78 + power * .22);
        opacity(sparks, power);
        look(t, matrix, gazeX, gazeY, opening);
      };
    }
    function ukulele(art) {
      const body = part(art, 'body');
      const hold = part(art, 'held-ukulele');
      const hands = part(art, 'held-grips');
      const strum = part(art, 'strum-hand');
      const initial = part(art, 'grips').transform.baseVal.consolidate().matrix;
      const strumArm = heldArm(art, 'strum-arm');
      const fretArm = heldArm(art, 'fret-arm');
      const restNote = part(art, 'rest-note');
      const notes = [...part(art, 'notes').children];
      const look = expressiveEye(art, [1.88]);
      const beat = [[0, 0, 1, 0], [.20, 0, 1, 0], [.36, -2.6, .986, -1.3],
        [.55, 6, 1.015, 3.1], [.68, 2.7, 1, 1.9], [.86, -5.6, .991, -3],
        [1.03, -1.6, 1.004, -.9], [1.25, 0, 1, 0]];
      const sweep = [[0, 0, 0], [.18, 0, 0], [.38, 3, -8], [.52, 8, 8],
        [.69, 6, -7.5], [.81, 11, 8], [.96, 5, 1], [1.08, 8, -8.5],
        [1.26, 15, 7.5], [1.59, 12, 5], [2.15, 0, 0]];
      const noteTimes = [.47, .76, 1.21];
      const noteLifetimes = [.62, .65, 1.19];
      const pivot = [153, 149];
      return t => {
        const [lean, height, tilt] = sample(beat, t);
        const [sx, sy] = sample(sweep, t);
        const matrix = groundBody(body, height, lean);
        const dx = lean * .46;
        const dy = (1 - height) * 35;
        place(hold, pivot, dx, dy, tilt);
        place(hands, pivot, dx, dy, tilt);
        transform(strum, translate(sx, sy));
        const grip = (x, y) => {
          const base = new DOMPoint(x, y).matrixTransform(initial);
          return transformPoint(base.x, base.y, ...pivot, dx, dy, tilt);
        };
        strumArm(grip(141 + sx, 149 + sy), matrix);
        fretArm(grip(207, 154), matrix);
        const [rest] = sample([[0, 1], [.16, 1], [.34, 0], [2.4, 0], [2.64, 1]], t);
        opacity(restNote, rest);
        for (const [index, note] of notes.entries()) {
          const progress = clamp((t - noteTimes[index]) / noteLifetimes[index], 0, 1);
          const fade = ease(clamp(progress * 10, 0, 1)) * (1 - ease(clamp((progress - .47) / .53, 0, 1)));
          place(note, [0, 0], 202 + index * 11 + progress * 9,
            101 - progress * (24 + index * 3), -10 + progress * 25, .73 + fade * .38);
          opacity(note, fade);
        }
        const [attention] = sample([[0, 0], [.18, 0], [.41, 1], [1.4, .88], [2, 0]], t);
        look(t, matrix, (sx - 7) * .36 * attention, (5 + sy * .18) * attention, 1 - .045 * attention);
      };
    }
    function letter(art) {
      const body = part(art, 'body');
      const held = part(art, 'held-letter');
      const spark = part(art, 'spark');
      const leftArm = heldArm(art, 'left-arm');
      const rightArm = heldArm(art, 'right-arm');
      const look = expressiveEye(art, [2.46]);
      const pivot = [141, 150];
      const offer = [[0, 0, 0, 0, 1, 1, 0], [.19, 0, 0, 0, 1, 1, 0],
        [.56, 0, -14, -4, .91, .986, -1], [.87, 0, -14, -4, .91, .986, -1],
        [1.23, 3.5, 6, 2.9, 1.15, 1.028, 2.7], [1.39, 3.2, 4, .4, 1.12, 1.016, 2.2],
        [1.95, 3.2, 4, .4, 1.12, 1.012, 1.8], [2.46, 0, 0, 0, 1, 1, 0]];
      return t => {
        const [dx, dy, angle, scale, height, lean] = sample(offer, t);
        const matrix = groundBody(body, height, lean);
        place(held, pivot, dx, dy, angle, scale);
        leftArm(transformPoint(107, 150, ...pivot, dx, dy, angle, scale, scale), matrix);
        rightArm(transformPoint(175, 150, ...pivot, dx, dy, angle, scale, scale), matrix);
        const [shine, rise] = sample([[0, 1, 0], [.30, 0, 5], [1.08, 0, 0], [1.31, 1, 2.4],
          [1.54, .87, 5], [1.96, 0, 9], [2.30, 0, 0], [2.68, 1, 0]], t);
        opacity(spark, shine);
        place(spark, [202, 101], rise * .35, -rise, rise * 3, .6 + .4 * shine);
        const [gazeX, gazeY, opening] = sample([[0, 0, 0, 1], [.22, 0, 0, 1], [.56, -1, 7, .92],
          [.88, -1, 7, .92], [1.27, 0, -2.2, 1.13], [1.80, 0, -2, 1.08], [2.40, 0, 0, 1]], t);
        look(t, matrix, gazeX, gazeY, opening);
      };
    }
    function tray(art) {
      const body = part(art, 'body');
      const held = part(art, 'held-tray');
      const cup = part(art, 'cup');
      const cherry = part(art, 'cherry');
      const ticks = part(art, 'cup-ticks');
      const leftArm = heldArm(art, 'left-arm');
      const rightArm = heldArm(art, 'right-arm');
      const look = expressiveEye(art, [2.23]);
      const pivot = [139.5, 155];
      const trayTip = [[0, 0, 0, 0, 0, 1], [.23, 0, 0, 0, 0, 1], [.42, -2.6, -3.5, -3.5, -1.5, 1],
        [.67, 3.1, 6.5, 15, 2.9, .969], [.84, 5.4, 6.5, 12, 5.2, .979],
        [1.09, 5.5, -2.8, -7, 3.2, 1.018], [1.32, 3, .2, 2.2, .8, .992],
        [1.51, 1, -.4, 0, 0, 1], [1.82, 0, 0, 0, 0, 1]];
      const cupSlide = [[0, 0], [.52, 0], [.67, 3.3], [.94, 9.3], [1.05, 9.9],
        [1.20, 7.9], [1.52, 3.2], [1.62, 2.7], [1.85, 2.7], [2.23, 0]];
      const wobble = [[0, 0], [.56, 0], [.76, 2.1], [.95, 3], [1.12, -3.2],
        [1.32, 2.6], [1.50, -1.4], [1.66, .86], [1.88, 0]];
      return t => {
        const [dx, dy, angle, lean, height] = sample(trayTip, t);
        const [slide] = sample(cupSlide, t);
        const [shiver] = sample(wobble, t);
        const matrix = groundBody(body, height, lean);
        place(held, pivot, dx, dy, angle);
        leftArm(transformPoint(106, 155, ...pivot, dx, dy, angle), matrix);
        rightArm(transformPoint(173, 155, ...pivot, dx, dy, angle), matrix);
        transform(cup, translate(slide, 0));
        place(cherry, [126, 123], shiver, -Math.abs(shiver) * .22, shiver * 4);
        const [accent, drift] = sample([[0, 0, 0], [.58, 0, 0], [.76, .86, 3], [.98, 0, 7],
          [1.06, .9, 0], [1.26, 0, 4]], t);
        transform(ticks, translate(slide - drift * .5, -drift));
        opacity(ticks, accent);
        const [gaze, opening] = sample([[0, 0, 1], [.35, 1.5, 1], [.67, 7, 1.24],
          [1.06, 8, 1.27], [1.34, 6, 1.08], [1.66, 2, .97], [2.16, 0, 1]], t);
        look(t, matrix, gaze, gaze * .64, opening);
      };
    }
    function pinwheel(art) {
      const body = part(art, 'body');
      const held = part(art, 'held-pinwheel');
      const rotor = part(art, 'rotor');
      const marks = part(art, 'spin-marks');
      const mouth = part(art, 'mouth');
      const breath = part(art, 'breath');
      const arm = heldArm(art, 'right-arm');
      const leftArm = heldArm(art, 'left-arm');
      const leftHand = part(art, 'left-hand');
      const look = expressiveEye(art, [.26, 3.29]);
      const grip = [215, 129];
      const axle = [217, 84];
      const approach = [[0, 1, 0, 0, 0, 0], [.22, 1, 0, 0, 0, 0],
        [.51, 1.025, -2.2, 0, -1, 1.6], [.75, .986, 10.9, -2.4, -2, -10.5],
        [1.03, .971, 14.4, -4, -3, -13], [1.28, .995, 9, -3, -2, -10.5],
        [1.63, 1.005, 4.6, -2.5, -1, -5], [2.13, 1, 1.3, 0, 0, 0], [2.85, 1, 0, 0, 0, 0]];
      const burst = [[0, 0], [.73, 0], [.87, 1], [1.00, .8], [1.10, 0]];
      const spinStart = .81;
      const acceleration = .26;
      const coast = 1.88;
      const peak = 1080 / (acceleration / 2 + coast / 3);
      return t => {
        const [height, lean, dx, dy, tilt] = sample(approach, t);
        const [puff] = sample(burst, t);
        const matrix = groundBody(body, height, lean);
        place(held, grip, dx, dy, tilt);
        arm([grip[0] + dx, grip[1] + dy], matrix);
        const leftDx = -lean * .16;
        const leftDy = -lean * .14;
        transform(leftHand, translate(leftDx, leftDy));
        leftArm([64 + leftDx, 136 + leftDy], matrix);
        const ramp = clamp(t - spinStart, 0, acceleration);
        const slowing = clamp((t - spinStart - acceleration) / coast, 0, 1);
        const turns = peak * (ramp * ramp / (2 * acceleration) + coast * (1 - (1 - slowing) ** 3) / 3);
        place(rotor, axle, 0, 0, turns % 360);
        const [hubX, hubY] = transformPoint(...axle, ...grip, dx, dy, tilt);
        const [mouthX, mouthY] = point(matrix, [167.5, 124.5]);
        place(mouth, [0, 0], mouthX, mouthY, -21, .62 + puff * .28, .38 + puff * .50);
        opacity(mouth, puff * .95);
        const progress = clamp((t - .76) / .33, 0, 1);
        for (const [index, line] of [...breath.children].entries()) {
          const x = mouthX + 7 + 3 * index + progress * 4;
          const y = mouthY - 4 + 4 * index - progress * 4;
          const targetX = mix(x, hubX - 3 + index * 2, .52 + progress * .43);
          const targetY = mix(y, hubY + 15 + index * 3, .52 + progress * .43);
          line.setAttribute('d', `M${format(x)} ${format(y)} Q${format((x + targetX) / 2 + 2)} ${format(y - 1)}
            ${format(targetX)} ${format(targetY)}`);
        }
        opacity(breath, puff * .83);
        const [accent] = sample([[0, 1], [.40, 0], [.93, 0], [1.05, .8], [1.58, .5],
          [2.43, 0], [3.10, 0], [3.44, 1]], t);
        place(marks, axle, hubX - axle[0], hubY - axle[1], tilt * .4, .8 + .2 * accent);
        opacity(marks, accent);
        const [watch] = sample([[0, 0], [.30, 0], [.73, 1], [2.99, .96], [3.45, 0]], t);
        look(t, matrix, watch * 8.2, -watch * 5.2, 1 + watch * .095 - puff * .34);
      };
    }
    return { icecream, ukulele, letter, tray, pinwheel };
  }

  function createBrightyellowActions() {
    const part = (art, name) => art.querySelector(`[data-part="${name}"]`);
    const baseline = 176;
    const eyeCentre = [140, 104];
    const translate = (x, y) => x || y ? `translate(${format(x)} ${format(y)})` : '';
    const transformMatrix = (node, values) =>
      transform(node, `matrix(${values.map(format).join(' ')})`);

    function groundMatrix(width, height, lean) {
      const shear = lean / (63.5 - baseline);
      return [width, 0, shear, height, 140 * (1 - width) - baseline * shear, baseline * (1 - height)];
    }

    function point([a, b, c, d, e, f], [x, y]) {
      return [a * x + c * y + e, b * x + d * y + f];
    }

    function eyeRig(art, blinks) {
      const { x, y, width, height } = localEyeBox(art);
      const wrapper = part(art, 'eye');
      const pupil = part(art, 'pupil');
      const cx = pupil.hasAttribute('cx') ? Number(pupil.getAttribute('cx'))
        : Number(pupil.getAttribute('x')) + Number(pupil.getAttribute('width')) / 2;
      const cy = pupil.hasAttribute('cy') ? Number(pupil.getAttribute('cy'))
        : Number(pupil.getAttribute('y')) + Number(pupil.getAttribute('height')) / 2;
      const eye = {
        blinks,
        clip: part(art, 'eyelid'),
        closed: part(art, 'eye-closed'),
        left: x - .8, right: x + width + .8, mid: x + width / 2,
        yTop: y - 1, yBottom: y + height + 1, yLid: y + height * .51, yBend: y + height * .85,
        lastBlink: 0,
      };
      return (t, offset, gazeX, gazeY, size = 1) => {
        transform(wrapper, translate(...offset));
        const move = translate(gazeX / 8.9, gazeY / 8.9);
        const resize = size === 1 ? '' : `translate(${cx} ${cy}) scale(${size}) translate(${-cx} ${-cy})`;
        transform(pupil, [move, resize].filter(Boolean).join(' '));
        drawEye(eye, t);
      };
    }

    function eyeOffset(matrix) {
      return point(matrix, eyeCentre).map((coordinate, i) => coordinate - eyeCentre[i]);
    }

    function quadratic(start, control, end) {
      return [start, start.map((value, i) => mix(value, control[i], 2 / 3)),
        end.map((value, i) => mix(value, control[i], 2 / 3)), end];
    }

    function place(node, [x, y], dx, dy, angle = 0, sx = 1, sy = sx) {
      const moving = dx || dy || angle || sx !== 1 || sy !== 1;
      transform(node, moving
        ? `translate(${format(x + dx)} ${format(y + dy)}) rotate(${format(angle)}) scale(${format(sx)} ${format(sy)}) translate(${-x} ${-y})`
        : '');
    }

    function opacity(node, value) {
      node.setAttribute('opacity', format(clamp(value, 0, 1)));
    }

    function expressiveEye(art, blinks) {
      const look = eyeRig(art, blinks);
      const eye = part(art, 'eye');
      const { x, y, width, height } = localEyeBox(art);
      const centre = [x + width / 2, y + height / 2];
      return (t, matrix, gazeX, gazeY, opening = 1) => {
        const offset = eyeOffset(matrix);
        look(t, offset, gazeX, gazeY);
        place(eye, centre, ...offset, 0, 1, opening);
      };
    }

    function heldArm(art, name) {
      const outline = part(art, name);
      const coordinates = outline.getAttribute('data-arm-spine').match(/-?\d+(?:\.\d+)?/g).map(Number);
      const rest = [0, 2, 4, 6].map(index => coordinates.slice(index, index + 2));
      const bend = articulatedArm(outline, rest);
      return (grip, matrix) => {
        const shoulder = point(matrix, rest[0]);
        const wrist = rest[3];
        const shoulderShift = shoulder.map((value, i) => value - rest[0][i]);
        const wristShift = grip.map((value, i) => value - wrist[i]);
        if (Math.hypot(...shoulderShift, ...wristShift) < .015) {
          bend(null);
          return;
        }
        const control = (index, influence) => rest[index].map((value, i) =>
          value + mix(shoulderShift[i], wristShift[i], influence));
        bend([shoulder, control(1, .28), control(2, .74), grip]);
      };
    }

    function groundBody(node, height, lean) {
      const matrix = groundMatrix(1, height, lean);
      if (height === 1 && lean === 0) transform(node, '');
      else transformMatrix(node, matrix);
      return matrix;
    }

    function repair(art) {
      const body = part(art, 'body');
      const helmet = part(art, 'helmet');
      const wrench = part(art, 'wrench');
      const hand = part(art, 'hand');
      const marks = part(art, 'marks');
      const arm = heldArm(art, 'arm');
      const look = expressiveEye(art, [2.37]);
      const grip = [219.1, 126];
      const base = part(art, 'wrench-art').transform.baseVal.consolidate().matrix;
      const mass = new DOMPoint(223, 119).matrixTransform(base);
      const centre = [mass.x, mass.y];
      const release = .60;
      const catchAt = 1.84;
      const wrist = [[0, ...grip, 0], [.20, ...grip, 0], [.38, 221, 140, 18],
        [.49, 220, 127, -8], [release, 224, 102, -22], [.77, 234, 108, -22],
        [1.13, 238, 121, -22], [1.49, 237, 120, -22], [1.71, 232, 107, -22],
        [catchAt, 228, 116, -22], [1.98, 228, 137, 6], [2.13, 225, 131, -3],
        [2.35, 223, 128, 0], [2.72, ...grip, 0]];
      const bodyKeys = [[0, 1, 0], [.24, 1, 0], [.40, .953, -2], [release, 1.052, 3.8],
        [.81, 1.018, 1], [1.44, 1.01, 1.8], [catchAt, 1.026, 4], [1.99, .957, 2.6],
        [2.15, 1.017, .4], [2.34, 1, 0]];
      const heldCentre = ([x, y, angle]) => transformPoint(...centre, ...grip, x - grip[0], y - grip[1], angle);
      const takeoff = heldCentre(sample(wrist, release));
      const landing = heldCentre(sample(wrist, catchAt));
      return t => {
        const [x, y, wristAngle] = sample(wrist, t);
        const [height, lean] = sample(bodyKeys, t);
        const matrix = groundBody(body, height, lean);
        const [hatTilt] = sample([[0, 0], [.42, 0], [.63, -2.7], [.79, 2], [.98, 0],
          [1.92, 0], [2.06, 3.2], [2.19, -1.6], [2.35, 0]], t);
        const [hatX, hatY] = point(matrix, [140, 75]);
        place(helmet, [140, 75], hatX - 140, hatY - 75, hatTilt);
        transform(hand, translate(x - grip[0], y - grip[1]));
        arm([x, y], matrix);
        const flight = clamp((t - release) / (catchAt - release), 0, 1);
        let [toolX, toolY] = heldCentre([x, y, wristAngle]);
        let angle = wristAngle;
        if (t >= release && t <= catchAt) {
          toolX = mix(takeoff[0], landing[0], flight);
          toolY = mix(takeoff[1], landing[1], flight) - 55 * 4 * (1 - flight) * flight;
          angle = -22 + 720 * flight;
        }
        place(wrench, centre, toolX - centre[0], toolY - centre[1], angle);
        const [accent, rise] = sample([[0, 1, 0], [.28, 0, 3], [.52, 0, 0], [.64, 1, 7],
          [.81, 0, 14], [1.77, 0, 0], [1.9, .88, 3], [2.09, 0, 8], [2.64, 0, 0], [2.89, 1, 0]], t);
        place(marks, [258, 93], t < 1 ? -6 * flight : 0, -rise, 0, .78 + .22 * accent);
        opacity(marks, accent);
        const [watch] = sample([[0, 0], [.28, 0], [.57, 1], [2.16, 1], [2.62, 0]], t);
        look(t, matrix, watch * clamp((toolX - 207) * .31, 0, 9),
          watch * clamp((toolY - 105) * .23, -15, 7), 1 + .23 * watch - (1 - height) * 1.4);
      };
    }
    function watering(art) {
      const body = part(art, 'body');
      const can = part(art, 'held-can');
      const arm = heldArm(art, 'arm');
      const plant = part(art, 'plant');
      const still = part(art, 'rest-drops');
      const last = part(art, 'last-drop');
      const droplets = [...part(art, 'spray').children].filter(node => node !== last);
      const splash = part(art, 'splash');
      const look = expressiveEye(art, [2.71]);
      const grip = [211.5, 137];
      const tip = [[0, 0, 0, 0], [.20, 0, 0, 0], [.41, -2, -10, 13], [.69, -9, -23, 28],
        [1.18, -9, -23, 28], [1.41, -8, -23, 24], [1.61, -9, -24, 30],
        [2.15, -9, -24, 30], [2.32, -6, -10, 12], [2.58, 0, 0, 0]];
      const nozzle = (dx, dy, angle) => transformPoint(271, 140.5, ...grip, dx, dy, angle);
      const fallAt = 1.87;
      const detach = nozzle(...sample(tip, fallAt));
      return t => {
        const [dx, dy, angle] = sample(tip, t);
        const [lean] = sample([[0, 0], [.22, 0], [.68, 6], [1.48, 3], [1.83, 4], [2.42, 4], [2.73, 0]], t);
        const matrix = groundBody(body, 1, lean);
        place(can, grip, dx, dy, angle);
        arm([grip[0] + dx, grip[1] + dy], matrix);
        const [stillAlpha] = sample([[0, 1], [.15, 1], [.31, 0], [2.50, 0], [2.82, 1]], t);
        opacity(still, stillAlpha);
        for (const [i, drop] of droplets.entries()) {
          const emitted = .66 + i * .033;
          const age = t - emitted;
          const [x0, y0] = nozzle(...sample(tip, emitted));
          const vx = 8.5 + (i % 5 - 2) * 2.15;
          const vy = 18 + i % 3 * 7;
          const x = x0 + vx * age;
          const y = y0 + vy * age + 205 * age ** 2;
          const visible = age >= 0 && y < 181;
          if (visible) {
            const slant = -Math.atan2(vx, vy + 410 * age) * 180 / Math.PI;
            place(drop, [0, 0], x, y, slant, 1, .93 + age * 1.6);
          }
          opacity(drop, visible ? .88 - .23 * clamp((y - 169) / 12, 0, 1) : 0);
        }
        const swell = ease(clamp((t - 1.53) / .23, 0, 1));
        const drifting = clamp((t - fallAt) / .285, 0, 1);
        const lip = nozzle(dx, dy, angle);
        const origin = t < fallAt ? lip : detach;
        const dropX = origin[0] + 4.5 * drifting;
        const dropY = origin[1] + 2.4 + 34 * drifting ** 2;
        place(last, [0, 0], dropX, dropY, 0, .45 + swell * .47, .42 + swell * .60 + drifting * .16);
        opacity(last, t < fallAt ? swell : 1 - ease(clamp((dropY - 179) / 2, 0, 1)));
        const [nod] = sample([[0, 0], [.77, 0], [.94, 12], [1.13, 9], [1.25, 13], [1.44, 5],
          [1.54, -4], [1.68, 1.6], [1.81, 0], [2.13, 0], [2.24, 6], [2.37, -2.2], [2.51, 0]], t);
        place(plant, [248, 181], 0, 0, nod);
        const impact = t < 1.95 ? t - 1.24 : t - 2.14;
        const splashAge = clamp(impact, 0, .22);
        opacity(splash, impact > 0 && impact < .22 ? (1 - splashAge / .22) * .84 : 0);
        for (const [index, piece] of [...splash.children].entries()) {
          place(piece, [0, 0], 255 + (index - 1) * (2 + 29 * splashAge),
            181 - (38 + index * 11) * splashAge + 120 * splashAge ** 2);
        }
        const [gazeX, gazeY, openness] = sample([[0, 0, 0, 1], [.35, 4, 2, .96], [.69, 8, 5, 1.05],
          [1.41, 8, 8, 1.07], [1.72, 7, 5, .93], [2.11, 9, 9, 1.18],
          [2.37, 6, 7, 1.04], [2.76, 0, 0, 1]], t);
        look(t, matrix, gazeX, gazeY, openness);
      };
    }
    function drum(art) {
      const body = part(art, 'body');
      const look = expressiveEye(art, [1.69, 2.37]);
      const ripples = part(art, 'ripples');
      const restMarks = part(art, 'rest-marks');
      const left = [[0, 0, 0, 0], [.21, 0, 0, 0], [.42, -2, -11.5, -24], [.56, 0, 1.1, 0],
        [.66, -1, -10, -21], [.83, -2.5, -7, -12], [1.07, -2.0, -12, -22],
        [1.28, -2.1, -12, -22], [1.49, 0, 2.5, 0], [1.61, -2, -12, -20],
        [1.76, 0, .6, -1], [1.99, 0, 0, 0]];
      const right = [[0, 0, 0, 0], [.47, 0, 0, 0], [.67, 3, -12, 25], [.83, 0, 1.1, 0],
        [.93, 1, -10, 17], [1.07, 2.1, -12, 22], [1.28, 2.5, -12, 22],
        [1.49, 0, 2.5, 0], [1.61, 2.2, -12, 20], [1.76, 0, .6, 1], [1.99, 0, 0, 0]];
      const hands = [
        ['left', [100, 132], [129, 146], left, .56],
        ['right', [180, 132], [154, 146], right, .83],
      ].map(([side, grip, tip, keys, first]) => ({
        grip, tip, keys, first, hand: part(art, `${side}-hand`), stick: part(art, `${side}-stick`),
        bend: heldArm(art, `${side}-arm`), accent: part(art, `${side}-hit`),
      }));
      return t => {
        const [height, lean] = sample([[0, 1, 0], [.4, 1.01, -2], [.58, .986, -2],
          [.72, 1.012, 2.6], [.85, .987, 2.6], [1.07, 1, 0], [1.35, 1.017, 0],
          [1.51, .958, 0], [1.64, 1.018, 0], [1.87, 1, 0]], t);
        const matrix = groundBody(body, height, lean);
        for (const { grip, tip, keys, first, hand, stick, bend, accent } of hands) {
          const [dx, dy, angle] = sample(keys, t);
          place(stick, grip, dx, dy, angle);
          transform(hand, translate(dx, dy));
          bend([grip[0] + dx, grip[1] + dy], matrix);
          const beat = t < 1.49 ? first : 1.49;
          const age = t - beat;
          const power = age < 0 ? 0 : 1 - ease(clamp(age / .165, 0, 1));
          place(accent, [0, 0], tip[0], tip[1] - 3 - clamp(age, 0, .16) * 46, 0, .85 + .20 * power);
          opacity(accent, power);
        }
        const beat = t >= 1.49 ? 1.49 : t >= .83 ? .83 : .56;
        const age = t - beat;
        opacity(ripples, age < 0 ? 0 : .83 * (1 - ease(clamp(age / .23, 0, 1))));
        place(ripples, [0, 0], beat === .56 ? 129 : beat === .83 ? 154 : 141, 148, 0,
          1 + 4 * clamp(age, 0, .23), .8);
        opacity(restMarks, sample([[0, 1], [.17, 1], [.33, 0], [2.08, 0], [2.57, 1]], t)[0]);
        const [gazeX, gazeY] = sample([[0, 0, 0], [.43, -7, 5], [.62, -7, 7], [.79, 7, 7],
          [.94, 7, 6], [1.12, 0, 4], [1.49, 0, 9], [1.89, 0, 2], [2.24, 0, 0]], t);
        look(t, matrix, gazeX, gazeY, 1 + (1 - height) * 1.55);
      };
    }
    function bubbles(art) {
      const body = part(art, 'body');
      const wand = part(art, 'wand');
      const bottle = part(art, 'bottle');
      const bubble = part(art, 'bubble');
      const cyan = part(art, 'cyan-bubble');
      const pink = part(art, 'pink-bubble');
      const mouth = part(art, 'mouth');
      const scatter = part(art, 'pop');
      const leftArm = heldArm(art, 'left-arm');
      const rightArm = heldArm(art, 'right-arm');
      const burstAt = 1.03;
      const blowAt = 1.62;
      const detachAt = 2.20;
      const settledAt = 3.27;
      const look = expressiveEye(art, [burstAt + .024]);
      const grip = [216, 129];
      const circle = bubble.querySelector('circle');
      const home = [Number(circle.getAttribute('cx')), Number(circle.getAttribute('cy'))];
      const radius = Number(circle.getAttribute('r'));
      const popAt = [home[0] + 6, home[1] - 13];
      const rising = [[0, ...home, 1], [.18, ...home, 1],
        [.62, home[0] + 2.1, home[1] - 6, 1.022], [.96, popAt[0] - .6, popAt[1] + 1, 1.049],
        [burstAt, ...popAt, 1.025]];
      const wrist = [[0, 0, 0, 0], [.99, 0, 0, 0], [1.15, 2, 2.2, 3],
        [1.42, -1, 0, -1], [blowAt, -5, -3, -4], [detachAt, -5, -3, -4],
        [2.48, -2, 1.4, -1], [2.98, 0, 0, 0]];
      const growth = [[0, 0], [blowAt, 0], [1.75, .39], [1.96, .86], [2.12, 1.04], [detachAt, 1]];
      const bob = [[0, 0, 0], [.20, 0, 0], [.67, .9, -2], [1.14, -.6, -2.8],
        [1.65, -1.55, -1.35], [2.21, .45, -2.1], [2.80, 0, -.45], [3.20, 0, 0]];
      const bubbleAtWand = (dx, dy, tilt, size) => {
        const [x, y] = transformPoint(210, 104, ...grip, dx, dy, tilt);
        return [x + radius * .84 * size, y + radius * .45 * size];
      };
      const departure = bubbleAtWand(...sample(wrist, detachAt), 1);
      const route = [departure, [home[0] - 3, departure[1] + 8],
        [home[0] + 14, home[1] + 20], home];
      return t => {
        const [dx, dy, tilt] = sample(wrist, t);
        const [height, lean] = sample([[0, 1, 0], [.98, 1, 0], [1.13, .956, -3.1],
          [1.29, 1.014, -1.2], [1.44, 1, 0], [1.67, 1.007, 3.7],
          [1.96, .99, 3.2], [2.24, 1.012, 1.5], [2.81, 1, 0]], t);
        const [recoil] = sample([[0, 0], [burstAt, 0], [1.15, 1], [1.42, 0]], t);
        const matrix = groundBody(body, height, lean);
        place(wand, grip, dx, dy, tilt);
        place(bottle, [99, 151], 1.1 * recoil, 1.3 * recoil, -3 * recoil);
        leftArm([99 + 1.1 * recoil, 151 + 1.3 * recoil], matrix);
        rightArm([grip[0] + dx, grip[1] + dy], matrix);
        const [puff] = sample([[0, 0], [1.56, 0], [1.70, .91], [2.02, .74], [2.17, 0]], t);
        const [mouthX, mouthY] = point(matrix, [168, 123]);
        place(mouth, [0, 0], mouthX, mouthY, -16, .75, .47 + .48 * puff);
        opacity(mouth, puff);

        const [bx, by] = sample(bob, t);
        const [px, py] = sample(bob, t - .07);
        transform(cyan, translate(bx, by));
        transform(pink, translate(-px * .73, py * 1.19));
        let [bubbleX, bubbleY, size] = sample(rising, t);
        if (t >= burstAt && t < detachAt) {
          [size] = sample(growth, t);
          [bubbleX, bubbleY] = bubbleAtWand(dx, dy, tilt, size);
        }
        if (t >= detachAt) {
          const travel = clamp((t - detachAt) / (settledAt - detachAt), 0, 1);
          [bubbleX, bubbleY] = cubic(route, 1 - (1 - travel) ** 2);
          size = 1 + Math.sin(travel * 2 * Math.PI) * (1 - travel) * .028;
        }
        place(bubble, home, bubbleX - home[0], bubbleY - home[1], 0, Math.max(.001, size));
        opacity(bubble, clamp(size * 4, 0, 1));

        const burst = clamp((t - burstAt) / .23, 0, 1);
        const spread = 1 - (1 - burst) ** 2;
        opacity(scatter, t < burstAt ? 0 : 1 - burst);
        for (const [i, line] of [...scatter.children].entries()) {
          const angle = i * (Math.PI / 4) + .22;
          const ring = radius * .87 + 6 * spread;
          const x = popAt[0] + Math.cos(angle) * ring;
          const y = popAt[1] + Math.sin(angle) * ring + 4 * burst ** 2;
          line.setAttribute('d', `M${format(x)} ${format(y)} l${format(Math.cos(angle) * 3.7)} ${format(Math.sin(angle) * 3.7)}`);
        }
        const [gazeX, gazeY, opening] = sample([[0, 0, 0, 1], [.18, 0, 0, 1], [.89, 2, -5, 1.044],
          [1.15, 1.5, -2.6, 1.08], [1.47, -1.7, 1, 1.01], [1.81, -1.2, 1.8, .94],
          [2.26, 1.1, 1.6, 1], [2.76, 2.4, -3.5, 1.028], [3.20, 0, 0, 1]], t);
        look(t, matrix, gazeX, gazeY, opening);
      };
    }
    function bell(art) {
      const body = part(art, 'body');
      const held = part(art, 'held-bell');
      const clapper = part(art, 'clapper');
      const arm = heldArm(art, 'arm');
      const resting = part(art, 'rest-rings');
      const waves = [...part(art, 'sound-waves').children];
      const look = expressiveEye(art, [1.88]);
      const grip = [218, 121];
      const hold = [[0, 0, 0, 0], [.18, 0, 0, 0], [.41, -3, -5, -19], [.57, 5.6, -4.8, 25],
        [.70, 6, -4, 19], [.79, 6, -4, 13], [.94, 6, -4, 13],
        [1.27, 6, -4, 13], [1.74, 3, -2, 4], [2.21, 0, 0, 0]];
      const swing = [[0, 0], [.40, 0], [.55, -24], [.675, 39], [.94, -33], [1.16, 15],
        [1.32, -9], [1.49, 4], [1.65, 0]];
      const strikes = [.675, .94];
      return t => {
        const [dx, dy, angle] = sample(hold, t);
        const [height, lean] = sample([[0, 1, 0], [.39, .983, -3.3], [.67, 1.027, 4.2],
          [.92, 1.012, 2.6], [1.40, 1, 1.4], [2.08, 1, 0]], t);
        const matrix = groundBody(body, height, lean);
        place(held, grip, dx, dy, angle);
        arm([grip[0] + dx, grip[1] + dy], matrix);
        place(clapper, [213, 139], 0, 0, sample(swing, t)[0]);
        opacity(resting, sample([[0, 1], [.18, 1], [.37, 0], [2.10, 0], [2.39, 1]], t)[0]);
        for (const [index, wave] of waves.entries()) {
          const ring = Math.floor(index / 2);
          const age = t - strikes[ring] - index % 2 * .046;
          const spread = ease(clamp(age / .45, 0, 1));
          const x = 247 + index % 2 * 3 + spread * 13;
          const y = 145 + (ring ? 4 : -3) + spread * 2;
          const extent = (ring ? 4 : 6) + 2.4 * spread;
          wave.setAttribute('d', `M${format(x)} ${format(y - extent)} Q${format(x + 4 + spread * 2)} ${format(y)} ${format(x)} ${format(y + extent)}`);
          opacity(wave, age < 0 ? 0 : (ring ? .60 : .98) * (1 - spread));
        }
        const [attention] = sample([[0, 0], [.34, .32], [.68, 1], [1.12, .69], [1.57, 0]], t);
        look(t, matrix, 4.8 * attention, 3.4 * attention, 1 + .11 * attention);
      };
    }
    function blocks(art) {
      const body = part(art, 'body');
      const building = part(art, 'building');
      const blue = part(art, 'blue-base');
      const top = part(art, 'upper-block');
      const roof = part(art, 'roof');
      const leftHand = part(art, 'left-hand');
      const rightHand = part(art, 'right-hand');
      const leftArm = heldArm(art, 'left-arm');
      const rightArm = heldArm(art, 'right-arm');
      const mark = part(art, 'slip-mark');
      const look = expressiveEye(art, [2.16]);
      const pivot = [169, 137];
      const roofKeys = [[0, 0, 0, 0], [.21, 0, 0, 0], [.38, -13, -11, 6], [.62, -37, -10.5, -1],
        [.83, -33, -13, 9], [1.10, -37, -13.5, 3], [1.37, -40, -12.5, -2],
        [1.57, -41, -11, 0], [2.42, -41, -11, 0], [2.62, -33, -14, 7],
        [2.81, -16, -17, 15], [3.16, 0, 0, 0]];
      const slide = [[0, 0, 0], [.60, 0, 0], [.78, -9.2, -9], [.88, -10, -8],
        [1.17, -.8, 3.6], [1.32, -1.1, -2.1], [1.48, 0, .75], [1.62, 0, 0]];
      const release = [[0, 0], [1.61, 0], [1.80, .77], [2.00, 1], [2.15, 1], [2.37, 0]];
      const table = [[0, 0], [.21, 0], [.38, 6], [.62, 15], [2.58, 15], [2.81, 9], [3.16, 0]];
      return t => {
        const [dx, dy, angle] = sample(roofKeys, t);
        const [drift, tilt] = sample(slide, t);
        const [loosen] = sample(release, t);
        const [lower] = sample(table, t);
        const [height, lean] = sample([[0, 1, 0], [.34, 1.012, -2], [.61, 1.018, -3],
          [.81, .967, -4], [1.10, .984, -7], [1.40, 1.011, -3], [1.66, 1, 0]], t);
        const matrix = groundBody(body, height, lean);
        transform(building, translate(0, lower));
        transform(blue, translate(drift, 0));
        place(top, [141, 145], drift * .20, 0, tilt);
        place(roof, pivot, dx, dy, angle);
        const roofGrip = transformPoint(178, 131, ...pivot, dx, dy, angle);
        const handX = mix(roofGrip[0], 170, loosen);
        const handY = mix(roofGrip[1] + lower, 131, loosen) - 5 * Math.sin(Math.PI * loosen);
        transform(rightHand, translate(handX - 178, handY - 131));
        transform(leftHand, translate(drift, lower));
        rightArm([handX, handY], matrix);
        leftArm([102 + drift, 151 + lower], matrix);
        const [accent, push] = sample([[0, 0, 0], [.66, 0, 0], [.80, .94, 3], [1.03, 0, 7]], t);
        place(mark, [87, 162], drift * .60 - push, lower - push * .31, -push * 3);
        opacity(mark, accent);
        const [gazeX, gazeY, opening] = sample([[0, 0, 0, 1], [.43, 3, 2, 1.06], [.62, 1, 5, .94],
          [.80, -8, 9, 1.22], [1.14, -7, 7, 1.13], [1.51, 1, 4, 1.02], [1.78, 1, 4, 1.08],
          [2.37, 2, 4, 1.02], [2.85, 3, 1, 1.06], [3.27, 0, 0, 1]], t);
        look(t, matrix, gazeX, gazeY, opening);
      };
    }
    return { repair, watering, drum, bubbles, bell, blocks };
  }

  function createPalecyanActions() {
    const part = (art, name) => art.querySelector(`[data-part="${name}"]`);
    const baseline = 176;
    const eyeCentre = [140, 104];
    const translate = (x, y) => x || y ? `translate(${format(x)} ${format(y)})` : '';
    const transformMatrix = (node, values) =>
      transform(node, `matrix(${values.map(format).join(' ')})`);

    function groundMatrix(width, height, lean) {
      const shear = lean / (63.5 - baseline);
      return [width, 0, shear, height, 140 * (1 - width) - baseline * shear, baseline * (1 - height)];
    }

    function point([a, b, c, d, e, f], [x, y]) {
      return [a * x + c * y + e, b * x + d * y + f];
    }

    function eyeRig(art, blinks) {
      const { x, y, width, height } = localEyeBox(art);
      const wrapper = part(art, 'eye');
      const pupil = part(art, 'pupil');
      const cx = pupil.hasAttribute('cx') ? Number(pupil.getAttribute('cx'))
        : Number(pupil.getAttribute('x')) + Number(pupil.getAttribute('width')) / 2;
      const cy = pupil.hasAttribute('cy') ? Number(pupil.getAttribute('cy'))
        : Number(pupil.getAttribute('y')) + Number(pupil.getAttribute('height')) / 2;
      const eye = {
        blinks,
        clip: part(art, 'eyelid'),
        closed: part(art, 'eye-closed'),
        left: x - .8, right: x + width + .8, mid: x + width / 2,
        yTop: y - 1, yBottom: y + height + 1, yLid: y + height * .51, yBend: y + height * .85,
        lastBlink: 0,
      };
      return (t, offset, gazeX, gazeY, size = 1) => {
        transform(wrapper, translate(...offset));
        const move = translate(gazeX / 8.9, gazeY / 8.9);
        const resize = size === 1 ? '' : `translate(${cx} ${cy}) scale(${size}) translate(${-cx} ${-cy})`;
        transform(pupil, [move, resize].filter(Boolean).join(' '));
        drawEye(eye, t);
      };
    }

    function eyeOffset(matrix) {
      return point(matrix, eyeCentre).map((coordinate, i) => coordinate - eyeCentre[i]);
    }

    function quadratic(start, control, end) {
      return [start, start.map((value, i) => mix(value, control[i], 2 / 3)),
        end.map((value, i) => mix(value, control[i], 2 / 3)), end];
    }

    function place(node, [x, y], dx, dy, angle = 0, sx = 1, sy = sx) {
      const moving = dx || dy || angle || sx !== 1 || sy !== 1;
      transform(node, moving
        ? `translate(${format(x + dx)} ${format(y + dy)}) rotate(${format(angle)}) scale(${format(sx)} ${format(sy)}) translate(${-x} ${-y})`
        : '');
    }

    function opacity(node, value) {
      node.setAttribute('opacity', format(clamp(value, 0, 1)));
    }

    function expressiveEye(art, blinks) {
      const look = eyeRig(art, blinks);
      const eye = part(art, 'eye');
      const { x, y, width, height } = localEyeBox(art);
      const centre = [x + width / 2, y + height / 2];
      return (t, matrix, gazeX, gazeY, opening = 1) => {
        const offset = eyeOffset(matrix);
        look(t, offset, gazeX, gazeY);
        place(eye, centre, ...offset, 0, 1, opening);
      };
    }

    function heldArm(art, name) {
      const outline = part(art, name);
      const coordinates = outline.getAttribute('data-arm-spine').match(/-?\d+(?:\.\d+)?/g).map(Number);
      const rest = [0, 2, 4, 6].map(index => coordinates.slice(index, index + 2));
      const bend = articulatedArm(outline, rest);
      return (grip, matrix) => {
        const shoulder = point(matrix, rest[0]);
        const wrist = rest[3];
        const shoulderShift = shoulder.map((value, i) => value - rest[0][i]);
        const wristShift = grip.map((value, i) => value - wrist[i]);
        if (Math.hypot(...shoulderShift, ...wristShift) < .015) {
          bend(null);
          return;
        }
        const control = (index, influence) => rest[index].map((value, i) =>
          value + mix(shoulderShift[i], wristShift[i], influence));
        bend([shoulder, control(1, .28), control(2, .74), grip]);
      };
    }

    function groundBody(node, height, lean) {
      const matrix = groundMatrix(1, height, lean);
      if (height === 1 && lean === 0) transform(node, '');
      else transformMatrix(node, matrix);
      return matrix;
    }

    function skate(art) {
      const rider = part(art, 'rider');
      const body = part(art, 'body');
      const helmet = part(art, 'helmet');
      const ground = part(art, 'ground');
      const landing = part(art, 'landing');
      const speed = part(art, 'speed');
      const look = expressiveEye(art, [1.89]);
      const arms = [
        ['left', [63, 132], -1],
        ['right', [217, 131], 1],
      ].map(([side, grip, sign]) => ({
        grip, sign, hand: part(art, `${side}-hand`), bend: heldArm(art, `${side}-arm`),
      }));
      const takeoff = .60;
      const touchDown = 1.21;
      const boardPose = [[0, 0, 0], [.16, 0, 0], [.42, -12, 0], [takeoff, -9, -10.5],
        [.79, -5, -10], [.97, 2, -3], [1.10, 7, -3.2], [touchDown, 11, -5],
        [1.34, 14, 0], [1.61, 16, 0], [2.38, 0, 0]];
      const bodyPose = [[0, 1, 0, 0, 0], [.22, 1, 0, 0, 0], [.47, .898, -4, 6, 5],
        [takeoff, 1.028, 1.8, 2.2, -7.5], [.79, 1.055, 5.8, 2.1, -11],
        [1.05, 1.012, 4.5, 1.1, -3], [touchDown, 1, 3, 2, -2],
        [1.32, .914, 6, 7, 5], [1.48, 1.035, -5.4, 4, -5.5],
        [1.67, .986, 2.1, 1.8, 1.9], [1.98, 1, 0, 0, 0]];
      return t => {
        const [dx, pitch] = sample(boardPose, t);
        const progress = clamp((t - takeoff) / (touchDown - takeoff), 0, 1);
        const lift = -27 * 4 * progress * (1 - progress);
        place(rider, [88, 189], dx, lift, pitch);
        const [height, lean, reach, armLift] = sample(bodyPose, t);
        const matrix = groundBody(body, height, lean);
        const [hx, hy] = point(matrix, [139, 80]);
        place(helmet, [139, 80], hx - 139, hy - 80, lean * .29);
        for (const { grip, sign, hand, bend } of arms) {
          const shiftedX = reach * sign + lean * .25;
          const shiftedY = armLift * (sign > 0 ? .82 : 1) - lean * sign * .61;
          transform(hand, translate(shiftedX, shiftedY));
          bend([grip[0] + shiftedX, grip[1] + shiftedY], matrix);
        }
        const [creaseX, creaseStrength] = sample([[0, 36, 0], [.24, 29, 0], [.43, 11, .86],
          [.73, -8, .88], [1.04, -53, .83], [1.25, -109, .68], [1.51, -137, 0]], t);
        transform(ground, translate(creaseX, 0));
        opacity(ground, creaseStrength);
        const [fx, fy, faint] = sample([[0, 0, 0, 1], [.19, 0, 0, 1], [.47, -3, 4, .75],
          [.68, -7, 1, .85], [1, -12, -6, 0], [1.23, 0, 2, 0], [1.52, -8, 1, .76],
          [1.90, -3, 0, .39], [2.22, 0, 0, .86], [2.45, 0, 0, 1]], t);
        place(speed, [56, 157], dx + fx, lift * .36 + fy, 0, .72 + faint * .28);
        opacity(speed, faint);
        const dust = clamp((t - touchDown) / .24, 0, 1);
        place(landing, [0, 0], 88 + dx - dust * 8, 195, -2, .71 + .45 * dust);
        opacity(landing, t >= touchDown ? .85 * (1 - dust) : 0);
        const [gazeX, gazeY, opening] = sample([[0, 0, 0, 1], [.27, 2, 3, 1], [.50, 5, 6, .86],
          [.64, 5, -4, 1.14], [.90, 4, -2, 1.10], [1.25, 3, 6, 1.16],
          [1.55, -1, 2, .98], [2.12, 0, 0, 1]], t);
        look(t, matrix, gazeX, gazeY, opening);
      };
    }
    function report(art) {
      const body = part(art, 'body');
      const microphone = part(art, 'held-microphone');
      const notepad = part(art, 'held-notepad');
      const marks = part(art, 'rest-marks');
      const response = part(art, 'response');
      const leftArm = heldArm(art, 'left-arm');
      const rightArm = heldArm(art, 'right-arm');
      const look = expressiveEye(art, [2.12]);
      const micGrip = [220, 130];
      const micBase = part(art, 'microphone').transform.baseVal.consolidate().matrix;
      const micHead = new DOMPoint(223, 100).matrixTransform(micBase);
      const mic = [[0, 0, 0, 0], [.21, 0, 0, 0], [.47, 5, -1, 3], [.63, 5, -1, 3],
        [.71, 2.4, -5, -6], [.79, 7.2, .9, 6], [.87, 3.1, -2, -3],
        [.98, 4, -1, 1], [1.30, 1.5, 1, 1], [1.65, 13, -4, 13],
        [1.83, 11.6, -3.5, 11], [2.14, 11.6, -3.5, 11], [2.56, 0, 0, 0]];
      const notes = [[0, 0, 0, 0], [.70, 0, 0, 0], [.99, 6, -6, -4],
        [1.21, 9, -9.6, -6], [1.41, 9, -9.6, -6], [1.72, 2, -3, -3], [2.01, 0, 0, 0]];
      return t => {
        const [dx, dy, tilt] = sample(mic, t);
        const [nx, ny, noteTilt] = sample(notes, t);
        const [height, lean] = sample([[0, 1, 0], [.48, 1.009, 1.8], [.65, 1, 1.5],
          [.76, 1.064, -4.3], [.93, 1.022, -1.9], [1.20, .969, -3.7],
          [1.44, .982, -2.1], [1.72, 1.02, 4.6], [2.14, 1.011, 2.5], [2.53, 1, 0]], t);
        const matrix = groundBody(body, height, lean);
        place(microphone, micGrip, dx, dy, tilt);
        place(notepad, [94, 149], nx, ny, noteTilt);
        rightArm([micGrip[0] + dx, micGrip[1] + dy], matrix);
        leftArm([94 + nx, 149 + ny], matrix);
        const [speech, drift] = sample([[0, 0, 0], [.52, 0, 0], [.66, 1, 1], [.85, 0, 8],
          [1.67, 0, 0], [1.81, .85, 1.5], [2.04, 0, 8]], t);
        const [mouthX, mouthY] = transformPoint(micHead.x, micHead.y, ...micGrip, dx, dy, tilt);
        place(response, [0, 0], mouthX + 10 + drift, mouthY - 6 - .48 * drift, 8 + tilt * .47, .7 + speech * .29);
        opacity(response, speech);
        opacity(marks, sample([[0, 1], [.25, 1], [.49, 0], [2.41, 0], [2.67, 1]], t)[0]);
        const [gazeX, gazeY, opening] = sample([[0, 0, 0, 1], [.48, 2, 0, 1],
          [.74, 3, -1.7, 1.24], [.98, -4, 3, 1.12], [1.22, -14, 6.3, .91], [1.40, -14, 7, .93],
          [1.69, 4, 0, 1.13], [2.2, 3, 1, 1], [2.59, 0, 0, 1]], t);
        look(t, matrix, gazeX, gazeY, opening);
      };
    }
    function soup(art) {
      const body = part(art, 'body');
      const bowl = part(art, 'held-bowl');
      const steam = part(art, 'steam');
      const mouth = part(art, 'mouth');
      const ripples = part(art, 'soup-ripples');
      const leftArm = heldArm(art, 'left-arm');
      const rightArm = heldArm(art, 'right-arm');
      const look = expressiveEye(art, [.86, 2.08]);
      const centre = [140, 142];
      const sip = [[0, 0, 0, 0], [.21, 0, 0, 0], [.42, 0, -8, -2.6],
        [.65, .5, -14.0, -.7], [.74, .5, -14.0, -.7], [.91, -.7, -8, 4.5],
        [1.05, .35, -6.2, -3.3], [1.18, 0, -6.8, 1.1], [1.34, 0, -5.8, 0],
        [1.47, 0, -5.8, 0], [2.05, 0, 0, 0]];
      const circles = [...ripples.children];
      return t => {
        const [dx, dy, angle] = sample(sip, t);
        const [height, lean] = sample([[0, 1, 0], [.37, .992, .1], [.65, .982, .4],
          [.76, .982, .4], [.88, 1.040, -1.8], [.99, .94, 1.8], [1.12, 1.014, -.5],
          [1.31, .994, 0], [1.57, 1, 0]], t);
        const matrix = groundBody(body, height, lean);
        place(bowl, centre, dx, dy, angle);
        leftArm(transformPoint(104, 152, ...centre, dx, dy, angle), matrix);
        rightArm(transformPoint(176, 152, ...centre, dx, dy, angle), matrix);
        const [taste] = sample([[0, 0], [.51, 0], [.63, .8], [.73, .83], [.8, 0]], t);
        const [mouthX, mouthY] = point(matrix, [140, 118.8]);
        place(mouth, [140, 118.8], mouthX - 140, mouthY - 118.8, 0, .84 + .12 * taste, .65 + .35 * taste);
        opacity(mouth, taste);
        const [vapour, shift] = sample([[0, 1, 0], [.24, 1, 0], [.59, .19, -4], [.76, .13, -5],
          [1.05, .57, 2.5], [1.31, .77, -1], [1.83, 1, 0]], t);
        place(steam, [140, 130], shift, 0, -2.2 * shift, 1 - (1 - vapour) * .05, .62 + vapour * .38);
        opacity(steam, vapour);
        opacity(ripples, t >= .84 && t <= 1.66 ? 1 : 0);
        for (const [i, ring] of circles.entries()) {
          const u = clamp((t - .84 - i * .145) / .61, 0, 1);
          const spread = 1 - (1 - u) ** 2;
          ring.setAttribute('rx', format(1.4 + 26 * spread));
          ring.setAttribute('ry', format(.25 + 4.4 * spread));
          opacity(ring, ease(clamp(u * 11, 0, 1)) * (1 - u) * (i ? .66 : .91));
        }
        const [gazeY, opening] = sample([[0, 0, 1], [.30, 1, 1], [.57, 1.1, .90], [.75, 1.1, .9],
          [.84, 3, .55], [.98, 4, 1.18], [1.14, 6, .95], [1.43, 5, 1.05], [2.07, 0, 1]], t);
        look(t, matrix, 0, gazeY, opening);
      };
    }
    function magic(art) {
      const body = part(art, 'body');
      const heldCard = part(art, 'held-card');
      const heldWand = part(art, 'held-wand');
      const cardStar = part(art, 'card-star');
      const star = part(art, 'wand-spark');
      const marks = part(art, 'rest-marks');
      const tap = part(art, 'tap');
      const leftArm = heldArm(art, 'left-arm');
      const rightArm = heldArm(art, 'right-arm');
      const look = expressiveEye(art, [2.33]);
      const cardGrip = [102, 148];
      const wandGrip = [217, 130];
      const cardBase = part(art, 'card').transform.baseVal.consolidate().matrix;
      const wandBase = part(art, 'wand').transform.baseVal.consolidate().matrix;
      const cardCentre = new DOMPoint(117, 148).matrixTransform(cardBase);
      const wandTip = new DOMPoint(217, 90).matrixTransform(wandBase);
      const card = [[0, 0, 0, 0], [.19, 0, 0, 0], [.49, 16, -7, 6],
        [.84, 23, -11, 12], [1.08, 23, -11, 12], [1.25, 22, -10, 13.5],
        [1.48, 18, -8, 7], [1.79, 9, -4, 1], [2.19, 0, 0, 0]];
      const tapTilt = -78;
      const tapTime = .94;
      const depart = 1.08;
      const [cx, cy, ca] = sample(card, tapTime);
      const target = transformPoint(cardCentre.x, cardCentre.y, ...cardGrip, cx, cy, ca);
      const rotatedTip = transformPoint(wandTip.x, wandTip.y, ...wandGrip, 0, 0, tapTilt);
      const touchX = target[0] - rotatedTip[0];
      const touchY = target[1] - rotatedTip[1];
      const wand = [[0, 0, 0, 0], [.19, 0, 0, 0], [.41, 2, -8, 12],
        [.64, -15, 7, -32], [tapTime, touchX, touchY, tapTilt],
        [depart, touchX, touchY, tapTilt], [1.31, -22, 5, -40], [1.58, -7, -9, -14],
        [1.77, -3, -9, 4], [2.18, 1, -2, 3], [2.52, 0, 0, 0]];
      const meetAt = 1.68;
      const starHome = [242, 72];
      const meet = transformPoint(wandTip.x, wandTip.y, ...wandGrip, ...sample(wand, meetAt));
      const flight = [target, [128, 77], [189, 47], meet];
      return t => {
        const [cardX, cardY, cardTilt] = sample(card, t);
        const [wandX, wandY, wandTilt] = sample(wand, t);
        const [height, lean] = sample([[0, 1, 0], [.45, 1, -2], [.9, .976, -2.4],
          [1.06, .985, 0], [1.26, 1.036, 2], [1.70, 1.017, 3.1], [2.31, 1, 0]], t);
        const matrix = groundBody(body, height, lean);
        place(heldCard, cardGrip, cardX, cardY, cardTilt);
        place(heldWand, wandGrip, wandX, wandY, wandTilt);
        leftArm([cardGrip[0] + cardX, cardGrip[1] + cardY], matrix);
        rightArm([wandGrip[0] + wandX, wandGrip[1] + wandY], matrix);
        const [glow] = sample([[0, 0], [tapTime, 0], [.99, 1], [1.11, .75], [1.28, 0]], t);
        place(cardStar, [117, 148], 0, 0, glow * 5, 1 + glow * .11);
        const pulse = clamp((t - tapTime) / .27, 0, 1);
        opacity(tap, t >= tapTime ? (1 - pulse) * .82 : 0);
        place(tap, [0, 0], target[0], target[1] - pulse * 5, pulse * 10, .65 + pulse * .35);
        const [sparkStrength] = sample([[0, 1], [.22, 1], [.48, 0], [.96, 0],
          [1.10, .91], [1.27, 1], [2.54, 1]], t);
        let spark = starHome;
        if (t >= tapTime && t < meetAt) {
          const progress = ease(clamp((t - depart) / (meetAt - depart), 0, 1));
          spark = cubic(flight, progress);
        } else if (t >= meetAt) {
          const progress = ease(clamp((t - meetAt) / .77, 0, 1));
          const tip = transformPoint(wandTip.x, wandTip.y, ...wandGrip, wandX, wandY, wandTilt);
          spark = tip.map((point, i) => mix(point, starHome[i], progress));
        }
        const [sparkTilt, sparkSize] = sample([[0, 0, 1], [.49, 0, .45], [1.06, -15, .51],
          [1.29, 12, .92], [1.65, 104, .91], [1.86, 29, 1.04], [2.45, 0, 1]], t);
        place(star, starHome, spark[0] - starHome[0], spark[1] - starHome[1], sparkTilt, sparkSize);
        opacity(star, sparkStrength);
        opacity(marks, sample([[0, 1], [.22, 1], [.47, 0], [2.15, 0], [2.63, 1]], t)[0]);
        const [gazeX, gazeY, opening] = sample([[0, 0, 0, 1], [.44, -4, 3, 1],
          [.94, -12, 7, .91], [1.15, -8, 3, 1.17], [1.42, 1, -8, 1.18],
          [1.75, 7, -5, 1.08], [2.56, 0, 0, 1]], t);
        look(t, matrix, gazeX, gazeY, opening);
      };
    }
    function puzzle(art) {
      const body = part(art, 'body');
      const left = part(art, 'left-piece');
      const right = part(art, 'right-piece');
      const highlights = part(art, 'piece-highlights');
      const originalHighlights = highlights.getAttribute('d');
      const leftArm = heldArm(art, 'left-arm');
      const rightArm = heldArm(art, 'right-arm');
      const mark = part(art, 'puzzle-click');
      const look = expressiveEye(art, [2.19]);
      const leftGrip = [107, 147];
      const rightGrip = [172, 147];
      const keys = [[0, 0, 0, 0, 0, 0], [.20, 0, 0, 0, 0, 0],
        [.49, 2.3, 5.1, 2, -2, -.6], [.65, 3, 4.7, 1.4, -2.15, 0],
        [.82, 3, 4.7, 1.4, -2.15, 0], [1.01, 2.2, -3.2, -3.2, -3.1, 0],
        [1.20, 4.9, 0, 0, -5.2, 0], [1.33, 6.5, 0, 0, -6.5, 0],
        [1.44, 6.7, -.8, 0, -6.3, -.8], [1.58, 6.5, 0, 0, -6.5, 0],
        [1.98, 6.5, 0, 0, -6.5, 0], [2.21, 2.4, 0, 0, -2.4, 0],
        [2.54, 0, 0, 0, 0, 0]];
      return t => {
        const [lx, ly, tilt, rx, ry] = sample(keys, t);
        const [height, lean] = sample([[0, 1, 0], [.43, .989, 1], [.64, .971, -1.8],
          [.92, .985, -1.9], [1.34, 1.032, 0], [1.55, .99, .3], [1.84, 1, 0]], t);
        const matrix = groundBody(body, height, lean);
        place(left, leftGrip, lx, ly, tilt);
        place(right, rightGrip, rx, ry);
        const coordinates = (x, y) => transformPoint(x, y, ...leftGrip, lx, ly, tilt).map(format).join(' ');
        const highlightsPath = lx || ly || tilt || rx || ry
          ? `M${coordinates(113, 138)} L${coordinates(122, 138)} M${format(161 + rx)} ${format(135 + ry)} h6`
          : originalHighlights;
        highlights.setAttribute('d', highlightsPath);
        leftArm([leftGrip[0] + lx, leftGrip[1] + ly], matrix);
        rightArm([rightGrip[0] + rx, rightGrip[1] + ry], matrix);
        const u = clamp((t - 1.30) / .26, 0, 1);
        opacity(mark, t >= 1.30 ? 1 - ease(u) : 0);
        place(mark, [0, 0], 139.5, 126 - 5 * u, -u * 8, .59 + .42 * u);
        const [gazeX, gazeY, opening] = sample([[0, 0, 0, 1], [.42, 0, 3, 1], [.63, -1, 6, .92],
          [.88, -2.5, 6.8, .91], [1.06, 2, 4, 1], [1.34, 1, 6, 1.19],
          [1.66, 0, 4, 1.05], [2.47, 0, 0, 1]], t);
        look(t, matrix, gazeX, gazeY, opening);
      };
    }
    function shell(art) {
      const body = part(art, 'body');
      const held = part(art, 'held-shell');
      const wave = part(art, 'sea-wave');
      const marks = part(art, 'rest-waves');
      const leftHand = part(art, 'left-hand');
      const leftArm = heldArm(art, 'left-arm');
      const rightArm = heldArm(art, 'right-arm');
      const look = expressiveEye(art, [1.96]);
      const grip = [209, 116];
      const shellBase = part(art, 'shell').transform.baseVal.consolidate().matrix;
      const opening = new DOMPoint(230, 96).matrixTransform(shellBase);
      const listen = [[0, 0, 0, 0], [.20, 0, 0, 0], [.60, -12.1, -9.5, -16],
        [.83, -12.1, -9.5, -16], [1.03, 12, 1, 15], [1.16, 9.9, 1.9, 11],
        [1.35, 10.4, 1.8, 12], [1.49, 10.4, 1.8, 12], [1.90, -6, -6, -10],
        [2.16, -6, -6, -10], [2.61, 0, 0, 0]];
      const launch = .85;
      const origin = transformPoint(opening.x, opening.y, ...grip, ...sample(listen, launch));
      return t => {
        const [dx, dy, tilt] = sample(listen, t);
        const [height, lean] = sample([[0, 1, 0], [.37, .993, 1.5], [.65, .981, 4.8],
          [.85, .98, 3.2], [.99, 1.062, -8], [1.14, .958, -5.8], [1.30, 1.015, -2.8],
          [1.56, 1.007, -1.5], [1.91, .986, 3], [2.19, 1.013, 1.6], [2.60, 1, 0]], t);
        const matrix = groundBody(body, height, lean);
        place(held, grip, dx, dy, tilt);
        rightArm([grip[0] + dx, grip[1] + dy], matrix);
        const [flinch] = sample([[0, 0], [.85, 0], [1.02, 1], [1.27, .3], [1.53, 0]], t);
        transform(leftHand, translate(-4 * flinch, -8 * flinch));
        leftArm([65 - 4 * flinch, 137 - 8 * flinch], matrix);
        const rise = clamp((t - launch) / .49, 0, 1);
        const spread = 1 - (1 - rise) ** 2;
        const [small] = sample([[0, 0], [1.94, 0], [2.07, .65], [2.24, 0]], t);
        const tip = transformPoint(opening.x, opening.y, ...grip, dx, dy, tilt);
        if (t > 1.80) {
          place(wave, [0, 0], tip[0] + 3.8, tip[1] - 5, -16, .23 + small * .25);
          opacity(wave, small);
        } else {
          const waveSize = .24 + .84 * spread;
          place(wave, [0, 0], origin[0] + 2 + 21 * spread, origin[1] - 3 - 17 * spread, -17 + spread * 5, waveSize);
          opacity(wave, t > launch ? ease(clamp(rise * 11, 0, 1))
            * (1 - ease(clamp((rise - .52) / .48, 0, 1))) : 0);
        }
        opacity(marks, sample([[0, 1], [.24, 1], [.49, 0], [2.36, 0], [2.73, 1]], t)[0]);
        const [gazeX, gazeY, eyeOpening] = sample([[0, 0, 0, 1], [.42, 2.8, 0, .96], [.74, 4, 0, .72],
          [.87, 4, -1, .81], [1.01, 5, -2, 1.31], [1.23, 3.5, -1, 1.19],
          [1.56, 2, 1, 1.01], [1.95, 3.5, 0, .9], [2.16, 2.5, 2, 1.07], [2.68, 0, 0, 1]], t);
        look(t, matrix, gazeX, gazeY, eyeOpening);
      };
    }
    return { skate, report, soup, magic, puzzle, shell };
  }

  function createPaleblueActions() {
    const part = (art, name) => art.querySelector(`[data-part="${name}"]`);
    const baseline = 176;
    const eyeCentre = [140, 104];
    const translate = (x, y) => x || y ? `translate(${format(x)} ${format(y)})` : '';
    const transformMatrix = (node, values) =>
      transform(node, `matrix(${values.map(format).join(' ')})`);

    function groundMatrix(width, height, lean) {
      const shear = lean / (63.5 - baseline);
      return [width, 0, shear, height, 140 * (1 - width) - baseline * shear, baseline * (1 - height)];
    }

    function point([a, b, c, d, e, f], [x, y]) {
      return [a * x + c * y + e, b * x + d * y + f];
    }

    function eyeRig(art, blinks) {
      const { x, y, width, height } = localEyeBox(art);
      const wrapper = part(art, 'eye');
      const pupil = part(art, 'pupil');
      const cx = pupil.hasAttribute('cx') ? Number(pupil.getAttribute('cx'))
        : Number(pupil.getAttribute('x')) + Number(pupil.getAttribute('width')) / 2;
      const cy = pupil.hasAttribute('cy') ? Number(pupil.getAttribute('cy'))
        : Number(pupil.getAttribute('y')) + Number(pupil.getAttribute('height')) / 2;
      const eye = {
        blinks,
        clip: part(art, 'eyelid'),
        closed: part(art, 'eye-closed'),
        left: x - .8, right: x + width + .8, mid: x + width / 2,
        yTop: y - 1, yBottom: y + height + 1, yLid: y + height * .51, yBend: y + height * .85,
        lastBlink: 0,
      };
      return (t, offset, gazeX, gazeY, size = 1) => {
        transform(wrapper, translate(...offset));
        const move = translate(gazeX / 8.9, gazeY / 8.9);
        const resize = size === 1 ? '' : `translate(${cx} ${cy}) scale(${size}) translate(${-cx} ${-cy})`;
        transform(pupil, [move, resize].filter(Boolean).join(' '));
        drawEye(eye, t);
      };
    }

    function eyeOffset(matrix) {
      return point(matrix, eyeCentre).map((coordinate, i) => coordinate - eyeCentre[i]);
    }

    function quadratic(start, control, end) {
      return [start, start.map((value, i) => mix(value, control[i], 2 / 3)),
        end.map((value, i) => mix(value, control[i], 2 / 3)), end];
    }

    function place(node, [x, y], dx, dy, angle = 0, sx = 1, sy = sx) {
      const moving = dx || dy || angle || sx !== 1 || sy !== 1;
      transform(node, moving
        ? `translate(${format(x + dx)} ${format(y + dy)}) rotate(${format(angle)}) scale(${format(sx)} ${format(sy)}) translate(${-x} ${-y})`
        : '');
    }

    function opacity(node, value) {
      node.setAttribute('opacity', format(clamp(value, 0, 1)));
    }

    function expressiveEye(art, blinks) {
      const look = eyeRig(art, blinks);
      const eye = part(art, 'eye');
      const { x, y, width, height } = localEyeBox(art);
      const centre = [x + width / 2, y + height / 2];
      return (t, matrix, gazeX, gazeY, opening = 1) => {
        const offset = eyeOffset(matrix);
        look(t, offset, gazeX, gazeY);
        place(eye, centre, ...offset, 0, 1, opening);
      };
    }

    function heldArm(art, name) {
      const outline = part(art, name);
      const coordinates = outline.getAttribute('data-arm-spine').match(/-?\d+(?:\.\d+)?/g).map(Number);
      const rest = [0, 2, 4, 6].map(index => coordinates.slice(index, index + 2));
      const bend = articulatedArm(outline, rest);
      return (grip, matrix) => {
        const shoulder = point(matrix, rest[0]);
        const wrist = rest[3];
        const shoulderShift = shoulder.map((value, i) => value - rest[0][i]);
        const wristShift = grip.map((value, i) => value - wrist[i]);
        if (Math.hypot(...shoulderShift, ...wristShift) < .015) {
          bend(null);
          return;
        }
        const control = (index, influence) => rest[index].map((value, i) =>
          value + mix(shoulderShift[i], wristShift[i], influence));
        bend([shoulder, control(1, .28), control(2, .74), grip]);
      };
    }

    function groundBody(node, height, lean) {
      const matrix = groundMatrix(1, height, lean);
      if (height === 1 && lean === 0) transform(node, '');
      else transformMatrix(node, matrix);
      return matrix;
    }


    function poseMatrix([x, y], dx, dy, angle, sx = 1, sy = sx) {
      const radians = angle * Math.PI / 180;
      const [cos, sin] = [Math.cos(radians), Math.sin(radians)];
      const [a, b, c, d] = [cos * sx, sin * sx, -sin * sy, cos * sy];
      return [a, b, c, d, x + dx - a * x - c * y, y + dy - b * x - d * y];
    }

    function setPose(node, matrix) {
      if (matrix.every((value, index) => value === (index === 0 || index === 3 ? 1 : 0))) {
        transform(node, '');
      } else {
        transformMatrix(node, matrix);
      }
    }

    function roundEye(art, centre) {
      const wrapper = part(art, 'eye');
      const pupil = part(art, 'pupil');
      const cx = Number(pupil.getAttribute('cx'));
      const cy = Number(pupil.getAttribute('cy'));
      const r = Number(pupil.getAttribute('r'));
      return (matrix, gazeX, gazeY, opening = 1, size = 1) => {
        const [x, y] = point(matrix, centre);
        place(wrapper, centre, x - centre[0], y - centre[1], 0, 1, Math.max(.0001, opening));
        pupil.setAttribute('cx', format(cx + gazeX));
        pupil.setAttribute('cy', format(cy + gazeY));
        pupil.setAttribute('r', format(r * size));
      };
    }

    function rotateFace(art) {
      const eye = part(art, 'eye');
      const white = part(art, 'eye-white');
      const mask = part(art, 'eye-mask');
      const pupil = part(art, 'pupil');
      const restPath = white.getAttribute('d');
      const views = [
        [46, 128, 104, 148, 88, 170, 88, 185, 103, 173, 118, 152, 120],
        [80, 153, 104, 171, 90, 183, 91, 190, 105, 183, 117, 166, 118],
        [105, 182, 105, 185, 96, 188, 96, 191, 106, 188, 115, 184, 115],
      ];
      return (yaw, gazeX, gazeY, opening, bodyMatrix) => {
        const [dx, dy] = point(bodyMatrix, [140, 104]).map((value, i) => value - [140, 104][i]);
        const [x, y, x1, y1, x2, y2, right, peak, x3, y3, x4, y4] = sample(views, yaw);
        const visible = 1 - ease(clamp((yaw - 86) / 19, 0, 1));
        const mid = (y + peak) / 2;
        const squint = value => mid + (value - mid) * opening;
        const d = yaw === 46 && opening === 1 ? restPath :
          `M${format(x)} ${format(squint(y))}C${format(x1)} ${format(squint(y1))} ${format(x2)} ${format(squint(y2))} ${format(right)} ${format(squint(peak))}C${format(x3)} ${format(squint(y3))} ${format(x4)} ${format(squint(y4))} ${format(x)} ${format(squint(y))}Z`;
        white.setAttribute('d', d);
        mask.setAttribute('d', d);
        const pupilX = (x + right) / 2 + gazeX * (right - x) / 57;
        transform(eye, translate(dx, dy));
        opacity(eye, visible);
        pupil.setAttribute('cx', format(pupilX));
        pupil.setAttribute('cy', format(106 + gazeY));
      };
    }

    function turnSilhouette(art) {
      const silhouette = part(art, 'silhouette');
      const mask = part(art, 'paint-body-mask');
      const shade = part(art, 'turn-shade');
      const rest = silhouette.getAttribute('d');
      const profiles = [
        [-1, 84, 165, 85, 135, 90, 104, 100, 86, 110, 71, 123, 63.5, 138, 63.5,
          158, 63.5, 178, 74, 189, 95, 202, 120, 202, 146, 202, 165, 203, 176, 193, 176, 94, 83],
        [0, 82, 165, 83, 132, 90, 104, 101, 85, 111, 70, 126, 63.5, 140, 63.5,
          158, 63.5, 176, 72, 188, 93, 199, 113, 199, 142, 200, 165, 201, 176, 191, 176, 93, 81],
        [1, 81, 165, 82, 136, 89, 105, 101, 85, 111, 70, 126, 63.5, 145, 63.5,
          164, 63.5, 181, 73, 190, 93, 199, 113, 200, 142, 202, 165, 203, 176, 193, 176, 92, 80],
      ];
      return yaw => {
        const view = sample([[46, 1], [88, .61], [125, .2], [180, 0], [222, -.72]], yaw)[0];
        const p = sample(profiles, view).map(format);
        const path = view === 1 ? rest : `M${p.slice(0, 2).join(' ')} C${p.slice(2, 26).join(' ')} Q${p.slice(26, 30).join(' ')} H${p[30]} Q${p[31]} 176 ${p[0]} ${p[1]}Z`;
        silhouette.setAttribute('d', path);
        mask.setAttribute('d', path);
        opacity(shade, sample([[46, 0], [90, .09], [142, .20], [185, .28], [222, .30]], yaw)[0]);
      };
    }

    function paint(art) {
      const body = part(art, 'body');
      const brush = part(art, 'held-brush');
      const pen = part(art, 'paint-pen');
      const brushHand = part(art, 'near-hand');
      const palette = part(art, 'held-palette');
      const edge = part(art, 'palette-edge');
      const shine = part(art, 'wet-ink');
      const holdPalette = heldArm(art, 'far-arm');
      const nearOutline = part(art, 'near-arm');
      const nearRest = [[156, 139], [163, 148], [183, 144], [191, 134]];
      const bendNear = articulatedArm(nearOutline, nearRest);
      const frontLayer = nearOutline.nextElementSibling;
      const shape = turnSilhouette(art);
      const face = rotateFace(art);
      const arc = part(art, 'paint-arc');
      const finish = part(art, 'paint-close');
      const mainLength = arc.getTotalLength();
      const closingLength = finish.getTotalLength();
      const brushTip = [230, 126];
      const grip = [191, 134];
      const paletteGrip = [76, 137];
      const turn = [[0, 46, 1, 0], [.21, 46, 1.014, 2], [.54, 102, 1.002, 5],
        [.78, 151, .994, 2], [1.09, 216, .979, -4], [1.20, 222, .974, -6],
        [1.36, 222, .974, -6], [1.55, 200, 1.012, -3], [1.78, 151, 1.014, 1],
        [2.02, 103, 1.011, 5], [2.32, 46, 1, 7], [2.79, 46, 1.014, 8],
        [3.25, 46, .986, 5], [3.52, 48, 1.007, 1], [3.94, 46, 1, 0]];
      const gaze = [[0, 14.5, 0, 1], [.19, 14.5, 0, 1], [.46, 10, -1, .92],
        [1.93, 11, 0, 1], [2.10, 12, 2, .47], [2.29, 14, 2, 1.01],
        [2.63, 15, 3, 1.03], [2.95, 15, 5, 1], [3.32, 13, 6, .91],
        [3.53, 15, 1, 1.08], [3.94, 14.5, 0, 1]];
      const dipPalette = [-8, -11, -10, 1, .82];
      const palettePose = [[0, 0, 0, 0, 1, 1], [.45, -2, -1, -3, 1, .96],
        [.88, -6, -7, -7, 1, .84], [1.18, ...dipPalette], [1.36, ...dipPalette],
        [1.64, -5, -9, -7, 1, .88], [2.13, -1, -2, -2, 1, .96], [2.32, 0, 0, 0, 1, 1]];
      const [dipX, dipY] = point(poseMatrix(paletteGrip, ...dipPalette), [68, 145]);
      const handPath = [[0, ...brushTip, 0, 1, 1], [.18, ...brushTip, 0, 1, 1],
        [.36, 226, 119, -20, .96, .99], [.56, 219, 105, -65, .91, .95],
        [.73, 199, 106, -98, .77, .94], [.91, 126, 115, -129, .65, .90],
        [1.07, dipX + 3, dipY - 10, -135, .62, .96],
        [1.18, dipX, dipY, -138, .40, .98], [1.36, dipX, dipY, -138, .40, .98],
        [1.50, dipX + 8, dipY - 8, -130, .59, .98], [1.65, 114, 113, -136, .71, .93],
        [1.87, 201, 107, -96, .81, .94], [2.02, 222, 112, -56, .89, .96],
        [2.17, 222, 122, -13, .98, .98], [2.32, 228, 128, 0, 1, 1],
        [3.35, 228, 128, 0, 1, 1], [3.51, 218, 119, 13, .92, .97],
        [3.66, 222, 122, -7, .96, .98], [3.94, ...brushTip, 0, 1, 1]];
      const drawStart = 2.32;
      const drawEnd = 3.35;
      let inBack = false;

      return t => {
        const [yaw, height, lean] = sample(turn, t);
        const matrix = groundBody(body, height, lean);
        shape(yaw);
        const [eyeX, eyeY, openness] = sample(gaze, t);
        face(yaw, eyeX, eyeY, openness, matrix);

        const paletteValues = sample(palettePose, t);
        const board = poseMatrix(paletteGrip, ...paletteValues);
        setPose(palette, board);
        opacity(edge, (1 - paletteValues[4]) * 2.8);
        opacity(shine, sample([[0, 0], [1.18, 0], [1.25, .75], [1.38, .6], [1.57, 0]], t)[0]);
        holdPalette(point(board, paletteGrip), matrix);

        const [headX, headY, angle, length, width] = sample(handPath, t);
        const drawing = t >= drawStart && t <= drawEnd;
        const fraction = clamp((t - drawStart) / (drawEnd - drawStart), 0, 1);
        const trace = ease(fraction) * (mainLength + closingLength);
        const onArc = trace <= mainLength;
        const drawPoint = (onArc ? arc : finish).getPointAtLength(onArc ? trace : trace - mainLength);
        const twist = drawing ? 9 * Math.sin(fraction * Math.PI * 2) : angle;
        const x = drawing ? drawPoint.x : headX;
        const y = drawing ? drawPoint.y : headY;
        const brushPose = poseMatrix(brushTip, x - brushTip[0], y - brushTip[1], twist, length, width);
        setPose(pen, brushPose);
        const wrist = point(brushPose, grip);
        transform(brushHand, translate(wrist[0] - grip[0], wrist[1] - grip[1]));

        const behind = yaw >= 107;
        if (behind !== inBack) {
          if (behind) {
            art.insertBefore(palette, body);
            art.insertBefore(nearOutline, body);
            art.insertBefore(brush, body);
          } else {
            art.insertBefore(nearOutline, frontLayer);
            art.append(palette, brush);
          }
          inBack = behind;
        }

        // The brush-side shoulder rotates around the flank with the torso.
        const radians = (yaw - 28.5) * Math.PI / 180;
        const shoulderX = 156 + 53 * (Math.sin(radians) - Math.sin(17.5 * Math.PI / 180));
        const projection = point(matrix, [shoulderX, 139]);
        const elbowDepth = ease(clamp((yaw - 46) / 35, 0, 1));
        const distance = Math.hypot(...wrist.map((value, i) => value - projection[i]));
        const tuck = (1 - clamp(distance / 28, 0, 1)) * elbowDepth;
        const shoulder = [projection[0] - 7 * tuck, projection[1]];
        const shoulderMove = shoulder.map((value, i) => value - nearRest[0][i]);
        const wristMove = wrist.map((value, i) => value - grip[i]);
        const sag = Math.min(11, distance * .26) + 10 * tuck;
        const control = (index, along, drop) => nearRest[index].map((value, i) => {
          const original = value + mix(shoulderMove[i], wristMove[i], along);
          return mix(original, mix(shoulder[i], wrist[i], along) + (i === 1 ? sag * drop : 0), elbowDepth);
        });
        if (Math.hypot(...shoulderMove, ...wristMove) < .015) bendNear(null);
        else bendNear([shoulder, control(1, .30, 1), control(2, .74, .80), wrist]);

        if (t >= 2.03 && onArc) {
          arc.setAttribute('stroke-dasharray', `${format(trace)} ${format(mainLength + 1)}`);
          opacity(arc, trace > 0 ? 1 : 0);
        } else {
          arc.removeAttribute('stroke-dasharray');
          opacity(arc, t >= 2.03 ? 1 : sample([[0, 1], [.25, 1], [.65, 0], [2.03, 0]], t)[0]);
        }
        finish.setAttribute('stroke-dasharray', `${format(Math.max(0, trace - mainLength))} ${format(closingLength + 1)}`);
        opacity(finish, trace > mainLength ? sample([[0, 1], [3.45, 1], [3.86, 0]], t)[0] : 0);
      };
    }
    function bird(art) {
      const body = part(art, 'body');
      const feeding = part(art, 'near-hand');
      const perch = part(art, 'bird');
      const torso = part(art, 'bird-torso');
      const restFeet = part(art, 'rest-feet');
      const legs = part(art, 'bird-legs');
      const tail = part(art, 'tail');
      const wing = part(art, 'wing');
      const pouch = part(art, 'held-pouch');
      const seed = part(art, 'seed');
      const crumbs = part(art, 'crumbs');
      const marks = part(art, 'bird-marks');
      const near = heldArm(art, 'near-arm');
      const far = heldArm(art, 'far-arm');
      const look = roundEye(art, [124, 104]);
      const pose = [[0, 0, 0, 0, 1], [.22, 0, 0, 0, 1], [.52, -3, -6, -3, 1.013],
        [.88, -3, -5, -5, 1], [1.47, -3, -5, -4, .99], [1.79, -1, -3, 1, 1.01], [2.28, 0, 0, 0, 1]];
      const peck = [[0, 0, 0], [.52, -7, -3], [.74, 40, 10],
        [.88, -4, -4], [1.01, -6, -5], [1.19, 40, 12],
        [1.33, -8, -5], [1.51, -2, 2], [1.69, -8, 16],
        [1.85, 2, -4], [2.16, 0, 0]];
      const breast = [70, 131];
      const hit = point(poseMatrix(breast, -.7, 3.75, 40), [97, 119]);
      return t => {
        const [hx, hy, lean, height] = sample(pose, t);
        const matrix = groundBody(body, height, lean);
        place(feeding, [91, 148], hx, hy);
        near([91 + hx, 148 + hy], matrix);
        const [pitch, wag] = sample(peck, t);
        const shift = Math.max(0, pitch / 40);
        const nod = poseMatrix(breast, -.7 * shift, 3.75 * shift, pitch);
        transform(perch, translate(hx, hy));
        setPose(torso, nod);
        opacity(restFeet, pitch ? 0 : 1);
        opacity(legs, pitch ? 1 : 0);
        const [ankleA, ankleB] = [[77, 137], [82, 137]].map(local => point(nod, local));
        legs.setAttribute('d', `M${ankleA.map(format).join(' ')} Q77 142 81 144 M${ankleB.map(format).join(' ')} Q84 144 89 145`);
        place(tail, [56, 122], 0, 0, wag);
        place(wing, [66, 128], 0, 0, pitch * -.19);
        const [dx, dy, angle] = sample([[0, 0, 0, 0], [.7, 2, -1, -4], [1.28, 0, -.5, 2],
          [1.82, 0, 0, 0]], t);
        place(pouch, [211, 141], dx, dy, angle);
        far([211 + dx, 141 + dy], matrix);
        place(seed, [0, 0], hit[0] + hx + .4, hit[1] + hy + 1.6, -20,
          sample([[0, 1], [.74, 1], [.83, .62], [1.19, .62]], t)[0]);
        opacity(seed, sample([[0, 0], [.27, 0], [.49, 1], [1.17, 1], [1.22, 0]], t)[0]);
        const [debris, rise] = sample([[0, 0, 0], [.73, 0, 0], [.78, .88, 2.5], [.94, 0, 8],
          [1.19, 0, 0], [1.24, 1, 3], [1.45, 0, 9]], t);
        opacity(crumbs, debris);
        transform(crumbs, translate(hit[0] + hx, hit[1] + hy - rise));
        const [tick, float] = sample([[0, 1, 0], [.28, 0, 4], [1.60, 0, 4], [1.73, 1, -2],
          [1.98, .24, 1], [2.24, 1, 0]], t);
        opacity(marks, tick);
        transform(marks, translate(hx, hy + float));
        const [gx, gy, opening] = sample([[0, 0, 0, 1], [.48, -1.8, 4, 1.04], [1.25, -1.5, 6, 1],
          [1.66, -3, 2, 1.08], [1.89, 0, 0, .12], [2.03, 0, 0, 1]], t);
        look(matrix, gx, gy, opening);
      };
    }
    function ski(art) {
      const skier = part(art, 'skier');
      const body = part(art, 'body');
      const hat = part(art, 'hat');
      const pom = part(art, 'pom');
      const speed = part(art, 'speed');
      const back = part(art, 'back-ski');
      const front = part(art, 'front-ski');
      const poles = part(art, 'poles');
      const frontHand = part(art, 'near-hand');
      const backHand = part(art, 'far-hand');
      const near = heldArm(art, 'near-arm');
      const far = heldArm(art, 'far-arm');
      const look = roundEye(art, [165, 104]);
      const snow = [part(art, 'powder-back'), part(art, 'powder-front')];
      const streak = part(art, 'snow-streak');
      const glide = [[0, 0, 0, 0, 1, 0, 1], [.17, -3, 0, 0, 1, 2, 1],
        [.52, 6, 0, -.8, 1.007, 6, 1], [.75, 11, 1, 0, .946, 3, .97],
        [1.01, 13, 1, -1.8, .86, -14, .78], [1.18, 14, 0, -1, .88, -9, .75],
        [1.36, 15, -1, 0, .97, 1, .80], [1.57, 14, 0, 0, 1.018, 2, .87],
        [1.79, 13, 0, 0, 1, 0, .94], [2.43, 0, 0, 0, 1, 0, 1]];
      return t => {
        const [dx, dy, pitch, height, lean, turn] = sample(glide, t);
        place(skier, [140, 177], dx, dy, pitch);
        const matrix = groundBody(body, height, lean);
        setPose(hat, matrix);
        const [bob, sway] = sample([[0, 0, 0], [.83, 0, 0], [1.09, 1, 2], [1.32, -3, -3],
          [1.48, 1.1, 1.8], [1.57, -.7, -.9], [1.73, 0, 0]], t);
        transform(pom, translate(sway, bob));
        place(back, [145, 177], 0, -5 * (1 - turn), 2.4 * (1 - turn), turn);
        place(front, [145, 177], 0, 6 * (1 - turn), -7 * (1 - turn), turn);
        const [px, py, angle] = sample([[0, 0, 0, 0], [.53, 2, -3, -1], [.77, -4, -5, 1],
          [1.05, -9, -9, 5], [1.27, -4, -6, 2], [1.61, 1, -1, -1], [1.96, 0, 0, 0]], t);
        const polePose = poseMatrix([140, 144], px, py, angle);
        setPose(poles, polePose);
        setPose(frontHand, polePose);
        setPose(backHand, polePose);
        near(point(polePose, [202, 136]), matrix);
        far(point(polePose, [82, 125]), matrix);
        const [power, offset] = sample([[0, 1, 0], [.55, 1, -2], [.87, 0, -6], [2.05, 0, 4], [2.43, 1, 0]], t);
        opacity(speed, power);
        transform(speed, translate(offset, 0));
        const skid = sample([[0, 0], [.94, 0], [1.07, .81], [1.31, .9], [1.59, .32], [1.84, 0]], t)[0];
        place(streak, [0, 0], 126 + 12 * (1 - skid), 181 - skid * 2, -3, .67 + .34 * skid, 1);
        opacity(streak, skid);
        snow.forEach((cloud, layer) => {
          const age = t - .91 - layer * .07;
          opacity(cloud, age >= 0 && age < .9 ? 1 : 0);
          [...cloud.children].forEach((flake, i) => {
            const fall = clamp((age - (i % 3) * .024) / (.53 + i * .038), 0, 1);
            const x = (layer ? 120 : 146) + i * 8 + fall * (26 + i * 5 + Math.sin(i * 4) * 8);
            const lift = 14 + i * 4.5 + Math.cos(i * 3) * 7;
            const y = 182 + layer * 3 - Math.sin(Math.PI * fall) * lift + fall * 6;
            place(flake, [0, 0], x, y, -8 - i * 6, .8 + fall * .77, .71 + fall * .61);
            opacity(flake, Math.min(1, fall * 14) * (1 - fall * fall) * (layer ? .95 : .79));
          });
        });
        const [gx, gy, openness, size] = sample([[0, 0, 0, 1, 1], [.69, 4, 1, 1.06, 1.06],
          [.96, 2, 2, .24, 1], [1.09, -2, 4, .24, 1], [1.33, -1, 1, 1.09, 1.08],
          [1.76, 0, 0, 1, 1]], t);
        look(matrix, gx, gy, openness, size);
      };
    }
    function row(art) {
      const hull = part(art, 'boat');
      const waterline = part(art, 'waterline');
      const body = part(art, 'body');
      const paddle = part(art, 'held-paddle');
      const wake = part(art, 'wake');
      const splash = part(art, 'splash');
      const drops = part(art, 'drops');
      const near = heldArm(art, 'near-arm');
      const far = heldArm(art, 'far-arm');
      const look = roundEye(art, [157, 103]);
      const water = [[0, 0, 0, 0], [.39, -2, -1, 1.4], [.65, -3, 2, 1.9],
        [.91, 0, 3, 2.6], [1.25, 8, 1, -.6], [1.63, 13, -2, -1.8],
        [1.96, 14, 0, -.4], [2.36, 8, 0, 0], [2.9, 0, 0, 0]];
      const stroke = [[0, 0, 0, 0], [.31, 10, -11, 3], [.49, 14, -8, -5],
        [.66, 10, -5, -9], [.91, 1, -1, -7], [1.19, -13, -1, -7],
        [1.35, -9, -10, 1], [1.53, -2, -12, 5], [1.76, 7, -8, 5], [2.36, 0, 0, 0]];
      const blade = [47, 181];
      const boatPose = t => poseMatrix([148, 161], ...sample(water, t));
      const propPose = (t, boat) => {
        const shaft = new DOMMatrix(boat).multiply(new DOMMatrix(poseMatrix([150, 154], ...sample(stroke, t))));
        return [shaft.a, shaft.b, shaft.c, shaft.d, shaft.e, shaft.f];
      };
      const dropStarts = [...drops.children].map((drop, index) => {
        const time = 1.34 + index * .069;
        return {drop, time, start: point(propPose(time, boatPose(time)), [42 + index * 5, 184])};
      });
      return t => {
        const boat = boatPose(t);
        setPose(hull, boat);
        const inverse = new DOMMatrix(boat).inverse();
        setPose(waterline, [inverse.a, inverse.b, inverse.c, inverse.d, inverse.e, inverse.f]);
        const [height, lean] = sample([[0, 1, 0], [.55, .985, -5], [.82, .96, -7], [1.17, 1.01, 8],
          [1.5, 1.027, 5], [1.84, .993, -1], [2.30, 1, 0]], t);
        const torso = new DOMMatrix(boat).multiply(new DOMMatrix(groundMatrix(1, height, lean)));
        const matrix = [torso.a, torso.b, torso.c, torso.d, torso.e, torso.f];
        setPose(body, matrix);
        const prop = propPose(t, boat);
        setPose(paddle, prop);
        near(point(prop, [113, 165]), matrix);
        far(point(prop, [216, 141]), matrix);
        const [gx, gy, opening] = sample([[0, 0, 0, 1], [.39, -6, 4, 1], [.72, -12, 7, .82],
          [1.13, -11, 6, .94], [1.49, 2, 1, 1.05], [2.13, 0, 0, .22], [2.26, 0, 0, 1]], t);
        look(matrix, gx, gy, opening);

        const [bx, by] = point(prop, blade);
        const swell = sample([[0, 0], [.51, 0], [.66, 1], [1.19, .93], [1.48, .52], [1.91, 0]], t)[0];
        const follow = clamp((t - 1.2) / .28, 0, 1);
        const wakeX = mix(bx, 43, follow);
        place(wake, [0, 0], wakeX, 188, 0, 1 + follow * .16, .7 + swell * .3);
        opacity(wake, swell);
        opacity(splash, clamp((by - 185) / 4, 0, 1) * (1 - follow) * .86);
        opacity(drops, 1);
        dropStarts.forEach(({drop, time, start: [x,y]}, index) => {
          const age = t - time;
          const fall = clamp(age / (.24 + index * .05), 0, 1);
          place(drop, [0, 0], x - 7 * fall, mix(y, 192, fall * fall),
            -19 + index * 12, 1 - fall * .35);
          opacity(drop, age > 0 && fall < 1 ? Math.min(1, age * 18) * (1 - fall * .8) : 0);
        });
      };
    }
    function lantern(art) {
      const body = part(art, 'body');
      const lamp = part(art, 'held-lamp');
      const glass = part(art, 'glass');
      const stripes = part(art, 'glass-stripes');
      const glow = part(art, 'glow');
      const sparks = part(art, 'lamp-rays');
      const tap = part(art, 'tap');
      const farHand = part(art, 'far-hand');
      const farOutline = part(art, 'far-arm');
      const farReturn = farOutline.nextElementSibling;
      const near = heldArm(art, 'near-arm');
      const far = heldArm(art, 'far-arm');
      const look = roundEye(art, [157, 104]);
      const grip = [195, 119];
      const base = [192, 167];
      const swing = [[0, 0, 0, 0], [.37, 0, 0, 2], [.69, 4, -14, 9],
        [.90, 3, -17, -6], [1.15, 2, -14, -5], [1.28, 2, -14, -4],
        [1.38, 2, -15, -10], [1.51, 2, -14, -2], [1.63, 2, -14, -4],
        [1.73, 3, -15, -16], [1.9, 5, -11, 9], [2.10, 3, -5, 5],
        [2.32, 0, -1, -5], [2.57, 0, 0, 2], [2.8, 0, 0, 0]];
      const reach = [[0, 0, 0, 0], [.52, 0, 0, 0], [.79, .22, 0, 3],
        [1.00, .63, -4, 14], [1.18, .97, -5, 13], [1.28, 1, 0, 3.6],
        [1.44, .975, -7, 11], [1.60, 1, 0, 3.6], [1.71, .96, -5, 9],
        [1.96, .62, -5, 18], [2.21, .25, 0, 13], [2.57, 0, 0, 0]];
      return t => {
        const [height, lean] = sample([[0, 1, 0], [.49, 1.02, -3], [.85, .999, 8],
          [1.28, .98, 7], [1.56, .975, 7], [1.82, 1.03, 0], [2.14, 1, -2], [2.51, 1, 0]], t);
        const matrix = groundBody(body, height, lean);
        const [dx, dy, angle] = sample(swing, t);
        const hold = poseMatrix(grip, dx, dy, angle);
        setPose(lamp, hold);
        near(point(hold, grip), matrix);
        const [fraction, liftX, liftY] = sample(reach, t);
        const [tx, ty] = point(hold, base);
        const hx = mix(72, tx, fraction) + liftX;
        const hy = mix(136, ty, fraction) + liftY;
        const shoulder = [...matrix];
        shoulder[4] += 45 * fraction;
        shoulder[5] += 8 * fraction;
        const armLayer = fraction > .11 ? lamp : farReturn;
        if (farOutline.nextElementSibling !== armLayer) art.insertBefore(farOutline, armLayer);
        place(farHand, [72, 136], hx - 72, hy - 136);
        far([hx, hy], shoulder);
        const light = sample([[0, 1], [.23, 1], [.29, .04], [.32, .64], [.4, 0], [1.29, 0],
          [1.36, .25], [1.45, 0], [1.59, 0], [1.67, 1], [1.76, .86], [2.03, 1]], t)[0];
        const glassColor = [115, 103, 140].map((shade, i) => Math.round(mix(shade, [255, 221, 6][i], light)));
        glass.setAttribute('fill', light === 1 ? '#FFDD06' : `rgb(${glassColor.join(',')})`);
        stripes.setAttribute('stroke', light === 1 ? '#FC594C' : '#A36D7B');
        opacity(glow, light * sample([[0, 0], [1.61, 0], [1.76, .19], [2.03, .13], [2.67, 0]], t)[0]);
        opacity(sparks, light);
        place(sparks, grip, dx, dy, angle, .95 + light * .05);
        const hit = sample([[0, 0], [1.25, 0], [1.3, .85], [1.46, 0],
          [1.57, 0], [1.64, 1], [1.79, 0]], t)[0];
        opacity(tap, hit);
        transform(tap, translate(tx, ty));
        const [gx, gy, opening, size] = sample([[0, 0, 0, 1, 1], [.46, 4, 4, 1.07, 1.03],
          [.83, 8, 4, .84, .98], [1.22, 7, 6, .81, .98], [1.56, 8, 6, .85, 1],
          [1.70, 6, 1, 1.16, 1.12], [1.92, 3, 1, 1.03, 1], [2.4, 0, 0, 1, 1]], t);
        look(matrix, gx, gy, opening, size);
      };
    }
    return { paint, bird, ski, row, lantern };
  }

  function createBrightblueActions() {
    const part = (art, name) => art.querySelector(`[data-part="${name}"]`);
    const baseline = 176;
    const eyeCentre = [140, 104];
    const translate = (x, y) => x || y ? `translate(${format(x)} ${format(y)})` : '';
    const transformMatrix = (node, values) =>
      transform(node, `matrix(${values.map(format).join(' ')})`);

    function groundMatrix(width, height, lean) {
      const shear = lean / (63.5 - baseline);
      return [width, 0, shear, height, 140 * (1 - width) - baseline * shear, baseline * (1 - height)];
    }

    function point([a, b, c, d, e, f], [x, y]) {
      return [a * x + c * y + e, b * x + d * y + f];
    }

    function eyeRig(art, blinks) {
      const { x, y, width, height } = localEyeBox(art);
      const wrapper = part(art, 'eye');
      const pupil = part(art, 'pupil');
      const cx = pupil.hasAttribute('cx') ? Number(pupil.getAttribute('cx'))
        : Number(pupil.getAttribute('x')) + Number(pupil.getAttribute('width')) / 2;
      const cy = pupil.hasAttribute('cy') ? Number(pupil.getAttribute('cy'))
        : Number(pupil.getAttribute('y')) + Number(pupil.getAttribute('height')) / 2;
      const eye = {
        blinks,
        clip: part(art, 'eyelid'),
        closed: part(art, 'eye-closed'),
        left: x - .8, right: x + width + .8, mid: x + width / 2,
        yTop: y - 1, yBottom: y + height + 1, yLid: y + height * .51, yBend: y + height * .85,
        lastBlink: 0,
      };
      return (t, offset, gazeX, gazeY, size = 1) => {
        transform(wrapper, translate(...offset));
        const move = translate(gazeX / 8.9, gazeY / 8.9);
        const resize = size === 1 ? '' : `translate(${cx} ${cy}) scale(${size}) translate(${-cx} ${-cy})`;
        transform(pupil, [move, resize].filter(Boolean).join(' '));
        drawEye(eye, t);
      };
    }

    function eyeOffset(matrix) {
      return point(matrix, eyeCentre).map((coordinate, i) => coordinate - eyeCentre[i]);
    }

    function quadratic(start, control, end) {
      return [start, start.map((value, i) => mix(value, control[i], 2 / 3)),
        end.map((value, i) => mix(value, control[i], 2 / 3)), end];
    }

    function place(node, [x, y], dx, dy, angle = 0, sx = 1, sy = sx) {
      const moving = dx || dy || angle || sx !== 1 || sy !== 1;
      transform(node, moving
        ? `translate(${format(x + dx)} ${format(y + dy)}) rotate(${format(angle)}) scale(${format(sx)} ${format(sy)}) translate(${-x} ${-y})`
        : '');
    }

    function opacity(node, value) {
      node.setAttribute('opacity', format(clamp(value, 0, 1)));
    }

    function expressiveEye(art, blinks) {
      const look = eyeRig(art, blinks);
      const eye = part(art, 'eye');
      const { x, y, width, height } = localEyeBox(art);
      const centre = [x + width / 2, y + height / 2];
      return (t, matrix, gazeX, gazeY, opening = 1) => {
        const offset = eyeOffset(matrix);
        look(t, offset, gazeX, gazeY);
        place(eye, centre, ...offset, 0, 1, opening);
      };
    }

    function heldArm(art, name) {
      const outline = part(art, name);
      const coordinates = outline.getAttribute('data-arm-spine').match(/-?\d+(?:\.\d+)?/g).map(Number);
      const rest = [0, 2, 4, 6].map(index => coordinates.slice(index, index + 2));
      const bend = articulatedArm(outline, rest);
      return (grip, matrix) => {
        const shoulder = point(matrix, rest[0]);
        const wrist = rest[3];
        const shoulderShift = shoulder.map((value, i) => value - rest[0][i]);
        const wristShift = grip.map((value, i) => value - wrist[i]);
        if (Math.hypot(...shoulderShift, ...wristShift) < .015) {
          bend(null);
          return;
        }
        const control = (index, influence) => rest[index].map((value, i) =>
          value + mix(shoulderShift[i], wristShift[i], influence));
        bend([shoulder, control(1, .28), control(2, .74), grip]);
      };
    }

    function groundBody(node, height, lean) {
      const matrix = groundMatrix(1, height, lean);
      if (height === 1 && lean === 0) transform(node, '');
      else transformMatrix(node, matrix);
      return matrix;
    }


    function propPose(node, pivot, [dx, dy, angle]) {
      place(node, pivot, dx, dy, angle);
      return ([x, y]) => transformPoint(x, y, ...pivot, dx, dy, angle);
    }

    function handRig(art, side, rest) {
      const hand = part(art, side + '-hand');
      const arm = heldArm(art, side + '-arm');
      return (grip, body) => {
        transform(hand, translate(grip[0] - rest[0], grip[1] - rest[1]));
        arm(grip, body);
      };
    }

    function faceRig(art) {
      const eye = part(art, 'eye');
      const pupil = part(art, 'pupil');
      const [cx, cy, radius] = ['cx', 'cy', 'r'].map(key => Number(pupil.getAttribute(key)));
      return (matrix, gx = 0, gy = 0, opening = 1, scale = 1) => {
        place(eye, eyeCentre, ...eyeOffset(matrix), 0, 1, Math.max(.001, opening));
        pupil.setAttribute('cx', format(cx + gx));
        pupil.setAttribute('cy', format(cy + gy));
        pupil.setAttribute('r', format(radius * scale));
      };
    }

    function magnet(art) {
      const body = part(art, 'body');
      const magnet = part(art, 'magnet');
      const marks = part(art, 'magnet-snap');
      const look = faceRig(art);
      const near = handRig(art, 'near', [206, 118]);
      const far = handRig(art, 'far', [66, 143]);
      const grip = [206, 118];
      const clips = [
        {rest:[210,176], target:[207,145], launch:.67, land:.84, drop:1.86},
        {rest:[230,184], target:[246,145], launch:.89, land:1.08, drop:1.91},
        {rest:[251,174], target:[245,159], launch:1.15, land:1.32, drop:1.84},
      ].map((set, index) => ({...set, node:part(art, 'clip-' + index), index}));
      const wrist = [[0, 0, 0, 0], [.19, 0, 0, 0], [.39, -1, -4, -5], [.66, 0, 8, 1],
        [.84, 0, 9, 1], [1.08, 0, 9, 1.5], [1.32, 0, 9, 1],
        [1.50, 1, 1, -3], [1.72, 0, -5, -4], [1.87, 2, -13, 13],
        [2.06, 1, -7, -4], [2.22, 0, 1, 2], [2.58, 0, 0, 0]];

      return t => {
        const [height, lean] = sample([[0, 1, 0], [.51, .969, 6], [.82, .981, 7], [1.27, .983, 5],
          [1.41, 1.047, 3], [1.68, 1.006, 1], [1.98, .986, -4], [2.5, 1, 0]], t);
        const torso = groundBody(body, height, lean);
        const follow = propPose(magnet, grip, sample(wrist, t));
        near(follow(grip), torso);
        far([66, 143], torso);
        let snap = 0;
        let snapPoint = [0, 0];
        for (const {node, rest, target, launch, land, drop, index} of clips) {
          const pull = clamp((t - launch) / (land - launch), 0, 1);
          const fall = clamp((t - drop) / (.38 + .025 * index), 0, 1);
          const caughtAt = follow(target);
          const releasedAt = transformPoint(...target, ...grip, ...sample(wrist, drop));
          const [ax, ay] = t >= drop ? releasedAt : caughtAt;
          const attraction = 1 - (1 - pull) ** 2.4;
          const attached = t >= drop ? 1 - fall * fall : attraction;
          const x = mix(rest[0], ax, attached) + (t >= drop ? Math.sin(Math.PI * fall) * (index - 1) * 8 : 0);
          const y = mix(rest[1], ay, attached);
          const spring = t >= land && t < drop ? Math.sin((t - land) * 35) * Math.exp(-(t - land) * 10) : 0;
          place(node, rest, x - rest[0], y - rest[1], attached * [-9, -13, -10][index] + 10 * spring);
          if (t >= land - .022 && t <= land + .105) {
            snap = 1 - clamp((t - land) / .105, 0, 1);
            snapPoint = caughtAt;
          }
        }
        transform(marks, translate(...snapPoint));
        opacity(marks, snap);
        look(torso, ...sample([[0, 0, 0, 1, 1], [.57, 4, 6, .84, 1], [1.24, 4, 7, .9, 1],
          [1.41, 8, 6, 1.12, 1.13], [1.77, 7, 4, 1.03, 1.04], [2.38, 2, 4, .10, 1],
          [2.54, 0, 0, 1, 1]], t));
      };
    }
    function tape(art) {
      const body = part(art, 'body');
      const housing = part(art, 'tape-reel');
      const brake = part(art, 'tape-brake');
      const strip = part(art, 'tape-strip');
      const window = part(art, 'tape-window');
      const hook = part(art, 'tape-hook');
      const snap = part(art, 'tape-snap');
      const near = handRig(art, 'near', [161, 152]);
      const far = handRig(art, 'far', [94, 147]);
      const look = faceRig(art);
      const pull = [[0, 161, 0], [.22, 161, 0], [.53, 198, 0], [.78, 225, 0],
        [1.17, 225, 0], [1.26, 223, 2], [1.36, 185, 2], [1.48, 130, 2],
        [1.57, 121, 2], [1.82, 115, 1], [1.98, 118, 0], [2.45, 161, 0]];
      return t => {
        const [height, lean] = sample([[0, 1, 0], [.42, .981, 2], [.81, 1.013, 10],
          [1.27, .989, 5], [1.46, .95, -8], [1.67, 1.024, -5], [2.36, 1, 0]], t);
        const matrix = groundBody(body, height, lean);
        const [dx, dy] = sample([[0, 0, 0], [.41, -3, -1], [.86, -3, -1], [1.41, 1, 1],
          [1.60, .2, 1.5], [2.29, 0, 0]], t);
        const [tip, depressed] = sample(pull, t);
        window.setAttribute('width', format(tip - 107));
        transform(housing, translate(dx, dy));
        transform(strip, translate(dx, dy));
        transform(hook, translate(tip - 161 + dx, dy));
        transform(brake, translate(0, depressed));
        far([94 + dx, 147 + dy - depressed * 1.65], matrix);
        const lift = sample([[0, 0], [1.19, 0], [1.34, -13], [1.46, -9], [1.54, 0]], t)[0];
        near([tip + dx, 152 + dy + lift], matrix);
        const tick = sample([[0, 0], [1.47, 0], [1.54, .85], [1.7, 0]], t)[0];
        transform(snap, translate(tip + dx + 8, 152 + dy));
        opacity(snap, tick);
        look(matrix, ...sample([[0, 0, 0, 1, 1], [.75, 9, 5, .92, 1], [1.15, 9, 7, .84, 1],
          [1.45, -8, 6, 1.14, 1.12], [1.71, -7, 6, .90, 1], [2.15, -2, 3, .78, 1], [2.39, 0, 0, 1, 1]], t));
      };
    }
    function top(art) {
      const body = part(art, 'body');
      const toy = part(art, 'top-toy');
      const bands = part(art, 'top-bands');
      const shadow = part(art, 'top-shadow');
      const swish = part(art, 'top-swish');
      const look = faceRig(art);
      const near = handRig(art, 'near', [218, 136]);
      const far = handRig(art, 'far', [66, 135]);
      const base = [218, 176];
      const knob = [218, 136];
      const pose = [[0, 0, 0, 0], [.24, 0, -2, -6], [.56, -2, 11, 0], [.70, -2, 11, 3],
        [.87, 3, 11, -2], [1.16, 16, 11, -5], [1.38, 23, 11, -11],
        [1.47, 22, 11, 10], [1.60, 22, 11, -7], [1.76, 20, 11, 2],
        [1.92, 18, -2, 9], [2.13, 14, -8, -5], [2.61, 0, 0, 0]];

      return t => {
        const movement = sample(pose, t);
        const projection = propPose(toy, base, movement);
        const [x, y] = projection(knob);
        const [edgeX, edgeY] = projection([236, 149]);
        const [height, lean] = sample([[0, 1, 0], [.44, .94, 5], [.67, 1, 4], [1.03, 1.018, 10],
          [1.38, .945, 15], [1.59, .972, 14], [1.89, 1.032, 4], [2.55, 1, 0]], t);
        const matrix = groundBody(body, height, lean);
        const span = sample([[0, 0], [.70, 0], [.90, 1], [1.40, 1], [1.51, .94], [1.72, 0]], t)[0];
        const clearance = sample([[0, 0], [.70, 0], [.99, 14], [1.20, 8], [1.39, 0], [1.72, 0]], t)[0];
        near([mix(x, edgeX + 4.6 + clearance * .26, span),
          mix(y, edgeY - clearance + 1, span)], matrix);
        const reach = sample([[0, 0], [.72, 0], [1.21, 4], [1.44, -3], [1.7, -2], [2.3, 0]], t)[0];
        far([66 + reach, 135 - Math.abs(reach)], matrix);
        const rolling = sample([[0, 0], [.51, 0], [.71, 34], [.91, 126], [1.15, 233],
          [1.37, 292], [1.61, 330], [2.21, 330]], t)[0];
        transform(bands, translate(rolling % 30, 0));
        opacity(shadow, sample([[0, 0], [.34, 0], [.56, .62], [1.75, .62], [2.00, .2], [2.40, 0]], t)[0]);
        transform(shadow, translate(movement[0], 0));
        opacity(swish, sample([[0, 0], [.68, 0], [.91, .8], [1.39, .52], [1.60, 0]], t)[0]);
        transform(swish, translate(225 + movement[0], 181));
        look(matrix, ...sample([[0, 0, 0, 1, 1], [.57, 5, 5, .96, 1], [1.05, 8, 7, 1.13, 1.07],
          [1.39, 9, 5, 1.14, 1.13], [1.80, 7, 4, 1, 1], [2.24, 2, 1, .16, 1], [2.44, 0, 0, 1, 1]], t));
      };
    }
    function chick(art) {
      const body = part(art, 'body');
      const toy = part(art, 'chick-toy');
      const key = part(art, 'wind-key');
      const feet = [part(art, 'rear-foot'), part(art, 'front-foot')];
      const shade = part(art, 'chick-shadow');
      const tick = part(art, 'key-tick');
      const palm = handRig(art, 'near', [216, 165]);
      const wrist = handRig(art, 'far', [178, 150]);
      const look = faceRig(art);
      const rest = [216, 165];
      const move = [[0, 0, 0, 0], [.30, -1, -3, -2], [.72, 0, -3, 2], [1.00, 1, 12, 0],
        [1.13, 4, 10, 7], [1.33, 15, 10, 9], [1.56, 25, 11, 2],
        [1.68, 29, 6, -6], [1.87, 26, -5, -9], [2.05, 20, -6, 4], [2.67, 0, 0, 0]];
      const reach = [[0, 216, 165], [1.01, 212, 169], [1.21, 193, 148], [1.37, 196, 142],
        [1.53, 214, 150], [1.65, 239, 173], [1.73, 244, 170]];

      return t => {
        const [height, lean] = sample([[0, 1, 0], [.42, .988, 3], [.66, .994, 5], [1.02, .949, 8],
          [1.24, 1.02, 11], [1.59, .969, 17], [1.78, 1.03, 10],
          [1.93, .984, -2], [2.54, 1, 0]], t);
        const matrix = groundBody(body, height, lean);
        const motion = sample(move, t);
        const walking = clamp((t - 1.03) / .09, 0, 1) * clamp((1.67 - t) / .11, 0, 1);
        const stride = Math.sin((t - 1.03) * 49) * walking;
        motion[1] -= Math.abs(stride) * 2.4;
        const projected = propPose(toy, rest, motion);
        feet.forEach((foot, i) => place(foot, [207 + i * 11, 159],
          0, 0, (i ? -1 : 1) * stride * 29));
        const turn = sample([[0, 0], [.25, 0], [.38, -27], [.49, 18], [.56, 13], [.69, -30],
          [.78, 15], [.91, 0]], t)[0];
        const keyTurn = propPose(key, [195, 150], [0, 0, turn]);
        const [hx, hy] = projected(keyTurn([178, 150]));
        const release = sample([[0, 1], [.83, 1], [1.04, 0], [1.69, 0], [2.44, 0], [2.67, 1]], t)[0];
        wrist([mix(163, hx, release), mix(151, hy, release)], matrix);
        const [px, py] = projected(rest);
        const letGo = sample([[0, 0], [1.01, 0], [1.14, 1], [1.56, 1], [1.67, 0]], t)[0];
        const [openX, openY] = sample(reach, t);
        palm([mix(px, openX, letGo), mix(py, openY, letGo)], matrix);
        opacity(shade, sample([[0, 0], [.65, 0], [1.02, .62], [1.60, .66], [1.86, .15], [2.30, 0]], t)[0]);
        transform(shade, translate(motion[0], 0));
        opacity(tick, sample([[0, 0], [.36, 0], [.39, 1], [.51, 0], [.65, 0], [.69, .9], [.78, 0]], t)[0]);
        transform(tick, translate(hx - 4, hy - 3));
        look(matrix, ...sample([[0, 0, 0, 1, 1], [.41, 5, 6, .94, 1], [.75, 6, 6, .82, 1],
          [1.18, 10, 4, 1.09, 1.1], [1.55, 13, 5, 1.08, 1.12], [1.81, 8, 3, .92, 1],
          [2.22, 3, 1, .13, 1], [2.47, 0, 0, 1, 1]], t));
      };
    }
    function globe(art) {
      const body = part(art, 'body');
      const globe = part(art, 'snow-globe');
      const marks = part(art, 'globe-motion');
      const look = faceRig(art);
      const leftGrip = [113, 187];
      const rightGrip = [167, 187];
      const far = handRig(art, 'far', leftGrip);
      const near = handRig(art, 'near', rightGrip);
      const flakes = [...part(art, 'snow-flakes').children].map((flake, index) => ({
        flake, x:Number(flake.getAttribute('cx')), y:Number(flake.getAttribute('cy')),
        radius:Number(flake.getAttribute('r')), phase:index * 2.4,
      }));
      const shake = [[0, 0, 0, 0], [.18, 0, 0, 0], [.35, -7, -.5, -5],
        [.51, 10, -2, 7], [.63, 1, -.7, 1], [.76, -10, -4, -8],
        [.90, 7, -3, 6], [1.03, -1, 0, -2], [1.17, 0, 0, 0], [2.11, 2, 0, 2],
        [2.64, 0, 0, 0]];
      return t => {
        const [height, lean] = sample([[0, 1, 0], [.39, 1.03, -3], [.59, .985, 4],
          [.81, 1.032, -1], [1.08, 1.006, 1], [1.50, .972, 6], [2.12, .98, 3], [2.67, 1, 0]], t);
        const matrix = groundBody(body, height, lean);
        const motion = sample(shake, t);
        const held = propPose(globe, [140, 173], motion);
        far(held(leftGrip), matrix);
        near(held(rightGrip), matrix);
        const loft = sample([[0, 0], [.39, 0], [.58, .58], [.76, .63], [.97, 1],
          [1.18, .90], [1.82, .36], [2.18, .05], [2.30, 0]], t)[0];
        const settled = sample([[0, 0], [1.19, 0], [1.97, 1], [2.13, 1], [2.69, 0]], t)[0];
        for (const {flake, x, y, radius, phase} of flakes) {
          const swirl = t * 6.5 + phase;
          const hx = Math.sin(swirl) * (7 + 2 * Math.cos(phase));
          const lift = 9 + (y - 102) * .35;
          const floor = 149 - Math.abs(x - 140) * .14;
          transform(flake, translate(loft * hx, loft * (-lift + Math.cos(swirl) * 6) + settled * (floor - y)));
          flake.setAttribute('r', format(radius * (1 + loft * .22)));
        }
        opacity(marks, sample([[0, 0], [.45, 0], [.51, .8], [.65, 0], [.79, .85], [.91, .58], [1.07, 0]], t)[0]);
        transform(marks, translate(178 + motion[0], 144 + motion[1]));
        look(matrix, ...sample([[0, 0, 0, 1, 1], [.51, 6, 5, .96, 1], [.91, -1, 7, 1.10, 1.13],
          [1.41, 4, 7, .86, 1], [2.06, 0, 6, .90, 1], [2.25, 0, 4, .10, 1], [2.46, 0, 0, 1, 1]], t));
      };
    }
    function keyboard(art) {
      const body = part(art, 'body');
      const keyboard = part(art, 'keyboard');
      const cap = part(art, 'keycap');
      const pop = part(art, 'key-pop');
      const look = faceRig(art);
      const near = handRig(art, 'near', [174, 132]);
      const far = handRig(art, 'far', [108, 149]);
      const typing = [[0, 174, 132], [.20, 174, 132], [.46, 172, 143], [.57, 172, 143],
        [.72, 176, 129], [1.04, 174, 132], [1.24, 172, 145], [1.38, 172, 145],
        [1.52, 179, 117], [1.69, 181, 123], [1.95, 176, 132], [2.40, 174, 132]];
      const jam = [[0, 0, 0, 0], [.34, 0, 0, 0], [.46, .5, 2, 3], [1.04, .5, 2, 3],
        [1.25, 0, 3, 0], [1.40, 0, 3, 0], [1.54, 0, -11, -11],
        [1.69, 0, -7, -4], [1.80, 0, 0, 0], [1.91, 0, 1, 0], [2.02, 0, 0, 0]];
      return t => {
        const [height, lean] = sample([[0, 1, 0], [.43, .981, 4], [.60, .992, 2],
          [1.02, 1.001, 5], [1.34, .938, 8], [1.55, 1.061, -3],
          [1.75, .99, 1], [2.24, 1, 0]], t);
        const matrix = groundBody(body, height, lean);
        const dy = sample([[0, 0], [.38, 0], [.53, 1], [.69, 0], [1.31, 1.5],
          [1.52, -.7], [1.63, .2], [1.87, 0]], t)[0];
        const [x, y] = sample(typing, t);
        transform(keyboard, translate(0, dy));
        propPose(cap, [172.5, 149], sample(jam, t));
        near([x, y + dy], matrix);
        far([108, 149 + dy], matrix);
        opacity(pop, sample([[0, 0], [1.43, 0], [1.51, .95], [1.69, .5], [1.82, 0]], t)[0]);
        transform(pop, translate(174, 132));
        look(matrix, ...sample([[0, 0, 0, 1, 1], [.43, 6, 6, .9, 1], [.83, 4, 6, .84, 1],
          [1.34, 7, 6, .66, 1], [1.53, 8, 2, 1.19, 1.2], [1.74, 7, 4, 1, 1.05],
          [2.13, 3, 1, .16, 1], [2.3, 0, 0, 1, 1]], t));
      };
    }
    return { magnet, tape, top, chick, globe, keyboard };
  }

  function createHotpinkActions() {
    const part = (art, name) => art.querySelector(`[data-part="${name}"]`);
    const baseline = 176;
    const eyeCentre = [140, 104];
    const translate = (x, y) => x || y ? `translate(${format(x)} ${format(y)})` : '';
    const transformMatrix = (node, values) =>
      transform(node, `matrix(${values.map(format).join(' ')})`);

    function groundMatrix(width, height, lean) {
      const shear = lean / (63.5 - baseline);
      return [width, 0, shear, height, 140 * (1 - width) - baseline * shear, baseline * (1 - height)];
    }

    function point([a, b, c, d, e, f], [x, y]) {
      return [a * x + c * y + e, b * x + d * y + f];
    }

    function eyeRig(art, blinks) {
      const { x, y, width, height } = localEyeBox(art);
      const wrapper = part(art, 'eye');
      const pupil = part(art, 'pupil');
      const cx = pupil.hasAttribute('cx') ? Number(pupil.getAttribute('cx'))
        : Number(pupil.getAttribute('x')) + Number(pupil.getAttribute('width')) / 2;
      const cy = pupil.hasAttribute('cy') ? Number(pupil.getAttribute('cy'))
        : Number(pupil.getAttribute('y')) + Number(pupil.getAttribute('height')) / 2;
      const eye = {
        blinks,
        clip: part(art, 'eyelid'),
        closed: part(art, 'eye-closed'),
        left: x - .8, right: x + width + .8, mid: x + width / 2,
        yTop: y - 1, yBottom: y + height + 1, yLid: y + height * .51, yBend: y + height * .85,
        lastBlink: 0,
      };
      return (t, offset, gazeX, gazeY, size = 1) => {
        transform(wrapper, translate(...offset));
        const move = translate(gazeX / 8.9, gazeY / 8.9);
        const resize = size === 1 ? '' : `translate(${cx} ${cy}) scale(${size}) translate(${-cx} ${-cy})`;
        transform(pupil, [move, resize].filter(Boolean).join(' '));
        drawEye(eye, t);
      };
    }

    function eyeOffset(matrix) {
      return point(matrix, eyeCentre).map((coordinate, i) => coordinate - eyeCentre[i]);
    }

    function quadratic(start, control, end) {
      return [start, start.map((value, i) => mix(value, control[i], 2 / 3)),
        end.map((value, i) => mix(value, control[i], 2 / 3)), end];
    }

    function place(node, [x, y], dx, dy, angle = 0, sx = 1, sy = sx) {
      const moving = dx || dy || angle || sx !== 1 || sy !== 1;
      transform(node, moving
        ? `translate(${format(x + dx)} ${format(y + dy)}) rotate(${format(angle)}) scale(${format(sx)} ${format(sy)}) translate(${-x} ${-y})`
        : '');
    }

    function opacity(node, value) {
      node.setAttribute('opacity', format(clamp(value, 0, 1)));
    }

    function expressiveEye(art, blinks) {
      const look = eyeRig(art, blinks);
      const eye = part(art, 'eye');
      const { x, y, width, height } = localEyeBox(art);
      const centre = [x + width / 2, y + height / 2];
      return (t, matrix, gazeX, gazeY, opening = 1) => {
        const offset = eyeOffset(matrix);
        look(t, offset, gazeX, gazeY);
        place(eye, centre, ...offset, 0, 1, opening);
      };
    }

    function heldArm(art, name) {
      const outline = part(art, name);
      const coordinates = outline.getAttribute('data-arm-spine').match(/-?\d+(?:\.\d+)?/g).map(Number);
      const rest = [0, 2, 4, 6].map(index => coordinates.slice(index, index + 2));
      const bend = articulatedArm(outline, rest);
      return (grip, matrix) => {
        const shoulder = point(matrix, rest[0]);
        const wrist = rest[3];
        const shoulderShift = shoulder.map((value, i) => value - rest[0][i]);
        const wristShift = grip.map((value, i) => value - wrist[i]);
        if (Math.hypot(...shoulderShift, ...wristShift) < .015) {
          bend(null);
          return;
        }
        const control = (index, influence) => rest[index].map((value, i) =>
          value + mix(shoulderShift[i], wristShift[i], influence));
        bend([shoulder, control(1, .28), control(2, .74), grip]);
      };
    }

    function groundBody(node, height, lean) {
      const matrix = groundMatrix(1, height, lean);
      if (height === 1 && lean === 0) transform(node, '');
      else transformMatrix(node, matrix);
      return matrix;
    }


    function moveProp(node, pivot, [dx, dy, angle]) {
      place(node, pivot, dx, dy, angle);
      return ([x, y]) => transformPoint(x, y, ...pivot, dx, dy, angle);
    }

    function moveHand(art, side, rest) {
      const hand = part(art, side + '-hand');
      const arm = heldArm(art, side + '-arm');
      return (grip, matrix) => {
        transform(hand, translate(grip[0] - rest[0], grip[1] - rest[1]));
        arm(grip, matrix);
      };
    }

    function face(art, centre = eyeCentre) {
      const eye = part(art, 'eye');
      const pupil = part(art, 'pupil');
      const [cx, cy, radius] = ['cx', 'cy', 'r'].map(key => Number(pupil.getAttribute(key)));
      return (matrix, gx = 0, gy = 0, opening = 1, scale = 1) => {
        const [x, y] = point(matrix, centre);
        place(eye, centre, x - centre[0], y - centre[1], 0, 1, Math.max(.001, opening));
        pupil.setAttribute('cx', format(cx + gx));
        pupil.setAttribute('cy', format(cy + gy));
        pupil.setAttribute('r', format(radius * scale));
      };
    }

    function answers(art) {
      const body = part(art, 'body');
      const question = part(art, 'question');
      const answer = part(art, 'answer');
      const dot = part(art, 'question-dot');
      const match = part(art, 'match-ticks');
      const look = face(art);
      const leftGrip = [103, 151];
      const rightGrip = [174, 153];
      const left = moveHand(art, 'left', leftGrip);
      const right = moveHand(art, 'right', rightGrip);
      const ask = [[0, 0, 0, 0], [.16, 0, 0, 0], [.34, -3, -3, -7], [.54, 3, -16, -5],
        [.71, 5, -15, -1], [.90, 4, -12, 0], [1.16, 4, -13, 0], [1.31, 4, -9, 0],
        [1.56, 3, -12, -1], [1.76, 2, -11, -1], [2.12, 0, 0, 0]];
      const reply = [[0, 0, 0, 0], [.57, 0, 0, 0], [.74, 2, -5, 5],
        [.91, -2, -12, 0], [1.04, -1.7, -12, 1.25], [1.16, -2, -13, 0],
        [1.31, -2, -9, 0], [1.56, -1, -12, 1], [1.77, 0, -11, 2], [2.12, 0, 0, 0]];
      return t => {
        const [height, lean] = sample([[0, 1, 0], [.46, 1.027, -3], [.75, 1.010, 1],
          [1.06, 1.014, 2], [1.31, .935, 2], [1.55, 1.022, -.5], [1.83, .995, 0], [2.18, 1, 0]], t);
        const matrix = groundBody(body, height, lean);
        left(moveProp(question, leftGrip, sample(ask, t))(leftGrip), matrix);
        right(moveProp(answer, rightGrip, sample(reply, t))(rightGrip), matrix);
        const bounce = sample([[0, 0], [.44, 0], [.60, -3], [.72, 0], [.83, -.9], [.96, 0]], t)[0];
        transform(dot, translate(0, bounce));
        opacity(match, sample([[0, 0], [.87, 0], [.94, .95], [1.10, 0]], t)[0]);
        transform(match, translate(137, 118));
        look(matrix, ...sample([[0, 0, 0, 1, 1], [.49, -16, 3, .95, 1], [.73, 3, 4, 1.02, 1],
          [1.01, 7, 3, 1.02, 1.07], [1.30, -1, 3, .22, 1], [1.55, 0, 0, 1.05, 1],
          [2.08, 0, 0, 1, 1]], t));
      };
    }
    function mentions(art) {
      const body = part(art, 'body');
      const card = part(art, 'mention');
      const red = part(art, 'notification');
      const rest = part(art, 'rest-notification');
      const ticks = part(art, 'catch-ticks');
      const look = face(art);
      const rightGrip = [217, 138];
      const leftGrip = [66, 146];
      const left = moveHand(art, 'left', leftGrip);
      const right = moveHand(art, 'right', rightGrip);
      const throws = [
        { start: .43, end: .99, from: [204, 127, -9], to: [70, 129, 8], rise: 59, spin: -15 },
        { start: 1.42, end: 1.98, from: [77, 122, 12], to: [213, 131, -7], rise: 65, spin: 18 },
      ];
      const held = [[0, 217, 138, 0], [.17, 217, 138, 0], [.31, 222, 144, 8],
        [.43, ...throws[0].from], [.99, ...throws[0].to], [1.09, 69, 142, -7],
        [1.26, 70, 139, -3], [1.42, ...throws[1].from], [1.98, ...throws[1].to],
        [2.09, 216, 144, 5], [2.25, 218, 137, -2], [2.54, 217, 138, 0]];
      const leftWait = [[0, ...leftGrip], [.58, 64, 144], [.84, 65, 136], [.99, 70, 129],
        [1.42, 77, 122], [1.56, 79, 133], [1.80, 62, 145], [2.54, ...leftGrip]];
      const rightWait = [[.43, 204, 127], [.59, 207, 135], [.77, 220, 144],
        [1.58, 221, 144], [1.84, 220, 136], [1.98, 213, 131]];
      return t => {
        const [height, lean] = sample([[0, 1, 0], [.32, .982, 5], [.49, 1.04, -3],
          [.92, 1.021, -8], [1.09, .935, -9], [1.29, .988, -5], [1.47, 1.047, 5],
          [1.91, 1.018, 8], [2.09, .94, 6], [2.28, 1.017, 2], [2.54, 1, 0]], t);
        const matrix = groundBody(body, height, lean);
        const airborne = throws.find(({ start, end }) => t > start && t < end);
        let [x, y, angle] = sample(held, t);
        if (airborne) {
          const { start, end, from, to, rise, spin } = airborne;
          const progress = (t - start) / (end - start);
          const arch = 4 * progress * (1 - progress);
          x = mix(from[0], to[0], progress);
          y = mix(from[1], to[1], progress) - rise * arch;
          angle = mix(from[2], to[2], progress) + spin * arch;
        }
        place(card, rightGrip, x - rightGrip[0], y - rightGrip[1], angle);
        const hold = [x, y];
        left(t >= throws[0].end && t <= throws[1].start ? hold : sample(leftWait, t), matrix);
        right(t <= throws[0].start || t >= throws[1].end ? hold : sample(rightWait, t), matrix);
        const rebound = sample([[0, 0], [.99, 0], [1.08, 2.3], [1.19, -.5], [1.28, 0],
          [1.98, 0], [2.07, 2.3], [2.19, -.6], [2.32, 0]], t)[0];
        place(red, [244, 108], rebound * .58, -rebound, 3 * rebound);
        transform(ticks, translate(x - 3, y - 4));
        opacity(ticks, sample([[0, 0], [.99, 0], [1.04, .76], [1.17, 0],
          [1.98, 0], [2.04, .82], [2.17, 0]], t)[0]);
        opacity(rest, sample([[0, 1], [.17, 1], [.39, 0], [2.34, 0], [2.55, 1]], t)[0]);
        const gaze = clamp((x - 145) * .21 - 10, -31, 5);
        const attention = sample([[0, 0], [.18, 0], [.43, 1], [2.25, 1], [2.54, 0]], t)[0];
        look(matrix, gaze * attention, clamp((y - 128) * .16, -10, 4) * attention,
          sample([[0, 1], [.72, 1.08], [1.07, .73], [1.19, 1], [1.71, 1.10],
            [2.08, .71], [2.25, 1], [2.54, 1]], t)[0]);
      };
    }
    function balloons(art) {
      const body = part(art, 'body');
      const original = part(art, 'rest-threads');
      const threads = part(art, 'threads');
      const tug = part(art, 'balloon-tug');
      const look = face(art, [124, 104]);
      const pivot = [87, 134];
      const near = moveHand(art, 'near', pivot);
      const far = moveHand(art, 'far', [211, 144]);
      const blue = part(art, 'balloon-0');
      const cyan = part(art, 'balloon-1');
      const catchTime = 1.01;
      const catchPoint = [93, 89];
      const reaching = [[0, ...pivot], [.43, 86, 137], [.61, 87, 141], [.74, 91, 126],
        [.90, 91, 99], [catchTime, ...catchPoint], [1.13, 94, 93], [1.27, 92, 111],
        [1.43, 94, 137], [1.54, 91, 143], [1.74, 89, 130], [1.99, 87, 135], [2.45, ...pivot]];
      const blueFloat = [[0, 61, 85, 0], [.54, 61, 85, 0], [.76, 59, 80, -4], [.90, 62, 62, 6],
        [1.05, 65, 53, 7], [1.23, 63, 64, -4], [1.46, 57, 85, -8],
        [1.68, 58, 87, 5], [1.96, 61, 83, -2], [2.46, 61, 85, 0]];
      const cyanFloat = [[0, 83, 85, 0], [.22, 83, 85, 0], [.44, 87, 71, 7], [.64, 90, 56, -7],
        [.83, 94, 44, 10], [catchTime, 96, 39, 6], [1.15, 96, 42, -4],
        [1.30, 95, 62, -8], [1.48, 94, 91, -6], [1.63, 93, 91, 6], [1.83, 86, 79, 8],
        [2.07, 81, 82, -5], [2.46, 83, 85, 0]];
      const looseEnd = [[0, ...pivot], [.22, ...pivot], [.44, 87, 121], [.64, 89, 106],
        [.83, 91, 94], [catchTime, ...catchPoint]];
      function string(node, index, anchor, target, end, length, sway, swing) {
        const [x, y, angle] = target;
        const reach = Math.min(1, length / Math.hypot(x - end[0], y - end[1]));
        const knot = [mix(end[0], x, reach), mix(end[1], y, reach)];
        moveProp(node, anchor, [knot[0] - anchor[0], knot[1] - anchor[1], angle]);
        const [cx, cy] = knot.map((value, i) => mix(value, end[i], .33));
        const [dx, dy] = knot.map((value, i) => mix(value, end[i], .72));
        const rest = index ? [76, 106, 91, 111] : [58, 105, 77, 111];
        const controls = [cx + sway, cy, dx - sway * .55, dy].map((value, i) => mix(rest[i], value, swing));
        threads.children[index].setAttribute('d', `M${knot.map(format).join(' ')} C${controls.map(format).join(' ')} ${end.map(format).join(' ')}`);
      }
      return t => {
        const [height, lean] = sample([[0, 1, 0], [.39, 1.018, -3], [.62, .813, -6], [.72, 1.11, -7],
          [.93, 1.025, -5], [1.12, .987, -2], [1.32, 1.055, 4], [1.47, .822, 4],
          [1.66, 1.042, -3], [1.84, .983, -1], [2.25, 1, 0]], t);
        const matrix = groundBody(body, height, lean);
        const progress = clamp((t - .67) / .72, 0, 1);
        const rise = -37 * 4 * progress * (1 - progress);
        if (rise) {
          matrix[5] += rise;
          transformMatrix(body, matrix);
        }
        const hold = sample(reaching, t);
        near(hold, matrix);
        const [fx, fy] = sample([[0, 211, 144], [.62, 215, 151], [.94, 215, 123],
          [1.20, 213, 137], [1.50, 216, 150], [1.83, 209, 142], [2.25, 211, 144]], t);
        far([fx, fy + rise], matrix);
        const moving = t > .22 && t < 2.47;
        opacity(original, moving ? 0 : 1);
        opacity(threads, moving ? 1 : 0);
        const blueSway = sample([[0, -11], [.22, -11], [.64, -5], [.92, -3], [1.24, 3],
          [1.52, -10], [1.89, -7], [2.45, -11]], t)[0];
        const cyanSway = sample([[0, -9], [.22, -9], [.43, 5], [.64, -7], [.84, 5],
          [catchTime, -2], [1.25, -1], [1.48, 7], [1.82, -6], [2.45, -9]], t)[0];
        const swing = sample([[0, 0], [.22, 0], [.41, 1], [2.21, 1], [2.47, 0]], t)[0];
        string(blue, 0, [61, 85], sample(blueFloat, t), hold, 58, blueSway, swing);
        string(cyan, 1, [83, 85], sample(cyanFloat, t), t < catchTime ? sample(looseEnd, t) : hold, 51, cyanSway, swing);
        opacity(tug, sample([[0, 0], [catchTime, 0], [1.06, .88], [1.22, 0]], t)[0]);
        transform(tug, translate(hold[0] - 2, hold[1] - 3));
        look(matrix, ...sample([[0, 0, 0, 1, 1], [.41, 5, -5, 1.10, 1.06], [.62, 10, -8, 1.15, 1.07],
          [.93, 9, -9, 1.10, 1.03], [1.12, 5, -6, 1.03, 1], [1.46, 2, -2, .29, 1],
          [1.67, 1, -3, 1.06, 1], [2.27, 0, 0, 1, 1]], t));
      };
    }
    return { answers, mentions, balloons };
  }

  function createTrueredActions() {
    const part = (art, name) => art.querySelector(`[data-part="${name}"]`);
    const baseline = 176;
    const eyeCentre = [140, 104];
    const translate = (x, y) => x || y ? `translate(${format(x)} ${format(y)})` : '';
    const transformMatrix = (node, values) =>
      transform(node, `matrix(${values.map(format).join(' ')})`);

    function groundMatrix(width, height, lean) {
      const shear = lean / (63.5 - baseline);
      return [width, 0, shear, height, 140 * (1 - width) - baseline * shear, baseline * (1 - height)];
    }

    function point([a, b, c, d, e, f], [x, y]) {
      return [a * x + c * y + e, b * x + d * y + f];
    }

    function eyeRig(art, blinks) {
      const { x, y, width, height } = localEyeBox(art);
      const wrapper = part(art, 'eye');
      const pupil = part(art, 'pupil');
      const cx = pupil.hasAttribute('cx') ? Number(pupil.getAttribute('cx'))
        : Number(pupil.getAttribute('x')) + Number(pupil.getAttribute('width')) / 2;
      const cy = pupil.hasAttribute('cy') ? Number(pupil.getAttribute('cy'))
        : Number(pupil.getAttribute('y')) + Number(pupil.getAttribute('height')) / 2;
      const eye = {
        blinks,
        clip: part(art, 'eyelid'),
        closed: part(art, 'eye-closed'),
        left: x - .8, right: x + width + .8, mid: x + width / 2,
        yTop: y - 1, yBottom: y + height + 1, yLid: y + height * .51, yBend: y + height * .85,
        lastBlink: 0,
      };
      return (t, offset, gazeX, gazeY, size = 1) => {
        transform(wrapper, translate(...offset));
        const move = translate(gazeX / 8.9, gazeY / 8.9);
        const resize = size === 1 ? '' : `translate(${cx} ${cy}) scale(${size}) translate(${-cx} ${-cy})`;
        transform(pupil, [move, resize].filter(Boolean).join(' '));
        drawEye(eye, t);
      };
    }

    function eyeOffset(matrix) {
      return point(matrix, eyeCentre).map((coordinate, i) => coordinate - eyeCentre[i]);
    }

    function quadratic(start, control, end) {
      return [start, start.map((value, i) => mix(value, control[i], 2 / 3)),
        end.map((value, i) => mix(value, control[i], 2 / 3)), end];
    }

    function place(node, [x, y], dx, dy, angle = 0, sx = 1, sy = sx) {
      const moving = dx || dy || angle || sx !== 1 || sy !== 1;
      transform(node, moving
        ? `translate(${format(x + dx)} ${format(y + dy)}) rotate(${format(angle)}) scale(${format(sx)} ${format(sy)}) translate(${-x} ${-y})`
        : '');
    }

    function opacity(node, value) {
      node.setAttribute('opacity', format(clamp(value, 0, 1)));
    }

    function expressiveEye(art, blinks) {
      const look = eyeRig(art, blinks);
      const eye = part(art, 'eye');
      const { x, y, width, height } = localEyeBox(art);
      const centre = [x + width / 2, y + height / 2];
      return (t, matrix, gazeX, gazeY, opening = 1) => {
        const offset = eyeOffset(matrix);
        look(t, offset, gazeX, gazeY);
        place(eye, centre, ...offset, 0, 1, opening);
      };
    }

    function heldArm(art, name) {
      const outline = part(art, name);
      const coordinates = outline.getAttribute('data-arm-spine').match(/-?\d+(?:\.\d+)?/g).map(Number);
      const rest = [0, 2, 4, 6].map(index => coordinates.slice(index, index + 2));
      const bend = articulatedArm(outline, rest);
      return (grip, matrix) => {
        const shoulder = point(matrix, rest[0]);
        const wrist = rest[3];
        const shoulderShift = shoulder.map((value, i) => value - rest[0][i]);
        const wristShift = grip.map((value, i) => value - wrist[i]);
        if (Math.hypot(...shoulderShift, ...wristShift) < .015) {
          bend(null);
          return;
        }
        const control = (index, influence) => rest[index].map((value, i) =>
          value + mix(shoulderShift[i], wristShift[i], influence));
        bend([shoulder, control(1, .28), control(2, .74), grip]);
      };
    }

    function groundBody(node, height, lean) {
      const matrix = groundMatrix(1, height, lean);
      if (height === 1 && lean === 0) transform(node, '');
      else transformMatrix(node, matrix);
      return matrix;
    }

    // True-red pupils are drawn in artboard units rather than inside the 8.9x eye group.
    function redEye(art, blinks) {
      const look = expressiveEye(art, blinks);
      return (t, matrix, gazeX, gazeY, opening = 1) => {
        const reach = 4.2 * Math.min(1, opening);
        look(t, matrix, clamp(gazeX, -6, 6) * 8.9, clamp(gazeY, -reach, reach) * 8.9, opening);
      };
    }

    const pulse = (t, start, length) => clamp((t - start) / length, 0, 1);
    const flash = (t, start, length) => {
      const u = pulse(t, start, length);
      return t < start ? 0 : Math.sin(Math.PI * u);
    };
    // Straight-line interpolation for steady movement such as racing bars.
    function linear(keys, t) {
      if (t <= keys[0][0]) return keys[0][1];
      for (let i = 1; i < keys.length; i += 1) {
        if (t <= keys[i][0]) {
          const u = (t - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]);
          return mix(keys[i - 1][1], keys[i][1], u);
        }
      }
      return keys.at(-1)[1];
    }
    // A thrown object: straight between two points plus an arc of height h.
    function hop(t, [start, end, from, to, h]) {
      const u = pulse(t, start, end - start);
      return [mix(from[0], to[0], u), mix(from[1], to[1], u) - 4 * h * u * (1 - u)];
    }
    // Pop in with one overshoot.
    const pop = (t, start) => t < start ? 0 : sample([[start, 0], [start + .1, 1.25], [start + .2, 1]], t)[0];

    function racket(art) {
      const body = part(art, 'body');
      const held = part(art, 'held-racket');
      const ball = part(art, 'ball');
      const lines = part(art, 'ball-lines');
      const farHand = part(art, 'far-hand');
      const stars = [0, 1, 2].map(i => part(art, `star-${i}`));
      const bonk = part(art, 'bonk');
      const nearArm = heldArm(art, 'near-arm');
      const farArm = heldArm(art, 'far-arm');
      const look = redEye(art, [2.66]);
      const grip = [201, 136];
      const home = [253, 83];
      const tilt = 25;
      const face = transformPoint(222, 99, ...grip, 0, 0, tilt);
      const rest = [face[0], face[1] - 17];
      const head = [158, 65];
      const bonkAt = 1.70;
      // Three juggles, each higher; the third flies onto the head and bounces back onto the face.
      const flights = [[.05, .32, home, rest, 8], [.32, .66, rest, rest, 20], [.66, 1.06, rest, rest, 38],
        [1.06, bonkAt, rest, head, 60], [bonkAt, 2.20, head, rest, 26], [2.20, 2.36, rest, rest, 5],
        [2.36, 2.55, rest, rest, 0], [2.55, 2.90, rest, home, 10]];
      const swing = [[0, 0, 0], [.12, 0, 0], [.27, tilt + 3, 2], [.36, tilt - 6, -3], [.48, tilt, 0],
        [.61, tilt + 3, 2], [.70, tilt - 7, -3], [.82, tilt, 0], [1.01, tilt + 4, 3], [1.10, tilt - 14, -5],
        [1.26, tilt, 0], [2.17, tilt + 2, 1], [2.22, tilt - 3, -1], [2.32, tilt, 0], [2.55, tilt, 0],
        [2.62, tilt + 4, 2], [2.70, tilt - 8, -3], [2.95, 0, 0]];
      return t => {
        const [height, lean] = sample([[0, 1, 0], [.27, .985, 0], [.36, 1.01, 1], [.61, .985, 0],
          [.70, 1.01, 1], [1.01, .975, 0], [1.12, 1.02, 2], [1.30, 1, 0], [1.66, 1, -1], [1.73, .93, -4],
          [1.86, 1.04, 2], [2.00, .99, -1], [2.14, 1, 0], [2.55, 1, 0], [2.70, 1.01, 1], [2.95, 1, 0]], t);
        const matrix = groundBody(body, height, lean);
        const [angle, dy] = sample(swing, t);
        place(held, grip, 0, dy, angle);
        nearArm([grip[0], grip[1] + dy], matrix);
        const flight = flights.find(([start, end]) => t >= start && t < end);
        const [bx, by] = flight ? hop(t, flight) : home;
        place(ball, home, bx - home[0], by - home[1], (bx - home[0]) * 5);
        opacity(lines, t < .1 ? 1 - pulse(t, 0, .1) : pulse(t, 2.86, .12));
        const [fx, fy] = sample([[0, 0, 0], [1.68, 0, 0], [1.76, -3, -10], [1.95, -2, -8], [2.3, 0, 0]], t);
        transform(farHand, translate(fx, fy));
        farArm([69 + fx, 130 + fy], matrix);
        const dizzy = flash(t, bonkAt + .04, .8);
        stars.forEach((node, i) => {
          const turn = (t - bonkAt) * 7 + i * 2.094;
          place(node, [0, 0], 150 + 22 * Math.cos(turn), 48 + 6 * Math.sin(turn), turn * 40, 1 + .25 * dizzy);
          opacity(node, dizzy);
        });
        const hit = pulse(t, bonkAt, .3);
        place(bonk, [0, 0], 158, 64, 0, 1.1 + .5 * hit);
        opacity(bonk, t < bonkAt ? 0 : (1 - hit) * .9);
        const [opening] = sample([[0, 1], [.9, 1.08], [1.06, 1.2], [1.66, 1.2], [1.72, .25], [1.86, 1.3],
          [2.30, 1], [2.95, 1]], t);
        const roll = t > 1.8 && t < 2.3 ? flash(t, 1.8, .5) : 0;
        look(t, matrix, (bx - 157) / 9 + roll * 2 * Math.cos(t * 18), (by - 104) / 9 + roll * 2 * Math.sin(t * 18), opening);
      };
    }
    function compare(art) {
      const body = part(art, 'body');
      const panel = part(art, 'held-panel');
      const blue = part(art, 'bar-blue');
      const pink = part(art, 'bar-pink');
      const ping = part(art, 'ping');
      const cheer = part(art, 'cheer');
      const leftArm = heldArm(art, 'left-arm');
      const rightArm = heldArm(art, 'right-arm');
      const look = redEye(art, [2.42]);
      const centre = [139, 147.5];
      const bars = [[blue, 144, 155, blue.getAttribute('d')], [pink, 156, 140, pink.getAttribute('d')]];
      // Ready, race, pink pulls ahead at the line, then both settle back.
      const blueRun = [[0, 155], [.2, 155], [.42, 119], [.55, 119], [1.0, 138], [1.4, 150], [1.75, 157], [2.3, 157], [2.62, 155]];
      const pinkRun = [[0, 140], [.2, 140], [.42, 119], [.55, 119], [1.0, 128], [1.35, 140], [1.6, 154], [1.75, 160], [2.3, 160], [2.62, 140]];
      const run = (keys, t) => (t < .55 || t > 2.3) ? sample(keys, t)[0] : linear(keys, t);
      return t => {
        const ends = [run(blueRun, t), run(pinkRun, t)];
        bars.forEach(([node, y, restEnd, original], i) => {
          const d = Math.abs(ends[i] - restEnd) < .01 ? original : `M117 ${y} H${format(ends[i])}`;
          if (node.getAttribute('d') !== d) node.setAttribute('d', d);
        });
        const [height] = sample([[0, 1], [.2, 1], [.5, .985], [1.5, .985], [1.68, .96], [1.82, 1.05],
          [2.2, 1.03], [2.45, .995], [2.62, 1]], t);
        const matrix = groundBody(body, height, 0);
        const [lift, tilt] = sample([[0, 0, 0], [1.70, 0, 0], [1.80, -4, -6], [1.92, -4, 6], [2.04, -4, -5],
          [2.16, -4, 4], [2.30, -2, 0], [2.50, 0, 0]], t);
        place(panel, centre, 0, lift, tilt);
        leftArm(transformPoint(104, 151, ...centre, 0, lift, tilt), matrix);
        rightArm(transformPoint(174, 151, ...centre, 0, lift, tilt), matrix);
        const win = pulse(t, 1.62, .35);
        const [px, py] = transformPoint(ends[1] + 4, 156, ...centre, 0, lift, tilt);
        place(ping, [0, 0], px, py, 0, .7 + .5 * win);
        opacity(ping, t < 1.62 ? 0 : (1 - win) * .95);
        const yay = flash(t, 1.8, .5);
        place(cheer, [0, 0], 140, 54 - yay * 4, 0, .8 + .4 * yay);
        opacity(cheer, yay);
        const [gazeX, gazeY, opening] = sample([[0, 0, 0, 1], [.25, 0, 4, 1], [.55, -4, 4, 1], [.75, -1, 3, 1],
          [.90, -2, 4.2, 1], [1.05, 0, 3, 1], [1.20, -1, 4.2, 1], [1.38, 2, 3, 1.05], [1.50, 2, 4.2, 1.1],
          [1.62, 3, 4.2, 1.28], [1.80, 3, -1, 1.2], [2.10, 1, 0, .75], [2.40, 0, 0, 1], [2.70, 0, 0, 1]], t);
        look(t, matrix, gazeX, gazeY, opening);
      };
    }
    function sources(art) {
      const body = part(art, 'body');
      const page = part(art, 'page');
      const lines = part(art, 'lines');
      const highlight = part(art, 'highlight');
      const lens = part(art, 'held-lens');
      const glint = part(art, 'glint');
      const nod = part(art, 'nod');
      const swish = part(art, 'swish');
      const leftArm = heldArm(art, 'left-arm');
      const rightArm = heldArm(art, 'right-arm');
      const look = redEye(art, [3.05]);
      const texts = [lines.getAttribute('d'), 'M116 145 H133 M116 152 H140 M116 159 H126',
        'M116 145 H138 M116 152 H128 M116 159 H136'];
      const flips = [.40, 1.30];
      const hand = [182, 150];
      const found = 2.18;
      // A flip squeezes the page shut against the held edge and opens the next one.
      const flipWidth = t => {
        for (const start of flips) {
          if (t >= start && t < start + .14) return 1 - ease(pulse(t, start, .14));
          if (t >= start + .14 && t < start + .28) return ease(pulse(t, start + .14, .14));
        }
        return 1;
      };
      return t => {
        const width = Math.max(.02, flipWidth(t));
        place(page, [108, 151], 0, 0, 0, width, 1 + .04 * (1 - width));
        let shown = t < flips[0] + .14 ? 0 : t < flips[1] + .14 ? 1 : 2;
        let ink = 1;
        if (t > 2.95) {
          const u = pulse(t, 2.95, .26);
          ink = Math.abs(1 - 2 * u);
          if (u >= .5) shown = 0;
        }
        if (lines.getAttribute('d') !== texts[shown]) lines.setAttribute('d', texts[shown]);
        opacity(lines, ink);
        opacity(highlight, shown === 2 ? Math.min(ease(pulse(t, found, .15)), 1 - pulse(t, 2.82, .14)) : 0);
        const turning = Math.max(flash(t, flips[0] + .04, .32), flash(t, flips[1] + .04, .32));
        place(swish, [0, 0], 156, 140, 0, .8 + .2 * turning);
        opacity(swish, turning * .9);
        const [height, lean] = sample([[0, 1, 0], [.95, 1, 0], [1.02, 1, -4], [1.10, 1, 4], [1.17, 1, -3],
          [1.24, 1, 0], [1.64, 1, 0], [1.70, 1, -3], [1.77, 1, 3], [1.84, 1, 0], [2.30, 1, 0],
          [2.42, .95, 0], [2.56, 1.03, 0], [2.70, .97, 0], [2.84, 1, 0]], t);
        const matrix = groundBody(body, height, lean);
        const [dx, dy, angle] = sample([[0, 0, 0, 0], [1.90, 0, 0, 0], [2.02, 3, -4, 4],
          [found, -15, 9, -6], [2.75, -15, 9, -6], [3.00, 0, 0, 0]], t);
        place(lens, hand, dx, dy, angle);
        rightArm([hand[0] + dx, hand[1] + dy], matrix);
        leftArm([107, 151], matrix);
        const [gx, gy] = transformPoint(161, 130, ...hand, dx, dy, angle);
        const shine = pulse(t, found + .02, .35);
        place(glint, [0, 0], gx + 9, gy - 9, 0, .6 + .6 * shine);
        opacity(glint, t < found ? 0 : (1 - shine) * .95);
        const yes = flash(t, 2.30, .6);
        place(nod, [0, 0], 140, 52 - yes * 5, 0, 1.2 + .5 * yes);
        opacity(nod, yes);
        const [gazeX, gazeY, opening] = sample([[0, 0, 0, 1], [.25, -3, 4, 1], [.40, -3, 4, .85],
          [.62, -3, 4, 1], [.92, -3, 4, 1], [1.02, -5, 3, 1], [1.10, 3, 3, 1], [1.17, -4, 3, 1],
          [1.24, -3, 4, .8], [1.30, -3, 4, 1], [1.60, -3, 4, 1], [1.70, -5, 3, 1], [1.77, 2, 3, 1],
          [1.84, -3, 4, 1], [2.00, -3, 4, 1], [2.20, -2, 4.2, 1.3], [2.45, -2, 4, 1.1], [2.60, 0, 0, .7],
          [3.00, 0, 0, 1], [3.25, 0, 0, 1]], t);
        look(t, matrix, gazeX, gazeY, opening);
      };
    }
    function cart(art) {
      const body = part(art, 'body');
      const trolley = part(art, 'cart');
      const box = part(art, 'box');
      const hands = [part(art, 'far-hand'), part(art, 'near-hand')];
      const speed = part(art, 'speed');
      const bump = part(art, 'bump');
      const arms = [heldArm(art, 'far-arm'), heldArm(art, 'near-arm')];
      const grips = [[205, 126], [212, 139]];
      const look = redEye(art, [2.28]);
      const release = .78;
      const stop = 1.30;
      const caught = 2.02;
      // Crouch, shove, coast out with an ease-out, then roll back into the hands.
      const roll = t => {
        if (t < .62) return sample([[0, 0], [.15, 0], [.50, -6], [.62, -4]], t)[0];
        if (t < release) return linear([[.62, -4], [release, 10]], t);
        if (t < stop) {
          const u = pulse(t, release, stop - release);
          return 10 + 18 * (1 - (1 - u) ** 2);
        }
        return sample([[stop, 28], [1.48, 28], [caught, 0], [2.10, -3], [2.24, 0]], t)[0];
      };
      return t => {
        const cx = roll(t);
        const [lift] = sample([[0, 0], [.62, 0], [release, -3], [1.0, 0]], t);
        place(trolley, [255, 168], cx, 0, lift);
        const [by, spin] = sample([[0, 0, 0], [.80, 0, 0], [.90, -9, -8], [1.00, 0, 0], [1.06, -3, 3],
          [1.12, 0, 0], [caught, 0, 0], [2.08, -4, -4], [2.16, 0, 0]], t);
        place(box, [240, 143], 0, by, spin);
        const [height, lean] = sample([[0, 1, 0], [.15, 1, 0], [.50, .93, -5], [.62, .93, -5],
          [release, 1.03, 8], [1.0, 1, 4], [stop, 1, 0], [1.48, 1, 0], [1.90, 1, 2], [2.04, .97, -3],
          [2.24, 1, 0]], t);
        const matrix = groundBody(body, height, lean);
        const reach = t < release || t >= caught ? cx
          : sample([[release, 10], [1.2, 3], [1.8, 3], [caught, 0]], t)[0];
        const [rise] = sample([[0, 0], [.62, 0], [release, -2], [1.2, 0]], t);
        hands.forEach((node, i) => {
          transform(node, translate(reach, rise));
          arms[i]([grips[i][0] + reach, grips[i][1] + rise], matrix);
        });
        const zoom = flash(t, release, .5);
        place(speed, [0, 0], 206 + cx, 140, 0, .8 + .2 * zoom);
        opacity(speed, zoom * .9);
        const knock = pulse(t, caught, .26);
        place(bump, [0, 0], 210, 150, 0, .7 + .5 * knock);
        opacity(bump, t < caught ? 0 : (1 - knock) * .9);
        const [opening] = sample([[0, 1], [.50, .7], [.62, .7], [.80, 1.25], [stop, 1.1], [1.5, 1],
          [caught, .8], [2.2, 1]], t);
        look(t, matrix, 1 + cx / 28 * 4, cx > 0 ? 1 : 0, opening);
      };
    }
    function towelb(art) {
      const body = part(art, 'body');
      const held = part(art, 'held-towel');
      const marks = part(art, 'marks');
      const sigh = part(art, 'sigh');
      const nearArm = heldArm(art, 'near-arm');
      const look = redEye(art, [2.15, 2.4]);
      const grip = [204, 121];
      // Each drop: where it sits, when it pops, when the towel wipes it (null for the last one).
      const drops = [[163, 75, .15, .60], [156, 78, .95, 1.30], [169, 73, .98, 1.45], [161, 72, 1.85, null]]
        .map(([x, y, at, gone], i) => ({ node: part(art, `drop-${i}`), x, y, at, gone, size: i === 3 ? 1.25 : 1 }));
      const wipe = [[0, 0, 0, 0], [.40, 0, 0, 0], [.55, -16, -17, -14], [.68, -6, -9, -5], [.82, 0, 0, 0],
        [1.15, 0, 0, 0], [1.28, -16, -17, -14], [1.36, -5, -8, -4], [1.45, -16, -17, -14], [1.56, 0, 0, 0],
        [1.86, 0, 0, 0], [1.92, 1, -2, 2], [2.00, 0, 0, 0]];
      return t => {
        const [height] = sample([[0, 1], [2.45, 1], [2.60, .955], [2.90, .97], [3.15, 1]], t);
        const matrix = groundBody(body, height, 0);
        const [dx, dy, angle] = sample(wipe, t);
        place(held, grip, dx, dy, angle);
        nearArm([grip[0] + dx, grip[1] + dy], matrix);
        for (const { node, x, y, at, gone, size } of drops) {
          const slide = gone === null ? ease(pulse(t, 2.5, .5)) : 0;
          const [px, py] = point(matrix, [x, y + slide * 9]);
          const scale = pop(t, at) * (gone === null ? 1 : 1 - pulse(t, gone, .08));
          place(node, [0, 0], px, py, 0, Math.max(.01, scale * size));
          opacity(node, scale > .01 ? 1 - slide : 0);
        }
        opacity(marks, t < .12 ? 1 - pulse(t, 0, .12) : pulse(t, 3.05, .2));
        const puff = pulse(t, 2.5, .55);
        place(sigh, [0, 0], 208 + puff * 6, 106 - puff * 3, -8, .75 + .25 * puff);
        opacity(sigh, flash(t, 2.5, .55) * .9);
        const [gazeX, gazeY, opening] = sample([[0, 0, 0, 1], [.15, 1, -3, 1.1], [.40, 1, -4, 1],
          [.55, -2, -2, .5], [.82, 0, 0, 1], [.95, 1, -4, 1.25], [1.15, 0, -4, 1.1], [1.30, -2, -2, .5],
          [1.56, 0, 0, 1], [1.85, 1, -4, 1.2], [2.10, 1, -4.2, 1], [2.50, 0, -2, .7], [2.90, 0, 0, .8],
          [3.20, 0, 0, 1]], t);
        look(t, matrix, gazeX, gazeY, opening);
      };
    }
    function conduct(art) {
      const body = part(art, 'body');
      const held = part(art, 'held-baton');
      const beamed = part(art, 'note');
      const ticks = part(art, 'ticks');
      const leftHand = part(art, 'left-hand');
      const burst = part(art, 'burst');
      const notes = [0, 1, 2, 3, 4, 5].map(i => part(art, `note-${i}`));
      const leftArm = heldArm(art, 'left-arm');
      const rightArm = heldArm(art, 'right-arm');
      const look = redEye(art, [99]);
      const grip = [218, 122];
      const beats = [.35, .78, 1.12, 1.40, 1.62, 1.80, 1.95];
      const finale = 2.12;
      // Each beat swings wider and comes sooner; the finale points up, wobbles, then bows.
      const swing = [[0, 0, 0, 0], [.20, 0, 0, 0],
        ...beats.map((at, k) => [at, (k % 2 ? -1 : 1) * (14 + k * 4.5), 0, k % 2 ? -2 : 2]),
        [2.04, 12, 0, 3], [finale, -22, 4, -9], [2.30, -14, 2, -6], [2.62, -6, 0, -2], [2.90, 18, 0, 8],
        [3.20, 0, 0, 0]];
      const beatFlash = t => Math.max(0, ...beats.map(at => flash(t, at - .06, .2)));
      return t => {
        const [angle, dx, dy] = sample(swing, t);
        place(held, grip, dx, dy, angle);
        const tip = transformPoint(233, 91, ...grip, dx, dy, angle);
        const wobble = t > finale ? 6 * Math.exp(-(t - finale) * 5) * Math.sin((t - finale) * 18) : 0;
        const groove = t < finale ? angle * .1 * clamp(t / 1.9, 0, 1) : 0;
        const [height] = sample([[0, 1], [2.62, 1], [2.80, .9], [2.98, .9], [3.20, 1]], t);
        const matrix = groundBody(body, height - .02 * beatFlash(t), groove + wobble);
        rightArm([grip[0] + dx, grip[1] + dy], matrix);
        const bob = -6 * beatFlash(t) - (t > finale ? 8 * flash(t, finale, .4) : 0);
        transform(leftHand, translate(0, bob));
        leftArm([61, 126 + bob], matrix);
        opacity(ticks, t < .2 ? 1 : t > 2.9 ? pulse(t, 2.9, .2) : .25 + .75 * beatFlash(t));
        notes.forEach((node, i) => {
          if (t >= finale) {
            const u = pulse(t, finale, .55);
            const heading = (-160 + i * 28) * Math.PI / 180;
            const [a, bx, by] = sample(swing, finale);
            const [ox, oy] = transformPoint(233, 91, ...grip, bx, by, a);
            const out = 8 + 44 * (1 - (1 - u) ** 2);
            place(node, [0, 0], ox + Math.cos(heading) * out, oy + Math.sin(heading) * out * .9, (i - 2.5) * 30 * u, 1.1 + .3 * u);
            opacity(node, 1 - pulse(t, finale + .3, .3));
          } else if (i < 4 && t >= beats[i]) {
            const u = pulse(t, beats[i], .62);
            const [a, bx, by] = sample(swing, beats[i]);
            const [ox, oy] = transformPoint(233, 91, ...grip, bx, by, a);
            place(node, [0, 0], ox + (i % 2 ? -14 : 6) * u, oy - 6 - 30 * u, (i % 2 ? -15 : 15) * u, 1.2);
            opacity(node, Math.min(1, u * 6) * (1 - pulse(t, beats[i] + .4, .22)));
          } else opacity(node, 0);
        });
        const late = Math.max(0, ...beats.slice(4).map(at => flash(t, at, .16)));
        const big = flash(t, finale, .3);
        place(beamed, [247, 70], 0, 0, 0, 1 + .18 * late + .35 * big);
        const boom = pulse(t, finale, .35);
        place(burst, [0, 0], tip[0], tip[1], 0, .7 + .6 * boom);
        opacity(burst, t < finale ? 0 : (1 - boom) * .95);
        const [opening] = sample([[0, 1], [1.0, 1.1], [1.8, 1.2], [finale, 1.32], [2.30, .9], [2.62, 1],
          [2.75, .35], [2.98, .4], [3.15, 1]], t);
        const bowing = t > 2.62 && t < 3.1;
        look(t, matrix, bowing ? 0 : (tip[0] - 150) / 12, bowing ? 4 : (tip[1] - 104) / 12, opening);
      };
    }
    return { racket, compare, sources, cart, towelb, conduct };
  }

  function createMistgreyActions() {
    const part = (art, name) => art.querySelector(`[data-part="${name}"]`);
    const baseline = 176;
    const eyeCentre = [140, 104];
    const translate = (x, y) => x || y ? `translate(${format(x)} ${format(y)})` : '';
    const transformMatrix = (node, values) =>
      transform(node, `matrix(${values.map(format).join(' ')})`);

    function groundMatrix(width, height, lean) {
      const shear = lean / (63.5 - baseline);
      return [width, 0, shear, height, 140 * (1 - width) - baseline * shear, baseline * (1 - height)];
    }

    function point([a, b, c, d, e, f], [x, y]) {
      return [a * x + c * y + e, b * x + d * y + f];
    }

    function eyeRig(art, blinks) {
      const { x, y, width, height } = localEyeBox(art);
      const wrapper = part(art, 'eye');
      const pupil = part(art, 'pupil');
      const cx = pupil.hasAttribute('cx') ? Number(pupil.getAttribute('cx'))
        : Number(pupil.getAttribute('x')) + Number(pupil.getAttribute('width')) / 2;
      const cy = pupil.hasAttribute('cy') ? Number(pupil.getAttribute('cy'))
        : Number(pupil.getAttribute('y')) + Number(pupil.getAttribute('height')) / 2;
      const eye = {
        blinks,
        clip: part(art, 'eyelid'),
        closed: part(art, 'eye-closed'),
        left: x - .8, right: x + width + .8, mid: x + width / 2,
        yTop: y - 1, yBottom: y + height + 1, yLid: y + height * .51, yBend: y + height * .85,
        lastBlink: 0,
      };
      return (t, offset, gazeX, gazeY, size = 1) => {
        transform(wrapper, translate(...offset));
        const move = translate(gazeX / 8.9, gazeY / 8.9);
        const resize = size === 1 ? '' : `translate(${cx} ${cy}) scale(${size}) translate(${-cx} ${-cy})`;
        transform(pupil, [move, resize].filter(Boolean).join(' '));
        drawEye(eye, t);
      };
    }

    function eyeOffset(matrix) {
      return point(matrix, eyeCentre).map((coordinate, i) => coordinate - eyeCentre[i]);
    }

    function quadratic(start, control, end) {
      return [start, start.map((value, i) => mix(value, control[i], 2 / 3)),
        end.map((value, i) => mix(value, control[i], 2 / 3)), end];
    }

    function place(node, [x, y], dx, dy, angle = 0, sx = 1, sy = sx) {
      const moving = dx || dy || angle || sx !== 1 || sy !== 1;
      transform(node, moving
        ? `translate(${format(x + dx)} ${format(y + dy)}) rotate(${format(angle)}) scale(${format(sx)} ${format(sy)}) translate(${-x} ${-y})`
        : '');
    }

    function opacity(node, value) {
      node.setAttribute('opacity', format(clamp(value, 0, 1)));
    }

    function expressiveEye(art, blinks) {
      const look = eyeRig(art, blinks);
      const eye = part(art, 'eye');
      const { x, y, width, height } = localEyeBox(art);
      const centre = [x + width / 2, y + height / 2];
      return (t, matrix, gazeX, gazeY, opening = 1) => {
        const offset = eyeOffset(matrix);
        look(t, offset, gazeX, gazeY);
        place(eye, centre, ...offset, 0, 1, opening);
      };
    }

    function heldArm(art, name) {
      const outline = part(art, name);
      const coordinates = outline.getAttribute('data-arm-spine').match(/-?\d+(?:\.\d+)?/g).map(Number);
      const rest = [0, 2, 4, 6].map(index => coordinates.slice(index, index + 2));
      const bend = articulatedArm(outline, rest);
      return (grip, matrix) => {
        const shoulder = point(matrix, rest[0]);
        const wrist = rest[3];
        const shoulderShift = shoulder.map((value, i) => value - rest[0][i]);
        const wristShift = grip.map((value, i) => value - wrist[i]);
        if (Math.hypot(...shoulderShift, ...wristShift) < .015) {
          bend(null);
          return;
        }
        const control = (index, influence) => rest[index].map((value, i) =>
          value + mix(shoulderShift[i], wristShift[i], influence));
        bend([shoulder, control(1, .28), control(2, .74), grip]);
      };
    }

    function groundBody(node, height, lean) {
      const matrix = groundMatrix(1, height, lean);
      if (height === 1 && lean === 0) transform(node, '');
      else transformMatrix(node, matrix);
      return matrix;
    }

    // Mist-grey pupils are drawn in artboard units rather than inside the 8.9x eye group.
    function mistEye(art, blinks) {
      const look = expressiveEye(art, blinks);
      // Keep the pupil readable inside the eye white when the lid squints.
      return (t, matrix, gazeX, gazeY, opening = 1) => {
        const reach = 4.2 * Math.min(1, opening);
        look(t, matrix, clamp(gazeX, -6, 6) * 8.9, clamp(gazeY, -reach, reach) * 8.9, opening);
      };
    }

    const pulse = (t, start, length) => clamp((t - start) / length, 0, 1);
    const flash = (t, start, length) => {
      const u = pulse(t, start, length);
      return t < start ? 0 : Math.sin(Math.PI * u);
    };

    // Rewrite an absolute path through a point function; arc radii and flags stay as drawn.
    function mapPath(d, fn) {
      return d.replace(/([MLQCAZ])([^MLQCAZ]*)/gi, (_, command, body) => {
        const values = (body.match(/-?\d*\.?\d+(?:e-?\d+)?/gi) || []).map(Number);
        if (command.toUpperCase() === 'A') {
          const out = [];
          for (let i = 0; i + 6 < values.length; i += 7) {
            const [x, y] = fn(values[i + 5], values[i + 6]);
            out.push(...values.slice(i, i + 5), x, y);
          }
          return command + out.map(format).join(' ');
        }
        const out = [];
        for (let i = 0; i + 1 < values.length; i += 2) out.push(...fn(values[i], values[i + 1]));
        return command + out.map(format).join(' ');
      });
    }

    // Bristles curl around the binding: the tip turns most, the base stays on the handle.
    function bendable(group, pivot, tip) {
      const nodes = [...group.querySelectorAll('path')].map(node => ({ node, d: node.getAttribute('d') }));
      const axis = [tip[0] - pivot[0], tip[1] - pivot[1]];
      const length = Math.hypot(...axis);
      const unit = axis.map(v => v / length);
      let last = 0;
      return (degrees, splay = 0) => {
        if (Math.abs(degrees) < .05 && Math.abs(splay) < .005) degrees = 0;
        if (degrees === last && !splay) return;
        last = degrees;
        for (const { node, d } of nodes) {
          if (!degrees && !splay) { node.setAttribute('d', d); continue; }
          node.setAttribute('d', mapPath(d, (x, y) => {
            const vx = x - pivot[0], vy = y - pivot[1];
            const along = clamp((vx * unit[0] + vy * unit[1]) / length, 0, 1.2);
            const across = -vx * unit[1] + vy * unit[0];
            const turn = degrees * Math.PI / 180 * along ** 1.6;
            const wide = 1 + splay * along;
            const px = vx + (-unit[1]) * across * (wide - 1);
            const py = vy + unit[0] * across * (wide - 1);
            return [pivot[0] + px * Math.cos(turn) - py * Math.sin(turn),
              pivot[1] + px * Math.sin(turn) + py * Math.cos(turn)];
          }));
        }
      };
    }

    function luggage(art) {
      const body = part(art, 'body');
      const cap = part(art, 'cap');
      const held = part(art, 'held-suitcase');
      const farHand = part(art, 'far-hand');
      const sweat = part(art, 'sweat');
      const thud = part(art, 'thud');
      const phew = part(art, 'phew');
      const nearArm = heldArm(art, 'near-arm');
      const farArm = heldArm(art, 'far-arm');
      const look = mistEye(art, [2.02]);
      const grip = [204, 133];
      const capAnchor = [150, 82];
      const bag = [[0, 0, 0, 0], [.22, 0, 0, 0], [.40, 0, -3, -2], [.50, 0, -3.5, -2],
        [.58, 2, 3.5, 13], [.64, 1.5, 3, 10], [.70, 2, 3.4, 11.5], [.76, 1.5, 3, 10], [.82, 2, 3.4, 11.5],
        [.90, 1.5, 3, 10], [1.08, -1, -11, -7], [1.24, 0, 2, 2.5], [1.36, 0, -1, -.8], [1.50, 0, 0, 0]];
      const pose = [[0, 1, 0], [.22, 1, 0], [.40, .975, -2], [.50, .975, -2.4],
        [.60, .915, 13], [.66, .93, 11.5], [.72, .92, 12.6], [.78, .93, 11.5], [.84, .92, 12.6],
        [.92, .935, 10], [1.10, 1.06, -4], [1.28, .982, 1.4], [1.44, 1.01, -.5], [1.62, 1, 0]];
      // The cap follows the head, then lifts off on the heave and lands late.
      const capLag = [[0, 0, 0, 0], [.58, 0, 0, 0], [.64, 1.5, 2, 6], [1.04, .5, 1, 3],
        [1.16, -1, -9, -9], [1.40, -1.5, -12, -13], [1.56, 0, 1.6, 3.5], [1.68, 0, -.8, -1.2],
        [1.80, 0, 0, 0]];
      const flail = [[0, 0, 0], [.54, 0, 0], [.62, -4, -13], [.70, -2, -10], [.78, -4, -13],
        [.86, -2, -10], [.96, -1, -7], [1.14, 3, -4], [1.40, 0, 0]];
      return t => {
        const [dx, dy, tilt] = sample(bag, t);
        const [height, lean] = sample(pose, t);
        const matrix = groundBody(body, height, lean);
        const [hx, hy] = point(matrix, capAnchor);
        const [cx, cy, ca] = sample(capLag, t);
        place(cap, capAnchor, hx - capAnchor[0] + cx, hy - capAnchor[1] + cy, lean * .32 + ca);
        place(held, grip, dx, dy, tilt);
        nearArm([grip[0] + dx, grip[1] + dy], matrix);
        const [fx, fy] = sample(flail, t);
        transform(farHand, translate(fx, fy));
        farArm([73 + fx, 138 + fy], matrix);
        const drop = pulse(t, .64, .62);
        place(sweat, [0, 0], 100 + lean * .8, 88 + drop * 12, -8, 1.15 + .3 * Math.min(1, drop * 4));
        opacity(sweat, t < .62 ? 0 : 1 - ease(clamp((drop - .55) / .45, 0, 1)));
        const hit = pulse(t, .58, .26);
        place(thud, [0, 0], 207, 176, 0, .8 + .4 * hit);
        opacity(thud, t < .58 ? 0 : (1 - hit) * .9);
        const relief = pulse(t, 1.62, .55);
        place(phew, [0, 0], 210 + relief * 7, 114 - relief * 4, -10, .7 + .3 * relief);
        opacity(phew, flash(t, 1.62, .55) * .9);
        const [gazeX, gazeY, opening] = sample([[0, 0, 0, 1], [.40, 1, 2, 1], [.60, 3, 7, 1.28],
          [.68, 3, 6, .62], [.92, 2, 4, .58], [1.10, 1, -5, 1.22], [1.34, 0, -2, 1.08],
          [1.66, 1, 0, .8], [1.90, 0, 0, 1]], t);
        look(t, matrix, gazeX, gazeY, opening);
      };
    }
    function timer(art) {
      const body = part(art, 'body');
      const glass = part(art, 'hourglass');
      const level = part(art, 'sand-level');
      const pile = part(art, 'sand-bottom');
      const stream = part(art, 'stream');
      const ding = part(art, 'ding');
      const wait = part(art, 'wait');
      const hands = ['left', 'right'].map((side, i) => ({
        node: part(art, `${side}-hand`), bend: heldArm(art, `${side}-arm`),
        rest: [i ? 160 : 120, 162], sign: i ? 1 : -1,
      }));
      const look = mistEye(art, [1.04, 2.22]);
      const centre = [140, 143];
      const launch = 1.34;
      const catchAt = 1.84;
      return t => {
        const flying = t >= launch && t < catchAt;
        const u = flying ? (t - launch) / (catchAt - launch) : 0;
        const [rest, dip] = sample([[0, 0, 0], [1.10, 0, 0], [1.26, 0, 5], [launch, 0, -3],
          [catchAt, 0, 0], [1.90, 0, 4], [2.04, 0, -1.5], [2.18, 0, 0]], t);
        const lift = flying ? -40 * 4 * u * (1 - u) : dip;
        const spin = flying ? 180 * ease(u) : 0;
        place(glass, centre, rest, lift, spin);
        // Sand drains, then the flip turns the full bottom into a full top.
        const drained = t < catchAt ? ease(pulse(t, .22, .82)) : 0;
        level.setAttribute('y', format(126 + 17.5 * drained));
        place(pile, [140, 160], 0, 0, 0, 1 + .15 * drained, 1 + 2.3 * drained);
        const flowing = t < 1.02 ? 1 : t > 1.96 ? pulse(t, 1.96, .14) : 0;
        opacity(stream, flowing);
        const [height] = sample([[0, 1], [.22, 1], [.90, .985], [1.10, .99], [1.28, .95],
          [1.44, 1.05], [1.70, 1.01], [catchAt, .94], [1.98, 1.025], [2.16, .995], [2.32, 1]], t);
        const matrix = groundBody(body, height, 0);
        const [reachX, reachY] = sample([[0, 0, 0], [1.10, 0, 0], [1.26, 0, 5], [1.38, -2, -14],
          [1.54, 7, -8], [1.74, 2, -2], [catchAt, 0, 0], [1.90, 0, 4], [2.04, 0, -1.5], [2.18, 0, 0]], t);
        for (const { node, bend, rest: [x, y], sign } of hands) {
          const shift = [-reachX * sign, reachY];
          transform(node, translate(...shift));
          bend([x + shift[0], y + shift[1]], matrix);
        }
        opacity(wait, t > .52 && t < 1.02 ? .85 : 0);
        for (const [i, dot] of [...wait.children].entries()) {
          const bob = Math.sin((t - .52) * 14 - i * 1.3);
          dot.setAttribute('transform', `translate(0 ${format(Math.min(0, bob) * 2.5)})`);
        }
        place(wait, [0, 0], 178, 82, 0);
        const pop = pulse(t, catchAt, .3);
        place(ding, [0, 0], 140, 141, 0, .75 + .4 * pop);
        opacity(ding, t < catchAt ? 0 : (1 - pop) * .9);
        const [gazeX, gazeY, opening] = sample([[0, 0, 0, 1], [.24, 0, 2, 1], [.70, 0, 4.5, .9],
          [1.02, 0, 6, .82], [1.12, 0, 4, 1.24], [1.30, 0, 3, 1], [1.50, 0, -9, 1.3],
          [1.70, 0, -6, 1.2], [catchAt, 0, 1, .7], [2.02, 0, 0, .78], [2.40, 0, 0, 1]], t);
        look(t, matrix, gazeX, gazeY, opening);
      };
    }
    function trend(art) {
      const body = part(art, 'body');
      const monitor = part(art, 'held-monitor');
      const line = part(art, 'line');
      const dot = part(art, 'dot');
      const puzzled = part(art, 'puzzled');
      const ping = part(art, 'ping');
      const phew = part(art, 'phew');
      const leftArm = heldArm(art, 'left-arm');
      const rightArm = heldArm(art, 'right-arm');
      const look = mistEye(art, [2.48]);
      const original = line.getAttribute('d');
      const points = [[119, 156], [130, 150], [141, 153], [153, 144], [165, 141]];
      const total = line.getTotalLength();
      const centre = [140, 147];
      return t => {
        const [lastY] = sample([[0, 141], [1.14, 141], [1.26, 153], [1.62, 153], [1.74, 132],
          [1.90, 138.5], [2.28, 138.5], [2.62, 141]], t);
        const end = [165, lastY];
        const d = lastY === 141 ? original : `M${[...points.slice(0, 4), end].map(p => p.map(format).join(' ')).join(' L')}`;
        if (line.getAttribute('d') !== d) line.setAttribute('d', d);
        const erase = pulse(t, .20, .16);
        const draw = ease(pulse(t, .40, .55));
        const shown = t < .20 ? 1 : t < .40 ? 1 - ease(erase) : draw;
        if (shown >= 1) {
          line.removeAttribute('stroke-dasharray');
          line.removeAttribute('stroke-dashoffset');
        } else {
          line.setAttribute('stroke-dasharray', `${format(total)} ${format(total)}`);
          line.setAttribute('stroke-dashoffset', format(total * (1 - shown)));
        }
        const tip = shown >= 1 ? end : (() => {
          const at = line.getPointAtLength(total * shown);
          return [at.x, at.y];
        })();
        const popAmount = flash(t, .95, .22) + flash(t, 1.74, .24) * .8;
        const dotSize = t < .40 ? 1 - ease(erase) * .9 : 1 + .55 * popAmount;
        place(dot, [165, 141], tip[0] - 165, tip[1] - 141, 0, Math.max(.1, dotSize));
        const [lift, tilt, zoom, height] = sample([[0, 0, 0, 1, 1], [1.20, 0, 0, 1, 1],
          [1.34, -5, -2.5, 1.1, .965], [1.44, -5, 2, 1.1, .965], [1.54, -5, -2, 1.1, .965],
          [1.64, -5, 0, 1.1, .965], [1.80, -2, 0, 1.03, 1.0], [1.98, 2, 0, .99, 1.035],
          [2.20, 0, 0, 1, .995], [2.40, 0, 0, 1, 1]], t);
        const matrix = groundBody(body, height, 0);
        place(monitor, centre, 0, lift, tilt, zoom);
        leftArm(transformPoint(106, 153, ...centre, 0, lift, tilt, zoom, zoom), matrix);
        rightArm(transformPoint(174, 153, ...centre, 0, lift, tilt, zoom, zoom), matrix);
        const doubt = flash(t, 1.24, .46);
        place(puzzled, [0, 0], 190, 80 - doubt * 3, 8, .7 + .3 * doubt);
        opacity(puzzled, doubt);
        const sparkle = pulse(t, 1.74, .3);
        const [sx, sy] = transformPoint(...end, ...centre, 0, lift, tilt, zoom, zoom);
        place(ping, [0, 0], sx, sy - 4, 0, .6 + .5 * sparkle);
        opacity(ping, t < 1.74 ? (t > .95 && t < 1.2 ? (1 - pulse(t, .95, .25)) * .85 : 0) : (1 - sparkle) * .9);
        if (t > .95 && t < 1.2) place(ping, [0, 0], 165, 137, 0, .6 + .5 * pulse(t, .95, .25));
        const relief = pulse(t, 1.96, .5);
        place(phew, [0, 0], 204 + 6 * relief, 90 - 3 * relief, -8, .75 + .25 * relief);
        opacity(phew, flash(t, 1.96, .5) * .85);
        const scan = clamp((tip[0] - 119) / 46, 0, 1);
        const [gazeX, gazeY, opening] = t < 1.0
          ? [mix(-5, 5, t < .40 ? 0 : scan), 4, t < .40 ? 1 : .95]
          : sample([[1.0, 5, 4, .95], [1.14, 4, 3, 1], [1.26, 5, 1.5, 1.32], [1.44, 5, 1, 1.12],
            [1.62, 5, 1, 1.1], [1.76, 5, -2, 1.3], [1.98, 2, 1, .74], [2.30, 0, 0, .9], [2.64, 0, 0, 1]], t);
        look(t, matrix, gazeX, gazeY, opening);
      };
    }
    function moon(art) {
      const body = part(art, 'body');
      const moonGroup = part(art, 'held-moon');
      const star = part(art, 'star');
      const sleepy = part(art, 'sleepy');
      const twinkle = part(art, 'twinkle');
      const leftArm = heldArm(art, 'left-arm');
      const rightArm = heldArm(art, 'right-arm');
      const look = mistEye(art, [2.42]);
      const centre = [140, 147];
      const starHome = [174, 126];
      const hold = [[0, 0, 0], [.22, 0, 0], [.40, 4, 0], [.74, -9, 2], [.98, -10, 8],
        [1.22, -10, -6], [1.46, -10, 5], [1.66, -10, 0], [1.80, -10, 0], [2.10, 2.5, 0],
        [2.24, -1, 0], [2.38, 0, 0]];
      return t => {
        const [dy, rock] = sample(hold, t);
        const [height] = sample([[0, 1], [.22, 1], [.40, .965], [.74, 1.045], [1.66, 1.04],
          [2.10, .982], [2.26, 1.006], [2.40, 1]], t);
        const matrix = groundBody(body, height, 0);
        place(moonGroup, centre, 0, dy, rock);
        leftArm(transformPoint(120, 150, ...centre, 0, dy, rock), matrix);
        rightArm(transformPoint(160, 150, ...centre, 0, dy, rock), matrix);
        const [lagY, lagRock] = sample(hold, Math.max(0, t - .09));
        const home = transformPoint(...starHome, ...centre, 0, lagY, lagRock);
        const twinkleA = flash(t, .98, .2);
        const twinkleB = flash(t, 1.52, .26);
        const spark = twinkleA * .7 + twinkleB;
        place(star, starHome, home[0] - starHome[0] + twinkleB * 3, home[1] - starHome[1] - twinkleB * 4,
          spark * 40, 1 + .5 * spark);
        place(twinkle, [0, 0], home[0] + twinkleB * 3, home[1] - twinkleB * 4, 0, .6 + .7 * spark);
        opacity(twinkle, spark * .9);
        const doze = flash(t, 1.02, .58);
        place(sleepy, [0, 0], 188 + doze * 4, 74 - doze * 9, -6, .7 + .3 * doze);
        opacity(sleepy, t < 1.56 ? doze : 0);
        const [gazeX, gazeY, opening] = sample([[0, 0, 0, 1], [.40, 0, 3, 1], [.74, 0, -4, .68],
          [1.00, 0, -2, .62], [1.20, 0, 0, .36], [1.48, 0, 1, .3], [1.58, 2, -4, 1.34],
          [1.76, 3, -5, 1.18], [2.10, 0, 1, .92], [2.40, 0, 0, 1]], t);
        look(t, matrix, gazeX, gazeY, opening);
      };
    }
    function broom(art) {
      const body = part(art, 'body');
      const held = part(art, 'held-broom');
      const farHand = part(art, 'far-hand');
      const dust = part(art, 'dust');
      const ball = part(art, 'dust-ball');
      const alarm = part(art, 'alarm');
      const whoosh = part(art, 'whoosh');
      const nearArm = heldArm(art, 'near-arm');
      const farArm = heldArm(art, 'far-arm');
      const look = mistEye(art, [3.28]);
      const grip = [91, 138];
      const bend = bendable(part(art, 'bristles'), [82, 155], [60, 172]);
      const tipX = time => {
        const [x, , angle] = sample(sweep, Math.max(0, time));
        return transformPoint(60, 172, ...grip, x, 0, angle)[0];
      };
      // Two unhurried floor strokes, then one firm sweep that sends the dust ball away.
      const sweep = [[0, 0, 0, 0], [.20, 0, 0, 0], [.72, 10, -2, -7], [1.26, -8, 0, 6],
        [1.70, 0, 0, 0], [2.10, 0, 0, 0], [2.42, 12, -5, -9], [2.50, 12, -5, -10],
        [2.72, -14, -2, 16], [3.00, 2, 0, -2], [3.25, 0, 0, 0]];
      const radius = 9;
      const restY = 176 - radius;
      const launch = 2.62;
      return t => {
        const [dx, dy, tilt] = sample(sweep, t);
        const [height, lean] = sample([[0, 1, 0], [.20, 1, 0], [.72, .99, -2], [1.26, .99, 2],
          [1.60, 1, 0], [1.72, 1.035, 5], [1.98, 1.01, 2], [2.48, .97, 4], [2.74, 1.02, -5],
          [3.00, .995, 1], [3.25, 1, 0]], t);
        const matrix = groundBody(body, height, lean);
        place(held, grip, dx, dy, tilt);
        nearArm([grip[0] + dx, grip[1] + dy], matrix);
        // Drag: the tip trails the broom's recent motion, then whips past and settles.
        const drag = (tipX(t - .03) - tipX(t - .11)) / .08;
        const settle = t > 2.72 ? -10 * Math.exp(-(t - 2.72) * 6) * Math.cos((t - 2.72) * 16) : 0;
        const scrub = t > .20 && t < 1.70 ? Math.abs(Math.sin((t - .20) * 5.8)) * .1 : 0;
        bend(clamp(drag * .55 + settle, -32, 32), scrub);
        const [fx, fy] = sample([[0, 0, 0], [1.60, 0, 0], [1.72, 2, -9], [1.98, 0, -2],
          [2.74, 5, -7], [3.00, 0, 0]], t);
        transform(farHand, translate(fx, fy));
        farArm([210 + fx, 146 + fy], matrix);
        let bx;
        let by = restY;
        let scale = 1;
        if (t < launch) {
          [bx] = sample([[1.00, 66], [1.40, 30], [1.55, 30], [1.95, 78], [2.03, 72], [2.10, 74], [launch, 74]], t);
          scale = ease(pulse(t, 1.00, .12));
        } else {
          const u = pulse(t, launch, .45);
          bx = mix(74, -30, u);
          by = restY - 56 * Math.sin(Math.PI * Math.min(u, .8) / 1.6);
          scale = 1 - .3 * u;
        }
        const roll = (bx - 66) / radius * 57.3;
        place(ball, [0, 0], bx, by, roll + (t >= launch ? (t - launch) * 900 : 0), scale);
        opacity(ball, t < 1.00 || t > launch + .45 ? 0 : 1);
        const scared = flash(t, 1.62, .4);
        place(alarm, [0, 0], 96, 70 - scared * 4, -10, 1.1 + .5 * scared);
        opacity(alarm, scared);
        const swish = flash(t, 2.62, .4);
        place(whoosh, [0, 0], 52 - swish * 8, 158, 0, .8 + .3 * swish);
        opacity(whoosh, swish);
        const sweeping = t > .2 && t < 1.7;
        const flicker = sweeping ? .55 + .45 * Math.abs(Math.sin((t - .2) * 5.8)) : 1;
        place(dust, [44, 177], sweeping ? -dx * .4 : 0, 0, 0);
        opacity(dust, flicker);
        const [gazeX, gazeY, opening] = sample([[0, 0, 0, 1], [.20, -2, 4, 1], [1.00, -3, 5, 1],
          [1.25, -6, 6, 1.16], [1.50, -4, 6, 1.1], [1.72, -2, 6, 1.34], [1.98, -2, 5, 1.08],
          [2.46, -3, 5, .66], [2.74, -7, 1, 1.12], [3.00, -4, 0, 1], [3.20, 0, 0, .76],
          [3.50, 0, 0, 1]], t);
        look(t, matrix, gazeX, gazeY, opening);
      };
    }
    function citations(art) {
      const body = part(art, 'body');
      const sheet = part(art, 'held-sheet');
      const heldCheck = part(art, 'held-check');
      const check = part(art, 'check');
      const stamp = part(art, 'stamp');
      const nod = part(art, 'nod');
      const leftArm = heldArm(art, 'left-arm');
      const rightArm = heldArm(art, 'right-arm');
      const look = mistEye(art, [2.1]);
      const grip = [175, 143];
      const sheetGrip = [108, 153];
      const slam = 1.46;
      // One clear story: lift the check, look at the paper, nod, stamp it back.
      const lift = [[0, 0, 0, 0], [.18, 0, 0, 0], [.24, -1, 1, -3], [.44, 13, -22, 20],
        [1.14, 13, -22, 20], [1.30, 14, -29, 28], [1.36, 14, -30, 28], [slam, 0, 0, 0],
        [slam + .12, 0, -2, -3], [1.78, 0, 0, 0]];
      const paper = [[0, 0, 0, 0], [.40, 0, 0, 0], [.56, 3, 1, -5], [1.06, 3, 1, -5],
        [1.20, 0, 0, 0], [slam, 0, 0, 0], [slam + .05, 0, 3, 0], [1.66, 0, 0, 0]];
      return t => {
        const [height] = sample([[0, 1], [.92, 1], [1.00, .95], [1.10, 1.03], [1.20, 1],
          [slam, .955], [1.62, 1.04], [1.80, .995], [1.96, 1]], t);
        const matrix = groundBody(body, height, 0);
        const [dx, dy, tilt] = sample(lift, t);
        place(heldCheck, grip, dx, dy, tilt);
        rightArm([grip[0] + dx, grip[1] + dy], matrix);
        const squash = t >= slam ? flash(t, slam, .16) - .35 * flash(t, slam + .14, .22) : 0;
        place(check, [169, 139], 0, 0, 0, 1 + .2 * squash, 1 - .2 * squash);
        const [sx, sy, stilt] = sample(paper, t);
        place(sheet, sheetGrip, sx, sy, stilt);
        leftArm([sheetGrip[0] + sx, sheetGrip[1] + sy], matrix);
        const yes = flash(t, .96, .4);
        place(nod, [0, 0], 188, 80 - yes * 6, 0, .9 + .5 * yes);
        opacity(nod, yes);
        const burst = pulse(t, slam, .32);
        place(stamp, [0, 0], 169, 139, 0, .7 + .5 * burst);
        opacity(stamp, t < slam ? 0 : (1 - burst) * .9);
        const [gazeX, gazeY, opening] = sample([[0, 0, 0, 1], [.20, 3, 1, 1], [.44, 5, -2, 1.1],
          [.58, -3, 2, 1], [.92, -1, 2, 1], [1.02, 0, 1, .68], [1.14, 2, 0, 1.14],
          [1.34, 4, -2, 1.1], [slam, 4, 3, 1.26], [1.62, 1, 1, .7], [1.92, 0, 0, .82], [2.40, 0, 0, 1]], t);
        look(t, matrix, gazeX, gazeY, opening);
      };
    }
    return { luggage, timer, trend, moon, broom, citations };
  }

  function createHotpinkFanDanceActions() {
    const part = (art, name) => art.querySelector(`[data-part="${name}"]`);
    const baseline = 176;
    const eyeCentre = [140, 104];
    const translate = (x, y) => x || y ? `translate(${format(x)} ${format(y)})` : '';
    const transformMatrix = (node, values) =>
      transform(node, `matrix(${values.map(format).join(' ')})`);

    function groundMatrix(width, height, lean) {
      const shear = lean / (63.5 - baseline);
      return [width, 0, shear, height, 140 * (1 - width) - baseline * shear, baseline * (1 - height)];
    }

    function point([a, b, c, d, e, f], [x, y]) {
      return [a * x + c * y + e, b * x + d * y + f];
    }

    function eyeRig(art, blinks) {
      const { x, y, width, height } = localEyeBox(art);
      const wrapper = part(art, 'eye');
      const pupil = part(art, 'pupil');
      const cx = pupil.hasAttribute('cx') ? Number(pupil.getAttribute('cx'))
        : Number(pupil.getAttribute('x')) + Number(pupil.getAttribute('width')) / 2;
      const cy = pupil.hasAttribute('cy') ? Number(pupil.getAttribute('cy'))
        : Number(pupil.getAttribute('y')) + Number(pupil.getAttribute('height')) / 2;
      const eye = {
        blinks,
        clip: part(art, 'eyelid'),
        closed: part(art, 'eye-closed'),
        left: x - .8, right: x + width + .8, mid: x + width / 2,
        yTop: y - 1, yBottom: y + height + 1, yLid: y + height * .51, yBend: y + height * .85,
        lastBlink: 0,
      };
      return (t, offset, gazeX, gazeY, size = 1) => {
        transform(wrapper, translate(...offset));
        const move = translate(gazeX / 8.9, gazeY / 8.9);
        const resize = size === 1 ? '' : `translate(${cx} ${cy}) scale(${size}) translate(${-cx} ${-cy})`;
        transform(pupil, [move, resize].filter(Boolean).join(' '));
        drawEye(eye, t);
      };
    }

    function eyeOffset(matrix) {
      return point(matrix, eyeCentre).map((coordinate, i) => coordinate - eyeCentre[i]);
    }

    function quadratic(start, control, end) {
      return [start, start.map((value, i) => mix(value, control[i], 2 / 3)),
        end.map((value, i) => mix(value, control[i], 2 / 3)), end];
    }

    function place(node, [x, y], dx, dy, angle = 0, sx = 1, sy = sx) {
      const moving = dx || dy || angle || sx !== 1 || sy !== 1;
      transform(node, moving
        ? `translate(${format(x + dx)} ${format(y + dy)}) rotate(${format(angle)}) scale(${format(sx)} ${format(sy)}) translate(${-x} ${-y})`
        : '');
    }

    function opacity(node, value) {
      node.setAttribute('opacity', format(clamp(value, 0, 1)));
    }

    function expressiveEye(art, blinks) {
      const look = eyeRig(art, blinks);
      const eye = part(art, 'eye');
      const { x, y, width, height } = localEyeBox(art);
      const centre = [x + width / 2, y + height / 2];
      return (t, matrix, gazeX, gazeY, opening = 1) => {
        const offset = eyeOffset(matrix);
        look(t, offset, gazeX, gazeY);
        place(eye, centre, ...offset, 0, 1, opening);
      };
    }

    function heldArm(art, name) {
      const outline = part(art, name);
      const coordinates = outline.getAttribute('data-arm-spine').match(/-?\d+(?:\.\d+)?/g).map(Number);
      const rest = [0, 2, 4, 6].map(index => coordinates.slice(index, index + 2));
      const bend = articulatedArm(outline, rest);
      return (grip, matrix) => {
        const shoulder = point(matrix, rest[0]);
        const wrist = rest[3];
        const shoulderShift = shoulder.map((value, i) => value - rest[0][i]);
        const wristShift = grip.map((value, i) => value - wrist[i]);
        if (Math.hypot(...shoulderShift, ...wristShift) < .015) {
          bend(null);
          return;
        }
        const control = (index, influence) => rest[index].map((value, i) =>
          value + mix(shoulderShift[i], wristShift[i], influence));
        bend([shoulder, control(1, .28), control(2, .74), grip]);
      };
    }

    function groundBody(node, height, lean) {
      const matrix = groundMatrix(1, height, lean);
      if (height === 1 && lean === 0) transform(node, '');
      else transformMatrix(node, matrix);
      return matrix;
    }

    // Hot-pink pupils are drawn in artboard units rather than inside the 8.9x eye group.
    function pinkEye(art, blinks) {
      const look = expressiveEye(art, blinks);
      return (t, matrix, gazeX, gazeY, opening = 1) => {
        const reach = 4.2 * Math.min(1, opening);
        look(t, matrix, clamp(gazeX, -6, 6) * 8.9, clamp(gazeY, -reach, reach) * 8.9, opening);
      };
    }

    const pulse = (t, start, length) => clamp((t - start) / length, 0, 1);
    const flash = (t, start, length) => {
      const u = pulse(t, start, length);
      return t < start ? 0 : Math.sin(Math.PI * u);
    };
    // Fade a continuous motion in and out, so it never starts or stops on a hard key.
    const envelope = (t, start, rise, stop, fall) => ease(pulse(t, start, rise)) * (1 - ease(pulse(t, stop, fall)));

    // Catmull-Rom through the points, written as cubic Beziers.
    function smoothPath(points) {
      let d = `M${format(points[0][0])} ${format(points[0][1])}`;
      for (let i = 0; i < points.length - 1; i += 1) {
        const p0 = points[i - 1] || points[i];
        const p1 = points[i];
        const p2 = points[i + 1];
        const p3 = points[i + 2] || p2;
        const c1 = [p1[0] + (p2[0] - p0[0]) / 6, p1[1] + (p2[1] - p0[1]) / 6];
        const c2 = [p2[0] - (p3[0] - p1[0]) / 6, p2[1] - (p3[1] - p1[1]) / 6];
        d += ` C${[...c1, ...c2, ...p2].map(format).join(' ')}`;
      }
      return d;
    }

    function fan(art) {
      const body = part(art, 'body');
      const held = part(art, 'held-fan');
      const breeze = part(art, 'breeze');
      const gusts = [0, 1, 2].map(i => part(art, `gust-${i}`));
      const nearArm = heldArm(art, 'near-arm');
      const farArm = heldArm(art, 'far-arm');
      const look = pinkEye(art, [2.5]);
      const hand = [210, 136];
      const start = .15;
      const rate = 2.1;
      // A wrist flick: quick out-stroke, softer return, as one continuous wave.
      const stroke = t => {
        const phase = 2 * Math.PI * rate * Math.max(0, t - start);
        return [Math.sin(phase) + .28 * Math.sin(2 * phase), Math.max(0, Math.cos(phase) + .56 * Math.cos(2 * phase)) / 1.56, phase];
      };
      const strokes = Array.from({ length: 6 }, (_, k) => start + (k + .05) / rate);
      return t => {
        const e = envelope(t, start, .35, 2.0, .45);
        const [wave, push, phase] = stroke(t);
        const angle = e * (9 + 14 * wave);
        const dx = e * 2 * wave;
        const dy = -e * 1.5 * wave;
        const [settle] = sample([[0, 1], [2.2, 1], [2.36, 1.025], [2.56, 1]], t);
        const matrix = groundBody(body, settle, e * 1.6 * Math.sin(phase - .7));
        place(held, hand, dx, dy, angle);
        nearArm([hand[0] + dx, hand[1] + dy], matrix);
        farArm([69, 137], matrix);
        place(breeze, [249, 104], e * 4 * push, 0, 0, 1 + .18 * e * push);
        opacity(breeze, 1 - e * (.55 - .55 * push));
        gusts.forEach((node, i) => {
          const born = strokes.filter((s, k) => k % 3 === i && s <= t && t < s + .62 && s < 2.1).at(-1);
          if (born === undefined) { opacity(node, 0); return; }
          const u = pulse(t, born, .62);
          place(node, [0, 0], 250 + 9 + 18 * u, [90, 103, 116][i] + 3 * Math.sin(u * 5), 0, 1.1 + .3 * u);
          opacity(node, Math.sin(Math.PI * u) * .9);
        });
        look(t, matrix, 1, -2 * e, 1 - .45 * e);
      };
    }
    function dance(art) {
      const body = part(art, 'body');
      const held = part(art, 'held-wand');
      const ribbon = part(art, 'ribbon');
      const ticks = part(art, 'ticks');
      const farHand = part(art, 'far-hand');
      const sparkle = part(art, 'sparkle');
      const nearArm = heldArm(art, 'near-arm');
      const farArm = heldArm(art, 'far-arm');
      const look = pinkEye(art, [2.62]);
      const hand = [200, 133];
      const tipLocal = [213, 108];
      const original = ribbon.getAttribute('d');
      const count = 16;
      const total = ribbon.getTotalLength();
      const rest = Array.from({ length: count + 1 }, (_, i) => {
        const at = ribbon.getPointAtLength(total * i / count);
        return [at.x - tipLocal[0], at.y - tipLocal[1]];
      });
      const lengths = rest.slice(1).map((p, i) => Math.hypot(p[0] - rest[i][0], p[1] - rest[i][1]));
      const start = .12;
      const rate = 1.15;
      const env = t => envelope(t, start, .4, 1.9, .45);
      // The tip loops on the open right side: wand swings 2-50 degrees while the hand circles.
      const wand = t => {
        const e = env(t);
        const turn = 2 * Math.PI * rate * Math.max(0, t - start);
        return [e * 8 * Math.cos(turn), e * 6 * Math.sin(turn), e * (16 + 22 * Math.sin(turn)), turn, e];
      };
      const tipAt = t => {
        const [dx, dy, angle] = wand(t);
        return transformPoint(...tipLocal, ...hand, dx, dy, angle);
      };
      // A ribbon on a rope: it trails the tip, keeps its length, and remembers its curl.
      const step = 1 / 120;
      let rope = null;
      function simulate(t) {
        if (!rope || rope.time > t + 1e-9) {
          const tip = tipAt(0);
          const points = rest.map(([x, y]) => [tip[0] + x, tip[1] + y]);
          rope = { time: 0, points, previous: points.map(p => p.slice()) };
        }
        const { points, previous } = rope;
        while (rope.time + step <= t) {
          rope.time += step;
          const tip = tipAt(rope.time);
          for (let i = 1; i <= count; i += 1) {
            const p = points[i];
            const q = previous[i];
            const vx = (p[0] - q[0]) * .975;
            const vy = (p[1] - q[1]) * .975;
            q[0] = p[0];
            q[1] = p[1];
            p[0] += vx + (tip[0] + rest[i][0] - p[0]) * .006;
            p[1] += vy + (tip[1] + rest[i][1] - p[1]) * .006 + 240 * step * step;
          }
          points[0] = [tip[0], tip[1]];
          previous[0] = points[0].slice();
          for (let pass = 0; pass < 4; pass += 1) {
            for (let i = 1; i <= count; i += 1) {
              const a = points[i - 1];
              const b = points[i];
              const vx = b[0] - a[0];
              const vy = b[1] - a[1];
              const d = Math.hypot(vx, vy) || 1e-6;
              const k = (d - lengths[i - 1]) / d;
              if (i === 1) {
                b[0] -= vx * k;
                b[1] -= vy * k;
              } else {
                a[0] += vx * k * .5;
                a[1] += vy * k * .5;
                b[0] -= vx * k * .5;
                b[1] -= vy * k * .5;
              }
            }
          }
          // Near the artboard's right edge the tail is eased back, so it never flattens against it.
          for (let i = 1; i <= count; i += 1) {
            const over = points[i][0] - 258;
            if (over > 0) points[i][0] -= over * over / (over + 14) * .5;
          }
        }
        return points;
      }
      const peaks = Array.from({ length: 3 }, (_, k) => start + (.25 + k) / rate);
      return t => {
        const [dx, dy, angle, turn, e] = wand(t);
        place(held, hand, dx, dy, angle);
        const tip = transformPoint(...tipLocal, ...hand, dx, dy, angle);
        const points = simulate(t);
        if (e < .002) {
          if (ribbon.getAttribute('d') !== original) ribbon.setAttribute('d', original);
        } else {
          const blended = points.map((p, i) => [mix(tip[0] + rest[i][0], p[0], e), mix(tip[1] + rest[i][1], p[1], e)]);
          ribbon.setAttribute('d', smoothPath(blended));
        }
        const bounce = .5 + .5 * Math.cos(2 * turn);
        const matrix = groundBody(body, 1 - e * .035 * bounce, e * 7 * Math.sin(turn - .8));
        nearArm([hand[0] + dx, hand[1] + dy], matrix);
        const fx = -e * 5 * Math.sin(turn);
        const fy = e * (-4 + 4 * Math.cos(turn));
        transform(farHand, translate(fx, fy));
        farArm([74 + fx, 123 + fy], matrix);
        opacity(ticks, 1 - e + e * (.25 + .75 * Math.max(0, Math.sin(2 * turn))));
        const shine = Math.max(0, ...peaks.map(s => flash(t, s, .3)));
        place(sparkle, [0, 0], tip[0] + 4, tip[1] - 6, 0, .6 + .5 * shine);
        opacity(sparkle, shine * .9 * e);
        look(t, matrix, (tip[0] - 170) / 10 * e, (tip[1] - 103) / 10 * e, 1 + e * .1 * Math.sin(2 * turn));
      };
    }
    return { fan, dance };
  }

  const lime = createLimeActions();
  const limegreen = createLimegreenActions();
  const sproutgreen = createSproutgreenActions();
  const freshgreen = createFreshgreenActions();
  const deepleaf = createDeepleafActions();
  const paleyellow = createPaleyellowActions();
  const brightyellow = createBrightyellowActions();
  const palecyan = createPalecyanActions();
  const paleblue = createPaleblueActions();
  const brightblue = createBrightblueActions();
  const hotpink = createHotpinkActions();
  const truered = createTrueredActions();
  const mistgrey = createMistgreyActions();
  const hotpinkfandance = createHotpinkFanDanceActions();
  const actions = {
    'lime-standard': lime.standard,
    'lime-wave': lime.wave,
    'lime-star': lime.star,
    'lime-headphones': lime.headphones,
    'lime-cape': createCapeAction,
    'lime-box': lime.box,
    'limegreen-magnifier': createMagnifierAction,
    'limegreen-reading': limegreen.reading,
    'limegreen-flag': limegreen.flag,
    'limegreen-party': limegreen.party,
    'limegreen-camera': limegreen.camera,
    'limegreen-space': limegreen.space,
    'sproutgreen-painter': sproutgreen.painter,
    'sproutgreen-summer': sproutgreen.summer,
    'sproutgreen-growth': sproutgreen.growth,
    'sproutgreen-trophy': sproutgreen.trophy,
    'sproutgreen-graduate': sproutgreen.graduate,
    'sproutgreen-coffee': sproutgreen.coffee,
    'freshgreen-announce': freshgreen.announce,
    'freshgreen-gift': freshgreen.gift,
    'freshgreen-explorer': freshgreen.explorer,
    'freshgreen-plane': freshgreen.plane,
    'freshgreen-chef': freshgreen.chef,
    'freshgreen-flower': freshgreen.flower,
    'deepleaf-graduate': deepleaf.graduate,
    'deepleaf-telescope': deepleaf.telescope,
    'deepleaf-cheer': deepleaf.cheer,
    'deepleaf-idea': deepleaf.idea,
    'deepleaf-umbrella': deepleaf.umbrella,
    'deepleaf-sleep': deepleaf.sleep,
    'paleyellow-icecream': paleyellow.icecream,
    'paleyellow-kite': createKiteAction,
    'paleyellow-ukulele': paleyellow.ukulele,
    'paleyellow-letter': paleyellow.letter,
    'paleyellow-tray': paleyellow.tray,
    'paleyellow-pinwheel': paleyellow.pinwheel,
    'brightyellow-repair': brightyellow.repair,
    'brightyellow-watering': brightyellow.watering,
    'brightyellow-drum': brightyellow.drum,
    'brightyellow-bubbles': brightyellow.bubbles,
    'brightyellow-bell': brightyellow.bell,
    'brightyellow-blocks': brightyellow.blocks,
    'palecyan-skate': palecyan.skate,
    'palecyan-report': palecyan.report,
    'palecyan-soup': palecyan.soup,
    'palecyan-magic': palecyan.magic,
    'palecyan-puzzle': palecyan.puzzle,
    'palecyan-shell': palecyan.shell,
    'paleblue-stamp': createStampAction,
    'paleblue-paint': paleblue.paint,
    'paleblue-bird': paleblue.bird,
    'paleblue-ski': paleblue.ski,
    'paleblue-row': paleblue.row,
    'paleblue-lantern': paleblue.lantern,
    'brightblue-magnet': brightblue.magnet,
    'brightblue-tape': brightblue.tape,
    'brightblue-top': brightblue.top,
    'brightblue-chick': brightblue.chick,
    'brightblue-globe': brightblue.globe,
    'brightblue-keyboard': brightblue.keyboard,
    'hotpink-answers': hotpink.answers,
    'hotpink-fan': hotpinkfandance.fan,
    'hotpink-mentions': hotpink.mentions,
    'hotpink-bow': createBowAction,
    'hotpink-balloons': hotpink.balloons,
    'hotpink-dance': hotpinkfandance.dance,
    'truered-racket': truered.racket,
    'truered-compare': truered.compare,
    'truered-sources': truered.sources,
    'truered-cart': truered.cart,
    'truered-towel': truered.towelb,
    'truered-conduct': truered.conduct,
    'mistgrey-luggage': mistgrey.luggage,
    'mistgrey-timer': mistgrey.timer,
    'mistgrey-trend': mistgrey.trend,
    'mistgrey-moon': mistgrey.moon,
    'mistgrey-broom': mistgrey.broom,
    'mistgrey-citations': mistgrey.citations,
  };

  window.AISEEHandbookMotion = actions;
})();
