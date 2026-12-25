import * as THREE from 'three';
import { BOOK_TUNNELS, MINI_STAGE } from '../content/mini';
import { startingGrid } from '../simulation/opponents';
import { SECTORS, type Track } from '../simulation/track';
import { ribbonGeometry, ROAD_SURFACE_OFFSET } from './road';
import { tintGeometry, tube } from './vehicle-geometry';
import { Batch, DeskShade, covers, gold, horizontal, ink, labels, paper, pencils, printAtlas, red, startLineTiles, teal } from './desktop-model';
import type { XYZ } from './desktop-model';
import { calculator, paperPlane, sharpener, startSignals } from './desktop-details';
import { buildStudy } from './desktop-study';

function pencil(length: number, color: string) {
  const b = new Batch();
  b.cylinder(1.25, 1.25, 2.4, [0, 1.2, 0], '#ff8986');
  b.cylinder(1.32, 1.32, 3, [0, 3.9, 0], '#adbcc6');
  for (const y of [2.9, 4.9]) b.cylinder(1.34, 1.34, .16, [0, y, 0], ink, 10);
  b.cylinder(1.36, 1.36, length - 11.4, [0, length / 2 - .3, 0], color, 6);
  b.cylinder(.39, 1.36, 4.4, [0, length - 3.8, 0], '#ffdaa4', 6);
  b.cylinder(.03, .39, 1.6, [0, length - .8, 0], color, 6);
  const stamp = new Batch();
  stamp.label('HB  2', 5, 1.25, [0, 0, 1.19], ink);
  b.place(stamp, [0, 10, 0], 0, Math.PI / 2);
  return b;
}

function pencilCup(color: string) {
  const b = new Batch();
  b.cylinder(10, 8.5, 22, [0, 11, 0], color, 32);
  b.cylinder(9.5, 9.5, .4, [0, 22, 0], ink, 32);
  b.add(new THREE.TorusGeometry(9.85, .58, 6, 24).rotateX(horizontal), paper, [0, 22.1, 0]);
  for (const y of [2, 3.3]) b.cylinder(8.65 + y * .065, 8.65 + y * .065, .46, [0, y, 0], paper, 32);
  pencils.forEach((paint, i) => {
    const a = i * 2.4;
    b.place(pencil(39 + (i * 7) % 15, paint), [2 * Math.cos(a), 2, -2 * Math.sin(a)], a, -.19 - .06 * (i % 3));
  });
  return b;
}

function eraser(color: string) {
  const b = new Batch();
  b.box([16, 4, 6], [0, 2, 0], '#ffe6ce');
  b.box([10, 4.2, 6.2], [1, 2.1, 0], color);
  b.box([.55, 4.25, 6.25], [-3.1, 2.13, 0], paper);
  b.label('ERASER', 7.8, 2.35, [1.6, 2.25, 3.13]);
  b.label('ERASER', 7.8, 2.35, [1.6, 4.23, 0], paper, horizontal);
  return b;
}

function ruler() {
  const b = new Batch();
  b.box([64, .9, 7], [0, .45, 0], gold);
  for (let i = 0; i <= 60; i++) {
    const length = i % 10 === 0 ? 3 : i % 5 === 0 ? 2 : 1;
    b.box([.12, .05, length], [i - 30, .92, length / 2 - 3.5], ink);
  }
  b.add(new THREE.TorusGeometry(.85, .14, 6, 16).rotateX(horizontal), ink, [28, 1, 1.35]);
  b.label('MINI', 8, 2, [-24, .95, 1.35], ink, horizontal);
  return b;
}

function paperClip(color: string) {
  const b = new Batch();
  const curve = new THREE.CatmullRomCurve3([
    [-4, 2], [5, 2], [6.8, 0], [5, -2], [-5, -2], [-6.7, -.4], [-5, 1.1], [3.6, 1.1],
    [4.6, 0], [3.6, -1], [-3, -1],
  ].map(([x, z]) => new THREE.Vector3(x, .3, z)));
  b.add(new THREE.TubeGeometry(curve, 36, .24, 5), color, [0, 0, 0]);
  return b;
}

