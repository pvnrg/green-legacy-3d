// The unit plans, drawn flat in the style of the brochure's "3 BHK unit plan" pages from the same traced
// rectangles the 3D model is built from. Pure canvas drawing.
import { TRACED } from './flat.js';

const INK = '#3f4042';
const WALL = '#8e8f91';
const PEACH = '#eed9c8';
const TAN = '#d0a586';
const EDGE = '#b9b4ac';

// What the tracing does not hold (entry foyer, store, planters, service ducts), read off the same pages.
// Given in page pixels of a 1900 px wide copy; `ref` ties them to a traced room: [page x, page y, x, y, scale].
const AROUND = {
  '01': {
    ref: [440, 502, 997, 206, 0.961], foyer: [682, 1224, 821, 1366, "5'-9\" X 5'-9\""], store: [682, 1095, 802, 1152, "5'-0\" X 2'-6\""],
    planters: [[440, 450, 840, 492], [95, 612, 138, 855], [142, 866, 188, 1362]], ducts: [[96, 455, 432, 492], [822, 502, 868, 716]],
    plants: [[465, 468], [815, 468], [114, 640], [114, 810], [160, 892], [160, 1332]],
  },
  '02': {
    ref: [1222, 762, 320, 406, 0.681], foyer: [1655, 522, 1775, 702, "5'-9\" X 8'-6\""], store: [1655, 712, 1762, 762, "5'-0\" X 2'-6\""],
    planters: [[1172, 527, 1212, 960], [1130, 990, 1175, 1122], [1778, 1100, 1813, 1270]], ducts: [[1032, 1135, 1075, 1290]],
    plants: [[1192, 552], [1192, 933], [1150, 1008], [1795, 1120], [1795, 1255]],
  },
  '03': {
    ref: [520, 685, 578, 430, 0.683], foyer: [163, 426, 282, 622, "8'-9\" X 5'-0\""], store: [181, 631, 282, 682, "2'-6\" X 4'-6\""],
    planters: [[752, 432, 792, 888], [752, 915, 792, 1165], [278, 1362, 512, 1400]], ducts: [[541, 1362, 752, 1400], [752, 1192, 792, 1362], [165, 1040, 268, 1080]],
    plants: [[772, 455], [772, 865], [772, 940], [772, 1142], [318, 1382], [490, 1382]],
  },
  '05': {
    ref: [1192, 879, 254, 716, 0.673], foyer: [1675, 1182, 1798, 1394, "5'-3\" X 4'-9\""], store: [1675, 1113, 1793, 1170, "5'-0\" X 2'-6\""],
    planters: [[1436, 430, 1648, 470], [1045, 518, 1088, 870], [1140, 880, 1180, 1375]], ducts: [[1052, 436, 1426, 470], [1052, 470, 1098, 512], [1680, 718, 1793, 765]],
    plants: [[1450, 450], [1628, 450], [1067, 537], [1067, 825], [1160, 903], [1160, 943], [1160, 1338]],
  },
};

// Type 04 is type 03 mirrored top to bottom, as the brochure prints it.
export const SHEETS = {
  '01': { plan: '01', block: 'BLOCK-A', unit: '104' },
  '02': { plan: '02', block: 'BLOCK-A&B', unit: '103' },
  '03': { plan: '03', block: 'BLOCK-B&C', unit: '102' },
  '04': { plan: '03', block: 'BLOCK-B&C', unit: '101', flip: true, foyer: "5'-3\" X 8'-6\"" }, // as printed; type 03 says 8'-9" X 5'-0"
  '05': { plan: '05', block: 'BLOCK-C', unit: '101' },
};