function notebook(color: string) {
  const b = new Batch();
  b.box([39, 1.6, 49], [0, .8, 0], paper);
  b.box([40, .35, 50], [0, 1.77, 0], color);
  b.box([14, .14, 9], [2, 2, -10], paper);
  b.label('A5', 7, 4, [2, 2.1, -10], ink, horizontal);
  b.box([1.25, .16, 50], [16, 2, 0], ink);
  for (let i = -5; i <= 5; i++) b.add(new THREE.TorusGeometry(2, .24, 4, 10), '#52657c', [-19, 1.7, 4 * i]);
  return b;
}

function book(width: number, depth: number, index: number) {
  const b = new Batch(), color = covers[index % covers.length];
  for (const y of [.16, 3.84]) b.box([width, .32, depth], [0, y, 0], color);
  b.box([width - .64, 3.4, depth - .48], [0, 2, -.05], paper);
  for (const y of [.93, 1.7, 2.9]) b.box([width - .58, .075, depth - .42], [0, y, -.05], '#d6b689');
  b.box([width, 3.4, .51], [0, 2, depth / 2 - .25], color);
  for (const side of [-1, 1]) for (const gap of [1.1, 1.62]) {
    b.box([.22, 3.6, .55], [side * (width / 2 - gap), 2, depth / 2 - .25], gold);
  }
  b.label(labels[1 + index % 5], Math.min(width - 5, 20), 2.5, [0, 2, depth / 2 + .04]);
  return b;
}

function tunnels(props: Batch, roofs: Batch, width: number) {
  BOOK_TUNNELS.forEach(({ x, z, heading, volumes }, i) => {
    for (let j = 0; j < volumes; j++) {
      const local: XYZ = [x + Math.sin(heading) * 30 * (j - (volumes - 1) / 2), 0, z + Math.cos(heading) * 30 * (j - (volumes - 1) / 2)];
      const piers = new Batch(), top = new Batch();
      for (const side of [-1, 1]) for (let k = 0; k < 3; k++) {
        const volume = book(17, 28, k + j + (side + 1));
        // Layered paper edges and protruding index tabs are visible at toy eye level.
        for (let page = 1; page < 12; page++) {
          volume.add(new THREE.PlaneGeometry(26.7, .026).rotateY(side * horizontal),
            page % 4 === 0 ? '#c7ad8b' : '#ead6b5', [-side * 8.21, .35 + page * .27, 0]);
        }
        if (k === 1 || k === 2 && j % 2 === 0) {
          volume.box([2.1, .06, 3.7], [-side * 8.4, 1.95, side * (k * 12 - 18)], pencils[(i + j + k + side) % pencils.length]);
        }
        piers.place(volume, [side * (width / 2 + 11.5 + k % 2 * .55), k * 4, 0], .025 * side * (k - 1));
      }
      top.place(book(width + 36, 30, i + j + 1), [0, 12, 0]);
      if (j === volumes - 1) {
        const cover = book(width + 32, 26, i + 3);
        cover.illustration(i ? 'map' : 'poster', 33, 16.5, [-3, 4.05, 0], horizontal);
        cover.box([1.1, .15, 26.1], [19, 4.08, 0], ink);
        cover.box([3.2, .08, 7], [13, 2.2, 15.5], red);
        top.place(cover, [.75, 16, 0], .046);
      }
      props.place(piers, local, heading);
      roofs.place(top, local, heading);
    }
  });
}

// The open sketchbook sits in the far loop, with a spare pencil in the fold.
function sketchbook() {
  const pad = new Batch();
  pad.box([116, 2, 84], [0, 1, 0], '#365550');
  for (const s of [-1, 1]) {
    pad.box([54, 2.5, 80], [s * 28, 3.2, 0], '#e1cda6');
    pad.box([55, .32, 81], [s * 28, 4.6, 0], paper);
    for (let j = -6; j <= 6; j++) pad.box([48, .045, .14], [s * 28, 4.8, 5 * j], '#aec0bf');
    pad.box([.19, .05, 77], [s * 28 - 19, 4.8, 0], '#c37e70');
  }
  for (let j = 0; j < 8; j++) {
    const n = 7 + j % 4;
    for (let i = 0; i < n; i++) {
      pad.add(new THREE.BoxGeometry(2.6, .08, .3).rotateY(.22 * Math.cos(i + j)), '#555962',
        [-44 + 3.6 * i, 4.87, j * 5 - 26 + .16 * Math.sin(i)]);
    }
  }
  const note = new Batch();
  note.box([29, .55, 28], [0, 0, 0], '#f5d970');
  for (let i = 0; i < 3; i++) note.box([16 - 3 * i, .1, .48], [-2, .32, 3 * i - 5], ink);
  pad.illustration('map', 51, 34, [28, 4.93, -17], horizontal);
  pad.place(note, [33, 5.1, 18], -.18);
  pad.place(pencil(74, '#334d52'), [0, 5.7, 37], Math.PI / 2, horizontal);
  return pad;
}

function tapeRoll(color: string) {
  const b = new Batch();
  // Open paper core and the curled end of the tape.
  const roll = (inner: number, outer: number, material: string) => {
    const profile = [[inner, 0], [outer, 0], [outer, 7], [inner, 7], [inner, 0]];
    b.add(new THREE.LatheGeometry(profile.map(([r, y]) => new THREE.Vector2(r, y)), 40), material, [0, 0, 0]);
  };
  roll(7, 7.7, '#c79965'); roll(7.7, 11, color);
  for (const r of [8.2, 9.1, 10.2]) b.add(new THREE.RingGeometry(r, r + .13, 40).rotateX(horizontal), paper, [0, 7.03, 0]);
  for (let i = 0; i < 20; i++) {
    const a = Math.PI * i / 10;
    b.add(new THREE.BoxGeometry(.8, 7, .12).rotateY(a), paper, [11 * Math.sin(a), 3.5, 11 * Math.cos(a)]);
  }
  b.box([12, 7, .13], [6, 3.5, 11], color);
  b.add(new THREE.BoxGeometry(6, 7, .13).rotateY(-.46), color, [14.65, 3.5, 12.34]);
  return b;
}

function binderClip(color: string) {
  const b = new Batch(), wire = '#bcc4c2';
  b.box([13, 4.6, .42], [0, 2.35, -3], color);
  for (const s of [-1, 1]) {
    b.add(new THREE.BoxGeometry(13, .37, 7).rotateX(.29 * s), color, [0, 2.35 + s * 1.28, .3]);
    b.add(new THREE.CylinderGeometry(.49, .49, 13, 10).rotateZ(horizontal), color, [0, 2.35 + s * .48, 3.64]);
    const y = 2.35 + s * .48;
    b.add(tube([[-5, y, 3.64], [-4.4, y, 5], [-2.8, y, 12], [0, y, 14],
      [2.8, y, 12], [4.4, y, 5], [5, y, 3.64]], .22, 20), wire, [0, 0, 0]);
  }
  return b;
}

function shavings() {
  const b = new Batch();
  for (let i = 0; i < 5; i++) {
    const a = 2.4 * i, r = 2.4 + .6 * (i % 3), x = 7 * Math.sin(a), z = 6 * Math.cos(a);
    for (const edge of [false, true]) {
      const curl = new THREE.RingGeometry(edge ? r : .6, edge ? r + .36 : r, 16, 1, a, 4.5);
      const p = curl.attributes.position;
      for (let j = 0; j < p.count; j++) p.setZ(j, .05 + (j % 17) * .09 + .08 * Math.sin(j % 17));
      curl.computeVertexNormals();
      b.add(curl.rotateX(horizontal), edge ? pencils[i % 3] : '#e4b278', [x, .1, z]);
    }
  }
  return b;
}