const NAMES = { 'Drawing room': 'DRAWING ROOM', Balcony: 'BALCONY', 'Kitchen / dining': 'KITCHEN/DINING', 'Common toilet': 'C.TOILET', Wash: 'WASH' };
const printed = (name) => NAMES[name] ?? (name.startsWith('Toilet') ? 'ATT.TOILET' : name.replace('Bedroom ', 'BED ROOM - 0'));
const feet = (size) => size.replace(/'(\d)/g, "'-$1").replace(' x ', ' X ');
const middle = ([x1, y1, x2, y2]) => [(x1 + x2) / 2, (y1 + y2) / 2];

/**
 * With `floorOnly` just the flat's floor is drawn, for the 3D model to stand on; what the model needs to
 * place everything else (in sheet pixels, 190 to the metre) is returned.
 */
export function drawSheet(canvas, type, { floorOnly = false } = {}) {
  const labels = [];
  const sheet = SHEETS[type];
  const spec = TRACED[sheet.plan];
  const around = AROUND[sheet.plan];
  const [px, py, tx, ty, scale] = around.ref;
  const at = (x, y) => [tx + (x - px) / scale, ty + (y - py) / scale];
  const box = ([x1, y1, x2, y2]) => [...at(x1, y1), ...at(x2, y2)];
  const foyer = box(around.foyer);
  const store = box(around.store);
  const planters = around.planters.map(box);
  const ducts = around.ducts.map(box);
  const ground = [...spec.walls, ...spec.rooms.map((r) => r.area), ...spec.extra, ...spec.doors, ...spec.windows, ...planters, ...ducts, foyer, store];

  const left = Math.min(...ground.map((r) => r[0]));
  const top = Math.min(...ground.map((r) => r[1]));
  const right = Math.max(...ground.map((r) => r[2]));
  const bottom = Math.max(...ground.map((r) => r[3]));
  const unit = spec.ppm; // drawing units per metre
  const size = 190 / unit; // every type is drawn at the same scale
  const [pad, head] = [46, 190];
  const width = Math.max((right - left) * size + pad * 2, 1500);
  const height = (bottom - top) * size + pad * 2 + head;
  canvas.width = Math.round(width);
  canvas.height = Math.round(height);
  const ctx = canvas.getContext('2d');

  const offset = (width - (right - left) * size) / 2;
  const X = (x) => offset + (x - left) * size;
  const Y = (y) => head + pad + (sheet.flip ? bottom - y : y - top) * size;
  const M = (metres) => metres * unit * size;
  /** A traced rectangle on the sheet, as [x, y, w, h]. */
  const R = ([x1, y1, x2, y2]) => [X(x1), Math.min(Y(y1), Y(y2)), (x2 - x1) * size, (y2 - y1) * size];
  const facing = (d) => (sheet.flip ? { n: 's', s: 'n' }[d] ?? d : d);
  const fill = (rect, colour, line, grow = 0) => {
    const [x, y, w, h] = R(rect);
    ctx.fillStyle = colour;
    ctx.fillRect(x - grow, y - grow, w + grow * 2, h + grow * 2);
    if (!line) return;
    ctx.strokeStyle = line;
    ctx.lineWidth = 2;
    ctx.strokeRect(x - grow, y - grow, w + grow * 2, h + grow * 2);
  };
  const stroke = (points, colour = EDGE, line = 2) => {
    ctx.beginPath();
    points.forEach(([x, y], i) => (i ? ctx.lineTo(x, y) : ctx.moveTo(x, y)));
    ctx.strokeStyle = colour;
    ctx.lineWidth = line;
    ctx.stroke();
  };
  const disc = (x, y, r, colour, line) => {
    ctx.beginPath();
    ctx.arc(x, y, r, 0, 7);
    ctx.fillStyle = colour;
    ctx.fill();
    if (!line) return;
    ctx.strokeStyle = line;
    ctx.lineWidth = 2;
    ctx.stroke();
  };
  const rounded = (x, y, w, h, r, colour, line = EDGE) => {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, Math.min(r, w / 2, h / 2));
    ctx.fillStyle = colour;
    ctx.fill();
    ctx.strokeStyle = line;
    ctx.lineWidth = 2;
    ctx.stroke();
  };
  const write = (text, x, y, px2, colour = INK, weight = 600, align = 'center', family = 'Avenir Next Condensed, Arial Narrow, sans-serif') => {
    ctx.font = `${weight} ${px2}px ${family}`;
    ctx.fillStyle = colour;
    ctx.textAlign = align;
    ctx.textBaseline = 'middle';
    ctx.fillText(text, x, y);
  };
  const tag = (name, dims, x, y) => {
    labels.push({ name, dims, x, y });
    if (floorOnly) return;
    if (name === 'ATT.TOILET' || name === 'C.TOILET') {
      // These rooms are small: clear a patch behind the words so the fittings do not run through them.
      ctx.fillStyle = 'rgba(235,231,227,0.92)';
      ctx.fillRect(x - 58, y - 27, 116, 54);
    }
    write(name, x, y - 13, 24);
    write(dims, x, y + 13, 24);
  };

  ctx.fillStyle = '#fbfbf9';
  ctx.fillRect(0, 0, width, height);
  // The white margin round the flat, with its soft shadow.
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.16)';
  ctx.shadowBlur = 24;
  for (const r of ground) fill(r, '#ffffff', null, 16);
  ctx.restore();
  for (const r of ground) fill(r, '#ffffff', null, 16);

  // Floors.
  for (const r of [...spec.extra, ...spec.doors]) fill(r, '#e4e1d5', null, 1);
  for (const r of spec.rooms) {
    const [x, y, w, h] = R(r.area);
    const kind = r.name.startsWith('Bedroom') ? 'bed' : r.name === 'Balcony' ? 'deck' : /toilet/i.test(r.name) ? 'tile' : r.name === 'Wash' ? 'wash' : 'hall';
    fill(r.area, { bed: '#e6e4da', deck: '#c4805c', tile: '#ebe7e3', wash: '#e2e4e2', hall: '#e4e1d5' }[kind], null, 1);
    ctx.save();
    ctx.beginPath();
    ctx.rect(x, y, w, h);
    ctx.clip();
    if (kind === 'bed') for (let i = x + 9; i < x + w; i += 13) stroke([[i, y], [i, y + h]], '#dad7cb', 2);
    if (kind === 'deck') for (let j = y + 8; j < y + h; j += 15) stroke([[x, j], [x + w * 0.33, j - 4], [x + w * 0.66, j + 4], [x + w, j]], '#b4714f', 2);
    if (kind === 'tile') {
      for (let i = x + M(0.3); i < x + w; i += M(0.3)) stroke([[i, y], [i, y + h]], '#d8d2cd', 2);
      for (let j = y + M(0.3); j < y + h; j += M(0.3)) stroke([[x, j], [x + w, j]], '#d8d2cd', 2);
    }
    ctx.restore();
  }
  fill(foyer, '#e2e4e2', '#cfd2d0');
  fill(store, '#d5d6d5', EDGE);
  for (const r of planters) fill(r, '#e7ebe5', WALL);
  for (const r of ducts) fill(r, '#ffffff', WALL);

  // Walls, windows and the balcony railing.
  for (const w of floorOnly ? [] : spec.walls) fill(w, WALL, null, 0.5);
  for (const w of floorOnly ? [] : spec.windows) {
    const [x, y, ww, h] = R(w);
    fill(w, '#ffffff', WALL);
    stroke(ww > h ? [[x, y + h / 2], [x + ww, y + h / 2]] : [[x + ww / 2, y], [x + ww / 2, y + h]], WALL);
  }
  for (const rail of floorOnly ? [] : spec.rails) fill(rail, '#d9dcda', WALL);
  for (const d of spec.doors) {
    const [x, y, w, h] = R(d);
    if (floorOnly || Math.max(w, h) < M(2)) continue;
    // The sliding glass doors to the balcony: two leaves passing each other.
    fill(d, '#ffffff', EDGE);
    stroke([[x + w * 0.35, y], [x + w * 0.35, y + h * 0.55]], WALL, 3);
    stroke([[x + w * 0.65, y + h * 0.45], [x + w * 0.65, y + h]], WALL, 3);
  }

  // Door leaves, each with its swing.
  let entry = null;
  for (const leaf of spec.leaves) {
    const [x, y, w, h] = R(leaf);
    const ends = w > h ? [[x, y + h / 2], [x + w, y + h / 2]] : [[x + w / 2, y], [x + w / 2, y + h]];
    let best = null;
    for (const d of spec.doors) {
      const [dx, dy, dw, dh] = R(d);
      ends.forEach((end, i) => {
        const gap = Math.hypot(Math.max(dx - end[0], 0, end[0] - dx - dw), Math.max(dy - end[1], 0, end[1] - dy - dh));
        if (!best || gap < best.gap) best = { gap, hinge: end, tip: ends[1 - i], centre: [dx + dw / 2, dy + dh / 2], wide: dw > dh, door: d };
      });
    }
    const { hinge, tip, centre, wide } = best;
    const radius = Math.max(w, h);
    const jamb = wide ? [hinge[0] + Math.sign(centre[0] - hinge[0]) * radius, hinge[1]] : [hinge[0], hinge[1] + Math.sign(centre[1] - hinge[1]) * radius];
    const from = Math.atan2(tip[1] - hinge[1], tip[0] - hinge[0]);
    let turn = Math.atan2(jamb[1] - hinge[1], jamb[0] - hinge[0]) - from;
    turn = Math.atan2(Math.sin(turn), Math.cos(turn));
    ctx.beginPath();
    ctx.arc(hinge[0], hinge[1], radius, from, from + turn, turn < 0);
    ctx.strokeStyle = '#a9a7a2';
    ctx.lineWidth = 2;
    ctx.stroke();
    stroke([hinge, tip], '#a9a7a2', 5);
    const [ex, ey] = middle(best.door);
    const [fx, fy] = middle(foyer);
    const gap = Math.hypot(ex - fx, ey - fy);
    if (!entry || gap < entry.gap) entry = { gap, door: best.door };
  }

  const fittings = () => {
  // Kitchen.
  for (const [r] of spec.counters) fill(r, '#cfd0d0', EDGE);
  {
    const [x, y] = [X(spec.sink[0]), Y(spec.sink[1])];
    rounded(x - M(0.23), y - M(0.37), M(0.46), M(0.74), 10, '#ffffff');
    rounded(x - M(0.17), y - M(0.02), M(0.34), M(0.33), 14, '#f1f1ef');
    for (let j = -0.3; j < -0.08; j += 0.07) stroke([[x - M(0.15), y + M(j)], [x + M(0.15), y + M(j)]]);
    const [hx, hy] = [X(spec.hob[0]), Y(spec.hob[1])];
    rounded(hx - M(0.22), hy - M(0.4), M(0.44), M(0.8), 8, '#ffffff');
    for (const dy of [-0.2, 0.2]) {
      disc(hx, hy + M(dy), M(0.14), '#eeeeec', INK);
      stroke([[hx - M(0.09), hy + M(dy - 0.09)], [hx + M(0.09), hy + M(dy + 0.09)]], INK);
      stroke([[hx + M(0.09), hy + M(dy - 0.09)], [hx - M(0.09), hy + M(dy + 0.09)]], INK);
    }
  }
  for (const key of ['fridge', 'cabinet']) fill(spec[key][0], '#ffffff', EDGE);
  {
    const [x, y, w, h] = R(store);
    const along = w > h;
    const r = (Math.min(w, h) / 2) * 0.62;
    for (let i = 0; i < 4; i++) disc(along ? x + (w * (i + 0.5)) / 4 : x + w / 2, along ? y + h * 0.4 : y + (h * (i + 0.5)) / 4, Math.min(r, Math.max(w, h) / 9), '#ffffff', EDGE);
  }

  // Bathrooms and wash.
  const oriented = (x, y, direction, draw) => {
    ctx.save();
    ctx.translate(X(x), Y(y));
    ctx.rotate({ n: 0, e: Math.PI / 2, s: Math.PI, w: -Math.PI / 2 }[facing(direction)]);
    draw();
    ctx.restore();
  };
  for (const [x, y, d] of spec.toilets) {
    oriented(x, y, d, () => {
      rounded(-M(0.2), -M(0.33), M(0.4), M(0.17), 6, '#ffffff');
      ctx.beginPath();
      ctx.ellipse(0, M(0.08), M(0.16), M(0.24), 0, 0, 7);
      ctx.fillStyle = '#ffffff';
      ctx.fill();
      ctx.stroke();
    });
  }
  for (const [x, y, d] of spec.basins) {
    oriented(x, y, d, () => {
      rounded(-M(0.23), -M(0.19), M(0.46), M(0.38), 4, '#ffffff');
      rounded(-M(0.17), -M(0.1), M(0.34), M(0.24), 16, '#f3f3f1');
      disc(0, -M(0.13), 4, EDGE);
    });
  }
  for (const [x, y, d] of spec.showers) {
    oriented(x, y, d, () => {
      stroke([[0, -M(0.14)], [0, M(0.04)]], WALL, 4);
      disc(0, M(0.06), M(0.045), '#ffffff', WALL);
    });
  }
  {
    const [x, y] = [X(spec.washer[0]), Y(spec.washer[1])];
    rounded(x - M(0.3), y - M(0.3), M(0.6), M(0.6), 6, '#ffffff');
  }

  // Furniture.
  for (const r of spec.sideTables) fill(r, PEACH, EDGE);
  for (const [r] of spec.dressers) {
    const [x, y, w, h] = R(r);
    fill(r, PEACH, EDGE);
    const long = Math.max(w, h) * 0.6;
    ctx.fillStyle = '#ffffff';
    if (w > h) ctx.fillRect(x + (w - long) / 2, y + h / 2 - 5, long, 10);
    else ctx.fillRect(x + w / 2 - 5, y + (h - long) / 2, 10, long);
  }
  for (const [r] of spec.wardrobes) fill(r, '#ffffff', EDGE);
  for (const [r, d] of spec.beds) {
    const [x, y, w, h] = R(r);
    const back = facing(d);
    fill(r, '#f4f0dc', EDGE);
    ctx.save();
    ctx.translate(x + w / 2, y + h / 2);
    ctx.rotate({ n: 0, e: Math.PI / 2, s: Math.PI, w: -Math.PI / 2 }[back]);
    const [bw, bl] = back === 'n' || back === 's' ? [w, h] : [h, w];
    ctx.fillStyle = '#ffffff';
    ctx.fillRect(-bw / 2 + 2, -bl / 2 + 2, bw - 4, bl * 0.28);
    ctx.fillStyle = TAN;
    for (const side of [-1, 1]) ctx.fillRect(side * bw * 0.22 - bw * 0.15, -bl / 2 + bl * 0.06, bw * 0.3, bl * 0.17);
    ctx.beginPath();
    ctx.moveTo(bw / 2 - bw * 0.28, -bl / 2 + bl * 0.28);
    ctx.lineTo(bw / 2, -bl / 2 + bl * 0.28);
    ctx.lineTo(bw / 2, -bl / 2 + bl * 0.56);
    ctx.closePath();
    ctx.fillStyle = PEACH;
    ctx.fill();
    ctx.strokeStyle = EDGE;
    ctx.stroke();
    ctx.restore();
  }
  for (const [r, d] of spec.sofas) {
    const [x, y, w, h] = R(r);
    const back = facing(d);
    fill(r, PEACH, EDGE);
    const flat = back === 'n' || back === 's';
    const length = flat ? w : h;
    const seats = Math.max(1, Math.round(length / M(0.62)));
    const [arm, deep] = [M(0.1), (flat ? h : w) - M(0.16)];
    const step = (length - arm * 2) / seats;
    for (let i = 0; i < seats; i++) {
      const a = arm + i * step;
      const seat = flat
        ? [x + a, back === 'n' ? y + M(0.16) - 3 : y + 3, step, deep]
        : [back === 'w' ? x + M(0.16) - 3 : x + 3, y + a, deep, step];
      rounded(...seat, 5, TAN, '#ad8468');
    }
  }
  fill(spec.coffee, PEACH, EDGE);
  {
    const [r] = spec.tv;
    const [x, y, w, h] = R(r);
    fill(r, PEACH, EDGE);
    ctx.fillStyle = '#ffffff';
    if (w > h) ctx.fillRect(x + w * 0.15, y + h / 2 - 5, w * 0.7, 10);
    else ctx.fillRect(x + w / 2 - 5, y + h * 0.15, 10, h * 0.7);
  }
  {
    const [r] = spec.dining;
    const [x, y, w, h] = R(r);
    for (const i of [0.27, 0.73]) {
      for (const cy of [y - M(0.14), y + h + M(0.06)]) rounded(x + w * i - M(0.2), cy, M(0.4), M(0.08), 6, '#ffffff');
    }
    fill(r, PEACH, EDGE);
  }

  // Plants in the planter strips.
  for (const [x, y] of around.plants) {
    const [cx, cy] = [X(at(x, y)[0]), Y(at(x, y)[1])];
    fill([at(x, y)[0] - 0.16 * unit, at(x, y)[1] - 0.16 * unit, at(x, y)[0] + 0.16 * unit, at(x, y)[1] + 0.16 * unit], '#cfcabb');
    for (let i = 0; i < 11; i++) disc(cx + Math.cos(i * 2.4) * M(0.014 * i), cy + Math.sin(i * 2.4) * M(0.014 * i), M(0.055), i % 2 ? '#7d9462' : '#5f7a4d');
  }

  };
  if (!floorOnly) fittings();

  // The red arrow at the front door.
  if (entry) {
    const [x, y, w, h] = R(entry.door);
    const [fx, fy] = [X(middle(foyer)[0]), Y(middle(foyer)[1])];
    const flat = w > h;
    const sign = flat ? Math.sign(fy - y) : Math.sign(fx - x);
    const tip = flat ? [x + w / 2, sign > 0 ? y + h : y] : [sign > 0 ? x + w : x, y + h / 2];
    const base = M(0.24) * sign;
    ctx.beginPath();
    ctx.moveTo(...tip);
    ctx.lineTo(...(flat ? [tip[0] - M(0.14), tip[1] + base] : [tip[0] + base, tip[1] - M(0.14)]));
    ctx.lineTo(...(flat ? [tip[0] + M(0.14), tip[1] + base] : [tip[0] + base, tip[1] + M(0.14)]));
    ctx.fillStyle = '#c4283a';
    ctx.fill();
  }

  // Room names and the sizes printed in the brochure.
  for (const r of spec.rooms) {
    const bed = spec.beds.find(([b]) => {
      const [x, y] = middle(b);
      return x > r.area[0] && x < r.area[2] && y > r.area[1] && y < r.area[3];
    });
    let [x, y] = middle(bed && r.name.startsWith('Bedroom') ? bed[0] : r.area);
    if (r.name === 'Drawing room') {
      // Beside the coffee table, on the side away from the balcony.
      const balcony = middle(spec.rooms.find((o) => o.name === 'Balcony').area)[0];
      [x, y] = middle(spec.coffee);
      x += Math.sign(x - balcony) * 1.6 * unit;
    }
    tag(printed(r.name), feet(r.size), X(x), Y(y));
  }
  tag('P.FOYER', sheet.foyer ?? around.foyer[4], X(middle(foyer)[0]), Y(middle(foyer)[1]));
  if (!floorOnly) {
    const [x, y] = middle(store);
    ctx.save();
    ctx.lineJoin = 'round';
    ctx.strokeStyle = '#d5d6d5';
    ctx.lineWidth = 7;
    ctx.font = '600 20px Avenir Next Condensed, Arial Narrow, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const [text, dy] of [['STORE', -11], [around.store[4], 11]]) {
      ctx.strokeText(text, X(x), Y(y) + dy);
      write(text, X(x), Y(y) + dy, 20);
    }
    ctx.restore();
  }

  const places = { spec, around, at, X, Y, M, facing, store, foyer, planters, ducts, labels, width, height };
  if (floorOnly) return places;

  // The page heading.
  ctx.fillStyle = '#dcdedd';
  ctx.fillRect(0, 0, width, head - 20);
  write('3 BHK', 70, 66, 62, '#24482f', 700, 'left', 'Avenir Next, Arial, sans-serif');
  write('UNIT PLAN', 72, 120, 36, '#4a4b4d', 400, 'left', 'Avenir Next, Arial, sans-serif');
  write(`TYPE - ${type}`, width - 70, 40, 30, '#4a4b4d', 400, 'right', 'Avenir Next, Arial, sans-serif');
  write(sheet.block, width - 70, 86, 48, '#24482f', 700, 'right', 'Avenir Next, Arial, sans-serif');
  write(`UNIT - ${sheet.unit}`, width - 70, 132, 30, '#4a4b4d', 400, 'right', 'Avenir Next, Arial, sans-serif');
  return places;
}