function stationery(props: Batch, shade: DeskShade, track: Track) {
  function at(x: number, z: number, object: Batch, width: number, depth: number, yaw = 0, scale = 1) {
    if (scale !== 1) for (const g of [...object.parts, ...object.print]) g.scale(scale, scale, scale);
    props.place(object, [x, 0, z], yaw);
    if (width === depth) shade.round(x, z, width / 2);
    else shade.patch(x, z, yaw, width, depth, 3, .38);
  }
  at(28, 12, calculator(track.length), 22, 32, -.06);
  at(20, -163, sharpener(), 10, 15, -.26);
  at(215, 102, paperPlane(), 34, 39, -1.1);
  at(187, -78, tapeRoll(teal), 21, 21, -.22);
  at(304, 90, tapeRoll(red), 21, 21, 1.6);
  at(278, 93, binderClip(ink), 13, 8, -.46);
  at(-31, -152, binderClip(red), 13, 8, .71);
  at(33, -142, shavings(), 13, 12, .25);
  at(437, -226, sketchbook(), 115, 83, -.14);
  at(-33, -35, pencilCup(teal), 21, 21, .3, 1.31);
  at(276, -247, pencilCup(ink), 27, 27, .1, 1.85);
  at(530, 130, pencilCup('#a95838'), 26, 26, -.45, 1.65);
  const journal = notebook('#385b61');
  journal.place(eraser(covers[3]), [2, 1.95, 9], .4);
  at(94, -201, journal, 65, 84, -.24, 1.69);
  at(529, 34, notebook('#954637'), 62, 78, .19, 1.56);
  at(239, -196, ruler(), 85, 9, .08, 1.33);
  at(87, 174, ruler(), 88, 9, -.1, 1.38);
  at(-37, -222, ruler(), 92, 10, 1.43, 1.44);
  // Loose instruments are laid in small clusters, leaving clear working space.
  for (const [i, [x, z, yaw]] of [[33, -192, 1.5], [41, -193, 1.46], [151, -324, .39],
  [247, -211, .13], [381, -71, -1.33], [391, -68, -1.4], [382, 99, -.37], [387, 112, -.35],
  [78, 151, -.16], [137, 198, .06], [-28, 42, -1.39]].entries()) {
    const pen = new Batch(), length = 66 + 4 * (i % 4);
    pen.place(pencil(length, pencils[i % pencils.length]), [-length / 2, 1.38, 0], 0, horizontal);
    at(x, z, pen, length - 3, 1.8, yaw);
  }
  for (const [i, [x, z, yaw]] of [[24, -46, -.16], [55, -131, .32], [222, -244, -.2], [553, -298, -.51],
  [416, -12, -.52], [440, 72, -.35], [195, 197, .17], [-22, 120, .65]].entries()) {
    at(x, z, eraser(covers[i % covers.length]), 19, 7, yaw, 1.24);
    at(x + 6, z + 17, paperClip(i % 2 ? red : '#8e958d'), 10, 2, yaw - .47);
  }
  // A small row of reference books, bracketed by steel bookends.
  for (let i = 0; i < 11; i++) {
    const x = 203 + 13 * i, h = 95 + 19 * Math.sin(i * 2.4);
    const b = new Batch(), color = covers[i % 5];
    b.box([12.8, h, 54], [0, h / 2, 0], color);
    b.box([11, h - 1, 53], [0, h / 2, -1.6], paper);
    for (const y of [5, 8, h - 6]) b.box([12.8, .85, .4], [0, y, 27], '#c6a271');
    const title = new Batch();
    title.label(labels[1 + i % 5], 43, 6, [0, 0, 0]);
    b.place(title, [0, h / 2, 27.2], 0, Math.PI / 2);
    at(x, -330 + Math.sin(i * 3) * 2, b, 12, 53);
  }
  for (const x of [195, 341]) props.box([1.5, 63, 52], [x, 31.5, -330], ink);
  // Anglepoise lamp, with a swivel joint and flared enamel shade.
  const lamp = new Batch();
  lamp.cylinder(24, 29, 5, [0, 2.5, 0], ink);
  lamp.cylinder(15, 17, 2, [0, 6, 0], teal);
  for (const side of [-1, 1]) {
    const arm = new Batch();
    arm.box([3, 76, 2], [0, 38, side * 4], teal);
    lamp.place(arm, [0, 6, 0], 0, .44);
    lamp.place(arm, [-32.4, 74.8, 0], 0, -1.05);
  }
  for (const [x, y] of [[0, 7], [-32.4, 74.8], [33.5, 112.6]]) {
    lamp.add(new THREE.CylinderGeometry(6, 6, 13, 16).rotateX(horizontal), ink, [x, y, 0]);
    lamp.add(new THREE.CylinderGeometry(3, 3, 14, 16).rotateX(horizontal), gold, [x, y, 0]);
  }
  const lampShade = new Batch();
  lampShade.cylinder(10, 30, 26, [0, -15, 0], teal, 32);
  lampShade.cylinder(30, 30, 2, [0, -28, 0], paper, 32);
  lampShade.add(new THREE.SphereGeometry(9, 16, 10), '#fff9cb', [0, -28, 0]);
  lamp.place(lampShade, [33.5, 112.6, 0], 0, .42);
  props.place(lamp, [89, 0, -79], -.34);
  shade.round(89, -79, 29);
}

// The top of every ruler follows the same profile as the wheel contacts.
// Split the crossing out so a top-down view can see the car on the lower road.
function course(track: Track, marks: Batch, props: Batch, roofs: Batch, span: Batch, supports: Batch, shade: DeskShade) {
  const edge = track.boundaryEdge;
  const bridge = track.definition.overpass!;
  const split = bridge.distance - 18, join = bridge.distance + 18;
  const target = (d: number) => d >= split && d < join ? span : marks;
  function strip(a: number, b: number, y: number | ((x: number) => number), color: string, start = 0, end = track.length, bottom = false) {
    for (const [from, to] of [[start, Math.min(end, split)], [Math.max(start, split), Math.min(join, end)], [Math.max(join, start), end]]) {
      if (to <= from) continue;
      const g = ribbonGeometry(track, [a, b], y, 2, from, to);
      if (bottom) {
        const index = g.index!.array;
        for (let i = 0; i < index.length; i += 3) [index[i], index[i + 1]] = [index[i + 1], index[i]];
        g.computeVertexNormals();
      }
      target(from).parts.push(tintGeometry(g, color));
    }
  }
  function stack(d: number, depth: number, index: number) {
    const p = track.sample(d);
    const height = Math.min(track.elevation(d - depth / 2), track.elevation(d + depth / 2)) - .7;
    if (height <= 0) return;
    const count = Math.ceil(height / 4.2), width = 26 + index % 3;
    for (let i = 0; i < count; i++) {
      const volume = book(width - i * .5, depth, index + i);
      for (const g of [...volume.parts, ...volume.print]) g.scale(1, height / count / 4, 1);
      supports.place(volume, [p.x, .04 + height * i / count, p.z], p.heading + (i % 2 ? Math.PI : 0));
    }
    shade.patch(p.x, p.z, p.heading, width, depth, 3, .4);
  }
  function rulerDeck(start: number, end: number, color: string) {
    const width = edge + .65, top = ROAD_SURFACE_OFFSET + .004;
    strip(-width, width, top, color, start, end);
    strip(-width, width, top - .7, ink, start, end, true);
    for (const s of [-1, 1]) {
      strip(s * width, s * (width + .03), x => Math.abs(x) === width ? top : top - .7, ink, start, end);
      for (let i = 0; start + 2 * i < end; i++) {
        const d = start + 2 * i, major = i % 5 === 0;
        const outer = edge - 1.22;
        strip(s * outer, s * (outer - (major ? 1.9 : .87)), .073, ink, d, d + (major ? .23 : .13));
        if (major && d > start && d < end - 2) {
          const p = track.position(d, s * (outer - 2.9));
          const number = new Batch();
          number.label(i / 5, 1.83, 1.83, [0, 0, 0], ink, horizontal);
          number.print[0].rotateX(Math.atan(track.grade(d, 1)));
          target(d).place(number, [p.x, p.y + .094, p.z], track.headingAt(d));
        }
      }
    }
  }
  // Tape the ends of each ruler to the desk. Short ribbon sections follow
  // the grade and the bend instead of floating over the takeoff.
  function tapeEnds(start: number, end: number, accent: string) {
    for (const d of [start, end]) for (const side of [-1, 1]) {
      const outer = side * (edge - 1.3), inner = side * 3.9;
      strip(inner, outer, .10, paper, d - 2.25, d + 2.25);
      for (const gap of [-1.45, 1.1]) strip(inner, outer, .116, accent, d + gap, d + gap + .32);
      const anchor = track.position(d, side * 6.2);
      marks.add(new THREE.RingGeometry(.39, .59, 16).rotateX(horizontal).rotateX(Math.atan(track.grade(d, 1)))
        .rotateY(track.headingAt(d)), ink, [anchor.x, anchor.y + .13, anchor.z]);
    }
  }
  function decal(d: number, badge?: number) {
    const sign = new Batch(), p = track.sample(d);
    sign.illustration(badge ? 'jump' : 'bridge', 6.3, 2.2, [badge ? -1.15 : 0, 0, 0], horizontal);
    if (badge) sign.label('0' + badge, 2.35, 2.1, [3.28, 0, 0], ink, horizontal);
    for (const g of sign.print) g.rotateX(Math.atan(track.grade(d, 1)));
    marks.place(sign, [p.x, p.y + .14, p.z], track.headingAt(d));
  }
  for (const [i, jump] of track.definition.jumps!.entries()) {
    const d = jump.distance;
    rulerDeck(d - jump.approach, d + jump.landing, gold);
    tapeEnds(d - jump.approach, d + jump.landing, red);
    decal(d - 29, i + 1);
    for (const [j, offset] of [-12, 0, 12].entries()) stack(d + offset, 11.5, i + j);
    // Three painted chevrons point up the take-off slope.
    for (const offset of [19, 13, 7]) for (const side of [-1, 1]) {
      const vertices = [];
      for (const [lane, step] of [[0, 0], [3.8, -2], [0, -2], [3.8, -4]]) {
        const p = track.position(d - offset + step, side * lane);
        vertices.push(p.x, p.y + .095, p.z);
      }
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(vertices, 3));
      g.setIndex(side > 0 ? [0, 2, 1, 1, 2, 3] : [0, 1, 2, 1, 3, 2]);
      g.computeVertexNormals();
      marks.parts.push(tintGeometry(g, offset === 7 ? red : paper));
    }
  }
  const reach = bridge.halfSpan + bridge.ramp;
  rulerDeck(bridge.distance - reach, bridge.distance + reach, '#6bdccd');
  tapeEnds(bridge.distance - reach, bridge.distance + reach, teal);
  decal(bridge.distance - reach + 6);
  for (const side of [-1, 1]) {
    for (const offset of [25, 49, 72, 95]) stack(bridge.distance + side * offset, 14, offset);
  }
  const crossing = track.sample(bridge.distance);
  shade.patch(crossing.x, crossing.z, crossing.heading, 19, 39, 5, .32);
  // Masking tape follows both edges. The first upright face is the collision
  // plane. Sloped rail tops keep their highlight visible from a low camera.
  for (const s of [-1, 1]) {
    strip(s * (edge - 1.18), s * edge, .063, ink);
    strip(s * (edge - 1.08), s * (edge - .88), .077, paper);
    strip(s * edge, s * (edge + .03), x => Math.abs(x) === edge ? .045 : .87, track.definition.theme.shoulder);
    strip(s * (edge + .03), s * (edge + .53), .87, gold);
    strip(s * (edge + .53), s * (edge + .61), x => Math.abs(x) > edge + .55 ? .04 : .87, red);
  }
  for (let d = 0; d < track.length - 6; d += 8) {
    for (const side of [-1, 1]) {
      strip(side * (edge - .66), side * (edge - .17), .094, gold, d, d + 3.9);
    }
  }
  // A bridge of coloured pencils straddles the timing line.
  for (const s of [-1, 1]) props.place(pencil(18, s > 0 ? teal : red), [s * (edge + 2), 0, 0]);
  roofs.box([track.roadWidth + 6, 3.6, 1], [0, 10, 0], ink);
  roofs.label('DESKTOP GP', 16, 3, [0, 10, .54]);
  for (let j = 0; j < 3; j++) for (let k = 0; k < 3; k++) for (const s of [-1, 1]) {
    roofs.box([1, 1, .04], [s * (edge - 1.1 + j), 9 + k, .51], (k + j) % 2 ? paper : red);
  }
  startLineTiles(track.roadWidth, (lane, z, size, color) => {
    marks.box([size, .025, size], [lane, .067, z], color);
  });
  const scale = track.vehicleScale;
  for (const { distance, lane } of startingGrid(track)) {
    const front = -distance - 3.1 * scale;
    const width = lane === 0 ? 8.5 : 3 * scale;
    marks.box([width, .03, .23], [lane, .071, front], paper);
    for (const s of [-1, 1]) marks.box([.2, .03, 1.1 * scale], [lane + s * (width / 2 - .1), .071, front + .55 * scale], paper);
  }
  for (let i = 1; i < SECTORS; i++) {
    const d = i * track.sectorLength, p = track.sample(d);
    strip(-edge, edge, .093, teal, d, d + .34);
    for (const side of [-1, 1]) {
      const q = track.position(d, side * (edge + 2.9)), card = new Batch();
      card.box([.3, 4, .3], [0, 2, 0], ink);
      card.box([3.4, 3.4, .2], [0, 4, 0], gold);
      card.label('0' + i, 3, 2.7, [0, 4, .13], ink);
      props.place(card, [q.x, q.y, q.z], p.heading);
    }
  }
  for (let d = 25; d < track.length; d += 18) {
    const curve = track.curvature(d);
    if (Math.abs(curve) < .009 || Math.abs(d - Math.round(d / track.sectorLength) * track.sectorLength) < 10) continue;
    const side = Math.sign(curve), p = track.position(d, side * (edge + 3.3));
    const card = new Batch();
    card.box([5.5, 2.7, .2], [0, 2.1, 0], ink);
    card.box([.35, 1, .3], [0, .5, 0], ink);
    card.label(side > 0 ? '‹ ‹ ‹' : '› › ›', 5, 2.3, [0, 2.1, .14], gold);
    props.place(card, [p.x, p.y, p.z], track.headingAt(d) - side * .82);
  }
}

export function buildDesktop(root: THREE.Object3D, track: Track) {
  const props = new Batch(), roofs = new Batch(), marks = new Batch(), walls = new Batch();
  const shade = new DeskShade(), span = new Batch(), supports = new Batch();
  buildStudy(root, track, walls, props, shade);
  course(track, marks, props, roofs, span, supports, shade);
  stationery(props, shade, track);
  const gridLights = startSignals(root, props, shade, track.roadWidth);
  for (const t of BOOK_TUNNELS) shade.patch(t.x, t.z, t.heading, track.roadWidth + 35, t.volumes * 30 - 4, 6, .38);
  shade.build(root);
  tunnels(props, roofs, track.roadWidth);
  const atlas = printAtlas(track);
  // Static lettering shares a draw. Keep the removable span and roofs independent.
  walls.print.push(...marks.print.splice(0), ...supports.print.splice(0), ...props.print.splice(0));
  walls.build(root, 'mini-study', atlas);
  marks.build(root, 'mini-tape', atlas);
  props.build(root, 'mini-stationery', atlas);
  roofs.build(root, 'mini-book-roofs', atlas);
  supports.build(root, 'mini-supports', atlas);
  return { desktopSpan: span.build(root, 'mini-span', atlas), gridLights };
}

// Ease a zoomed or orbiting camera back inside the opening before it reaches
// a book stack. Work in each portal's local axes, including the timing arch.
const portals = [
  ...BOOK_TUNNELS.map(t => ({ ...t, halfLength: t.volumes * 15, ceiling: 11.4, halfWidth: MINI_STAGE.roadWidth / 2 + 1.1 })),
  { x: 0, z: 0, heading: 0, halfLength: 1.5, ceiling: 7.7, halfWidth: MINI_STAGE.roadWidth / 2 + .7 },
];
export function clearDesktopCamera(eye: THREE.Vector3, look: THREE.Vector3, track?: Track, distance = 0) {
  const bridge = track?.definition.overpass;
  if (track && bridge && Math.abs(distance - bridge.under) < 60) {
    const center = track.sample(bridge.under);
    const offset = Math.abs((eye.x - center.x) * center.tx + (eye.z - center.z) * center.tz);
    const weight = 1 - THREE.MathUtils.smoothstep(offset, 11, 25);
    const lane = (eye.x - center.x) * center.rx + (eye.z - center.z) * center.rz;
    const shift = weight * (THREE.MathUtils.clamp(lane, -16, 16) - lane);
    eye.x += center.rx * shift;
    eye.z += center.rz * shift;
    const drop = weight * Math.max(0, eye.y - bridge.height + 1.5);
    eye.y -= drop;
    look.y -= drop;
  }
  for (const portal of portals) {
    const dx = eye.x - portal.x, dz = eye.z - portal.z;
    const c = Math.cos(portal.heading), s = Math.sin(portal.heading);
    const lane = dx * c - dz * s;
    if (Math.abs(lane) > 40) continue;
    const outside = Math.abs(dx * s + dz * c) - portal.halfLength;
    if (outside >= 14) continue;
    const weight = 1 - THREE.MathUtils.smoothstep(outside, 0, 14);
    const shift = weight * (THREE.MathUtils.clamp(lane, -portal.halfWidth, portal.halfWidth) - lane);
    eye.x += c * shift;
    eye.z -= s * shift;
    const drop = weight * Math.max(0, eye.y - portal.ceiling);
    eye.y -= drop;
    look.y -= drop;
  }
}

// Move the eye and target forward together to keep the near-vertical angle
// while placing the car in the lower quarter of the frame.
export function frameDesktopOverhead(position: { x: number; z: number }, height: number, fx: number, fz: number,
  scale: number, eye: THREE.Vector3, look: THREE.Vector3) {
  const rise = 84 * scale;
  eye.set(position.x + fx * rise * .12, height + rise, position.z + fz * rise * .12);
  look.set(position.x + fx * rise * .30, height, position.z + fz * rise * .30);
}

// Look down the track from behind the car. Scale both offsets together so
// zoom changes the framing without changing the angle of the road.
export function frameDesktopOblique(position: { x: number; z: number }, height: number, fx: number, fz: number,
  scale: number, eye: THREE.Vector3, look: THREE.Vector3) {
  const back = 26 * scale, lead = 16 * scale;
  eye.set(position.x - fx * back, height + 34 * scale, position.z - fz * back);
  look.set(position.x + fx * lead, height, position.z + fz * lead);
}

export function beneathDesktopRoof(p: { x: number; z: number }, oblique = false) {
  return portals.some(t => {
    const dx = p.x - t.x, dz = p.z - t.z;
    const c = Math.cos(t.heading), s = Math.sin(t.heading);
    // The trailing camera can still see the roof between the car and the
    // lens for another 15 m after passing the 20 m tall stack.
    const along = dx * s + dz * c;
    return Math.abs(dx * c - dz * s) < 15 && along < t.halfLength + 20
      && along > -t.halfLength - (oblique ? 22 : 10);
  });
}
