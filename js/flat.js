// The five 3 BHK unit types, traced from the unit plans in the developer's brochure.
// Coordinates are pixels in each traced image; `ppm` is pixels per metre, from the printed room sizes.
// Every plan is stored with its balcony on the left (-x). Types 03 and 04 are mirror images,
// so one tracing serves both. Pure data and geometry.
//
// Furniture directions ('n', 's', 'e', 'w') point towards the piece's back: headboard, backrest or wall.

const size = (feet) => feet;
const room = (name, dims, area) => ({ name, size: size(dims), area });

// ---------- type 01 ----------
const TYPE1 = {
  type: '01',
  ppm: 82,
  walls: [
    [630, 146, 640, 320], [630, 146, 997, 156], [988, 146, 997, 250], [630, 196, 997, 206],
    [810, 206, 818, 311], [630, 311, 748, 320], [808, 311, 997, 320], [988, 307, 997, 461],
    [997, 196, 1077, 206], [1197, 196, 1443, 206], [1384, 206, 1394, 460], [1068, 452, 1394, 461],
    [680, 320, 691, 380], [680, 500, 691, 574], [988, 461, 997, 483], [988, 551, 997, 580], [632, 560, 997, 574],
    [729, 574, 740, 638], [729, 758, 740, 828], [988, 645, 997, 828], [729, 820, 997, 828],
    [831, 828, 842, 855], [831, 1070, 842, 1106], [680, 1096, 1250, 1106], [1240, 880, 1250, 1006], [1240, 1090, 1250, 1106],
    [1071, 461, 1078, 505], [1213, 461, 1221, 574], [1071, 566, 1221, 574],
    [1213, 566, 1224, 574], [1375, 566, 1394, 574], [1381, 461, 1394, 890], [1250, 880, 1394, 890],
  ],
  windows: [[1077, 196, 1197, 206], [680, 380, 691, 500], [729, 638, 740, 758], [1283, 566, 1375, 574]],
  doors: [
    [748, 311, 808, 320], [988, 250, 997, 307], [997, 452, 1068, 461], [988, 483, 997, 551],
    [988, 580, 997, 645], [831, 855, 842, 1070], [1071, 505, 1078, 566], [1224, 566, 1283, 574], [1240, 1006, 1250, 1090],
  ],
  rails: [[729, 828, 740, 1096], [729, 1096, 831, 1106]],
  rooms: [
    room('Drawing room', "16'0\" x 11'0\"", [842, 828, 1240, 1096]),
    room('Balcony', "4'0\" x 11'0\"", [740, 828, 831, 1096]),
    room('Kitchen / dining', "15'3\" x 10'0\"", [997, 574, 1381, 828]),
    room('Bedroom 1', "10'0\" x 10'0\"", [740, 574, 988, 820]),
    room('Bedroom 2', "12'0\" x 10'0\"", [691, 320, 988, 560]),
    room('Bedroom 3', "15'6\" x 10'0\"", [997, 206, 1384, 452]),
    room('Toilet (bed 2)', "7'0\" x 4'3\"", [640, 206, 810, 311]),
    room('Toilet (bed 3)', "7'0\" x 4'3\"", [818, 206, 988, 311]),
    room('Common toilet', "5'6\" x 4'3\"", [1078, 461, 1213, 566]),
    room('Wash', "6'3\" x 4'3\"", [1221, 461, 1381, 566]),
  ],
  extra: [[997, 461, 1071, 574], [997, 828, 1250, 880], [1250, 956, 1395, 1102], [1250, 820, 1381, 880]],
  start: { x: 1190, y: 1048 },
  leaves: [
    [803, 253, 807, 310], [930, 303, 987, 307], [999, 390, 1003, 451], [926, 547, 987, 551],
    [926, 581, 987, 585], [1079, 560, 1136, 564], [1278, 509, 1282, 565], [1160, 1089, 1239, 1093],
  ],
  beds: [[[1120, 316, 1255, 450], 's'], [[740, 429, 876, 558], 's'], [[794, 684, 929, 818], 's']],
  sideTables: [
    [1072, 415, 1118, 450], [1258, 415, 1306, 450], [694, 529, 738, 558], [878, 529, 911, 558],
    [743, 783, 792, 818], [931, 783, 984, 818],
  ],
  wardrobes: [[[1221, 207, 1382, 254], 'n'], [[940, 321, 987, 475], 'e'], [[741, 575, 888, 627], 'n']],
  dressers: [[[998, 207, 1076, 234], 'n'], [[812, 321, 938, 343], 'n']],
  sofas: [[[863, 842, 1047, 894], 'n'], [[857, 952, 913, 1034], 'w'], [[857, 1036, 1088, 1094], 's']],
  coffee: [947, 939, 1037, 993],
  tv: [[1215, 832, 1240, 963], 'e'],
  dining: [[998, 732, 1110, 806], 'e'],
  counters: [[[1319, 575, 1381, 880], 'e'], [[1251, 822, 1319, 880], 's']],
  sink: [1346, 627],
  hob: [1347, 735],
  fridge: [[1156, 575, 1218, 627], 'n'],
  cabinet: [[1072, 575, 1152, 610], 'n'],
  toilets: [[728, 241, 'n'], [906, 241, 'n'], [1150, 495, 'n']],
  basins: [[785, 228, 'n'], [963, 228, 'n'], [1101, 484, 'n']],
  showers: [[644, 275, 'w'], [822, 224, 'w'], [1210, 540, 'e']],
  washer: [1348, 538, 'e'],
};

// ---------- type 02 ----------
const TYPE2 = {
  type: '02',
  ppm: 101.7,
  walls: [
    [246, 44, 958, 57], [434, 57, 448, 88], [434, 360, 448, 394], [946, 57, 958, 63], [946, 168, 958, 405],
    [946, 316, 1140, 328], [1116, 316, 1140, 722], [308, 394, 642, 406], [308, 406, 320, 485], [308, 632, 320, 712],
    [630, 406, 642, 627], [630, 713, 642, 742], [185, 700, 320, 726], [320, 712, 642, 726],
    [246, 726, 258, 785], [246, 880, 258, 958], [630, 828, 642, 1044], [246, 1032, 642, 1044],
    [40, 938, 258, 952], [40, 938, 52, 1190], [100, 952, 112, 1172], [246, 1030, 258, 1190], [40, 1172, 258, 1190],
    [406, 1044, 418, 1188], [406, 1175, 642, 1188], [630, 1044, 642, 1050], [630, 1135, 642, 1188],
    [732, 713, 926, 727], [732, 727, 744, 732], [732, 800, 744, 868], [912, 727, 924, 856],
    [728, 856, 1140, 868], [1000, 714, 1128, 726], [1116, 722, 1128, 856],
    [642, 856, 645, 868], [1128, 856, 1140, 948], [1128, 1100, 1140, 1188], [642, 1176, 1140, 1188],
    [952, 44, 1140, 57], [1128, 57, 1140, 316],
  ],
  windows: [[308, 485, 320, 632], [246, 785, 258, 880], [1128, 948, 1140, 1100]],
  doors: [
    [434, 88, 448, 360], [946, 63, 958, 168], [630, 627, 642, 713], [630, 742, 642, 828], [246, 958, 258, 1030],
    [630, 1050, 642, 1135], [732, 732, 744, 800], [645, 856, 728, 868], [926, 712, 1000, 726],
  ],
  rails: [[308, 57, 320, 394]],
  rooms: [
    room('Drawing room', "16'0\" x 11'0\"", [448, 57, 946, 405]),
    room('Balcony', "4'0\" x 11'0\"", [320, 57, 434, 394]),
    room('Kitchen / dining', "15'3\" x 10'0\"", [642, 405, 1116, 712]),
    room('Bedroom 1', "10'0\" x 10'0\"", [320, 406, 630, 712]),
    room('Bedroom 2', "12'0\" x 10'0\"", [258, 726, 630, 1032]),
    room('Bedroom 3', "15'6\" x 10'0\"", [642, 868, 1128, 1176]),
    room('Toilet (bed 2)', "7'0\" x 4'3\"", [112, 952, 246, 1172]),
    room('Toilet (bed 3)', "7'0\" x 4'3\"", [418, 1044, 630, 1175]),
    room('Common toilet', "5'6\" x 4'3\"", [744, 727, 912, 856]),
    room('Wash', "6'3\" x 4'3\"", [924, 726, 1116, 856]),
  ],
  extra: [[642, 712, 732, 868], [958, 57, 1128, 316]],
  start: { x: 900, y: 270 },
  leaves: [
    [842, 58, 944, 64], [550, 706, 630, 712], [550, 742, 630, 748], [645, 868, 651, 948],
    [178, 958, 246, 964], [560, 1050, 630, 1056], [744, 728, 814, 734], [926, 726, 932, 800],
  ],
  beds: [[[320, 477, 490, 647], 'w'], [[320, 732, 490, 893], 'n'], [[794, 872, 965, 1037], 'n']],
  sideTables: [
    [320, 410, 365, 475], [320, 649, 365, 710], [260, 728, 318, 770], [492, 728, 535, 770],
    [736, 870, 792, 912], [967, 870, 1126, 912],
  ],
  wardrobes: [[[570, 406, 630, 590], 'e'], [[570, 838, 630, 1030], 'e'], [[922, 1115, 1128, 1176], 's']],
  dressers: [[[408, 1003, 570, 1032], 's'], [[642, 1145, 915, 1176], 's']],
  sofas: [[[534, 62, 755, 133], 'n'], [[452, 62, 534, 241], 'w'], [[480, 310, 712, 380], 's']],
  coffee: [579, 187, 671, 245],
  tv: [[915, 207, 945, 385], 'e'],
  dining: [[642, 422, 783, 515], 'e'],
  counters: [[[1045, 405, 1116, 712], 'e'], [[958, 328, 1116, 405], 'n']],
  sink: [1080, 645],
  hob: [1080, 510],
  fridge: [[840, 650, 918, 712], 's'],
  cabinet: [[734, 668, 835, 712], 's'],
  toilets: [[150, 1055, 'w'], [525, 1150, 's'], [835, 822, 's']],
  basins: [[134, 982, 'w'], [602, 1150, 's'], [770, 832, 's']],
  showers: [[118, 1130, 'w'], [430, 1140, 'w'], [905, 757, 'e']],
  washer: [1082, 757, 'e'],
};

// ---------- types 03 and 04 (traced from type 03, then flipped to put the balcony on the left) ----------
const TYPE3 = {
  type: '03',
  ppm: 109.4,
  walls: [
    [226, 42, 920, 55], [770, 55, 783, 90], [770, 385, 783, 418], [226, 55, 238, 62], [226, 178, 238, 428],
    [50, 336, 238, 350], [62, 350, 76, 955], [566, 418, 920, 430], [566, 418, 578, 665], [566, 750, 578, 775],
    [566, 757, 920, 770], [906, 430, 920, 512], [906, 670, 920, 855], [906, 1015, 920, 1425],
    [566, 860, 578, 1181], [566, 1164, 750, 1176], [830, 1164, 920, 1176],
    [208, 942, 474, 955], [562, 942, 578, 955], [208, 942, 221, 1425], [566, 1258, 578, 1425],
    [737, 1164, 748, 1412], [566, 1412, 920, 1425], [208, 1412, 310, 1425], [465, 1412, 566, 1425],
    [62, 758, 184, 770], [262, 758, 468, 770], [266, 770, 278, 955], [62, 940, 468, 955],
    [457, 855, 468, 942], [50, 42, 62, 350], [50, 42, 226, 55],
  ],
  windows: [[906, 512, 920, 670], [906, 855, 920, 1015], [310, 1412, 465, 1425]],
  doors: [
    [770, 90, 783, 385], [226, 62, 238, 178], [566, 665, 578, 750], [566, 775, 578, 860], [750, 1164, 830, 1176],
    [474, 942, 562, 955], [566, 1181, 578, 1258], [457, 770, 468, 855], [184, 758, 262, 770],
  ],
  rails: [[906, 55, 920, 418]],
  rooms: [
    room('Drawing room', "16'0\" x 11'0\"", [238, 55, 770, 428]),
    room('Balcony', "4'0\" x 11'0\"", [783, 55, 906, 418]),
    room('Kitchen / dining', "14'9\" x 10'0\"", [76, 428, 566, 758]),
    room('Bedroom 1', "10'0\" x 10'0\"", [578, 430, 906, 757]),
    room('Bedroom 2', "10'0\" x 12'0\"", [578, 770, 906, 1164]),
    room('Bedroom 3', "10'6\" x 14'0\"", [221, 955, 566, 1412]),
    room('Toilet (bed 2)', "4'9\" x 7'3\"", [748, 1176, 906, 1412]),
    room('Toilet (bed 3)', "4'9\" x 7'3\"", [578, 1176, 737, 1412]),
    room('Common toilet', "5'6\" x 5'3\"", [278, 770, 457, 940]),
    room('Wash', "5'9\" x 5'3\"", [76, 770, 266, 940]),
  ],
  extra: [[468, 757, 566, 942], [62, 55, 226, 336]],
  start: { x: 285, y: 270 },
  leaves: [
    [238, 58, 350, 64], [578, 743, 662, 749], [578, 854, 660, 860], [554, 955, 560, 1040],
    [578, 1252, 650, 1258], [752, 1176, 758, 1255], [386, 775, 457, 781], [258, 770, 264, 845],
  ],
  beds: [[[650, 432, 832, 610], 'n'], [[724, 908, 903, 1090], 'e'], [[308, 1222, 490, 1410], 's']],
  sideTables: [
    [580, 432, 648, 478], [834, 432, 904, 478], [860, 837, 906, 906], [860, 1092, 906, 1162],
    [224, 1355, 306, 1410], [492, 1355, 564, 1410],
  ],
  wardrobes: [[[708, 693, 906, 757], 's'], [[692, 771, 906, 835], 'n'], [[222, 955, 286, 1158], 'w']],
  dressers: [[[578, 908, 610, 1150], 'w'], [[286, 955, 468, 985], 'n']],
  sofas: [[[444, 62, 676, 137], 'n'], [[676, 62, 750, 252], 'e'], [[503, 335, 755, 410], 's']],
  coffee: [519, 195, 617, 257],
  tv: [[238, 200, 265, 405], 'w'],
  dining: [[415, 466, 556, 564], 'w'],
  counters: [[[76, 428, 141, 758], 'w'], [[76, 350, 221, 428], 'n']],
  sink: [108, 682],
  hob: [108, 540],
  fridge: [[268, 692, 348, 757], 's'],
  cabinet: [[350, 712, 466, 757], 's'],
  toilets: [[876, 1283, 'e'], [705, 1283, 'e'], [322, 905, 's']],
  basins: [[882, 1205, 'e'], [712, 1205, 'e'], [415, 915, 's']],
  showers: [[890, 1368, 'e'], [722, 1368, 'e'], [292, 823, 'w']],
  washer: [230, 903, 'e'],
};

// ---------- type 05 ----------
const TYPE5 = {
  type: '05',
  ppm: 113,
  walls: [
    [36, 47, 602, 61], [36, 47, 50, 182], [36, 168, 118, 182], [105, 116, 614, 130], [105, 116, 118, 445],
    [355, 130, 367, 325], [105, 312, 135, 325], [218, 312, 614, 325], [602, 47, 614, 135], [602, 217, 614, 590],
    [602, 116, 705, 130], [870, 116, 975, 130], [960, 47, 975, 555], [602, 543, 618, 557], [712, 543, 975, 557],
    [105, 610, 118, 716], [602, 688, 614, 716], [36, 672, 118, 716], [105, 704, 614, 716],
    [240, 716, 254, 805], [240, 970, 254, 1074], [603, 815, 615, 1074], [603, 704, 615, 720], [240, 1062, 615, 1074],
    [383, 1074, 397, 1108], [383, 1420, 397, 1450], [171, 1450, 968, 1465], [955, 1060, 968, 1326], [955, 1418, 968, 1465],
    [968, 1146, 1158, 1160], [1143, 473, 1158, 1160], [975, 473, 1158, 485],
    [718, 557, 730, 620], [718, 700, 730, 716], [918, 557, 930, 704], [718, 704, 935, 716], [1015, 704, 1143, 716],
  ],
  windows: [[705, 116, 870, 130], [105, 445, 118, 610], [240, 805, 254, 970]],
  doors: [
    [383, 1108, 397, 1420], [955, 1326, 968, 1418], [603, 720, 615, 815], [602, 590, 614, 688], [618, 543, 712, 557],
    [135, 312, 218, 325], [602, 135, 614, 217], [718, 620, 730, 700], [935, 704, 1015, 716],
  ],
  rails: [[240, 1074, 254, 1450], [240, 1450, 383, 1465]],
  rooms: [
    room('Drawing room', "16'0\" x 11'0\"", [397, 1074, 955, 1450]),
    room('Balcony', "4'0\" x 11'0\"", [254, 1074, 383, 1450]),
    room('Kitchen / dining', "15'3\" x 10'0\"", [615, 716, 1143, 1062]),
    room('Bedroom 1', "10'0\" x 10'0\"", [254, 716, 603, 1062]),
    room('Bedroom 2', "14'0\" x 11'0\"", [118, 325, 602, 704]),
    room('Bedroom 3', "10'0\" x 12'0\"", [614, 130, 960, 543]),
    room('Toilet (bed 2)', "6'9\" x 5'3\"", [118, 130, 355, 312]),
    room('Toilet (bed 3)', "6'9\" x 5'3\"", [367, 130, 602, 312]),
    room('Common toilet', "5'6\" x 4'3\"", [730, 557, 918, 704]),
    room('Wash', "6'3\" x 4'3\"", [930, 557, 1143, 704]),
  ],
  extra: [[614, 557, 718, 716], [615, 1062, 955, 1074], [968, 1160, 1150, 1465]],
  start: { x: 900, y: 1372 },
  leaves: [
    [838, 1441, 953, 1447], [512, 722, 600, 728], [512, 682, 600, 688], [618, 455, 624, 543],
    [135, 232, 141, 312], [522, 212, 600, 218], [730, 694, 808, 700], [935, 626, 941, 702],
  ],
  beds: [[[770, 198, 958, 390], 'e'], [[208, 515, 400, 700], 's'], [[338, 872, 528, 1060], 's']],
  sideTables: [
    [912, 132, 958, 196], [912, 392, 958, 473], [122, 653, 206, 702], [402, 653, 492, 702],
    [256, 1012, 336, 1060], [530, 1012, 601, 1060],
  ],
  wardrobes: [[[718, 477, 960, 543], 's'], [[535, 325, 602, 577], 'e'], [[256, 716, 461, 783], 'n']],
  dressers: [[[614, 222, 648, 412], 'w'], [[224, 325, 402, 348], 'n']],
  sofas: [[[408, 1085, 670, 1163], 'n'], [[408, 1245, 495, 1365], 'w'], [[408, 1365, 740, 1445], 's']],
  coffee: [545, 1240, 647, 1305],
  tv: [[920, 1080, 955, 1295], 'e'],
  dining: [[615, 938, 773, 1042], 'e'],
  counters: [[[1075, 716, 1143, 1060], 'e'], [[968, 1060, 1143, 1146], 's']],
  sink: [1108, 793],
  hob: [1108, 945],
  fridge: [[838, 718, 922, 788], 'n'],
  cabinet: [[718, 718, 832, 766], 'n'],
  toilets: [[232, 170, 'n'], [488, 268, 's'], [830, 600, 'n']],
  basins: [[150, 160, 'n'], [567, 285, 's'], [757, 582, 'n']],
  showers: [[320, 150, 'n'], [383, 185, 'w'], [900, 668, 'e']],
  washer: [1086, 668, 'e'],
};

/** The same plan seen in a mirror, left to right. */
function mirrorX(spec, width) {
  const x = (v) => width - v;
  const rect = ([x1, y1, x2, y2]) => [x(x2), y1, x(x1), y2];
  const dir = (d) => ({ e: 'w', w: 'e' })[d] ?? d;
  const piece = ([r, d]) => [rect(r), dir(d)];
  const point = ([px, py, d]) => (d ? [x(px), py, dir(d)] : [x(px), py]);
  const out = { ...spec, start: { x: x(spec.start.x), y: spec.start.y } };
  for (const key of ['walls', 'windows', 'doors', 'rails', 'extra', 'leaves', 'sideTables']) out[key] = spec[key].map(rect);
  for (const key of ['beds', 'wardrobes', 'dressers', 'sofas', 'counters']) out[key] = spec[key].map(piece);
  for (const key of ['tv', 'dining', 'fridge', 'cabinet']) out[key] = piece(spec[key]);
  for (const key of ['toilets', 'basins', 'showers']) out[key] = spec[key].map(point);
  for (const key of ['sink', 'hob', 'washer']) out[key] = point(spec[key]);
  out.coffee = rect(spec.coffee);
  out.rooms = spec.rooms.map((r) => ({ ...r, area: rect(r.area) }));
  return out;
}

const within = ([x1, y1, x2, y2], x, y) => x >= x1 && x <= x2 && y >= y1 && y <= y2;
/** A w x d metre footprint centred on a point, as a rectangle. */
const around = ([x, y], w, d, ppm) => [x - (w * ppm) / 2, y - (d * ppm) / 2, x + (w * ppm) / 2, y + (d * ppm) / 2];

/**
 * The drawing room as the brochure's render shows it: a slat television wall beside the balcony door,
 * facing a long sofa that ends in a chaise, with the glazing left clear between them.
 */
function asInBrochure(spec) {
  const [x1, y1, x2, y2] = spec.rooms.find((r) => r.name === 'Drawing room').area;
  const p = spec.ppm;
  const diningNorth = spec.dining[0][1] < y1;
  // The traced room runs a little into some walls, which would bury the television wall: find the true face.
  const behind = spec.walls.filter(([ax, ay, bx, by]) => ax < x1 + 1.65 * p && bx > x1 + 0.15 * p && (diningNorth ? ay < y1 + 2 && by > y1 && by - y1 < 0.3 * p : by > y2 - 2 && ay < y2 && y2 - ay < 0.3 * p));
  const face = diningNorth ? Math.max(y1, ...behind.map((w) => w[3])) : Math.min(y2, ...behind.map((w) => w[1]));
  // Metres from the balcony end and from the wall on the dining side.
  const rect = (a, b, c, d) => {
    const [top, bottom] = diningNorth ? [face + b * p, face + d * p] : [face - d * p, face - b * p];
    return [x1 + a * p, top, x1 + c * p, bottom].map(Math.round);
  };
  const depth = (diningNorth ? y2 - face : face - y1) / p; // the sofa stays against its own wall
  const [near, far] = diningNorth ? ['n', 's'] : ['s', 'n'];
  return {
    ...spec,
    tv: [rect(0.15, 0, 1.65, 0.3), near],
    feature: spec.tv, // the moulded wall with the gilded disc, where the plan drew the television
    sofas: [[rect(0.75, depth - 0.82, 3.25, depth - 0.02), far]],
    chaise: rect(0.12, depth - 1.45, 0.75, depth - 0.02),
    coffee: rect(1.5, depth - 1.95, 2.25, depth - 1.2),
  };
}

// ---------- bedrooms, arranged and viewed as in the brochure's render ----------

// Type 01's master bedroom has the render's shape, so it is set out by hand: where the picture is taken
// from (yaw 0 looks north), the wardrobe wall ahead and the television unit beyond the window.
const MASTER_01 = {
  view: { x: 1008, y: 302, yaw: -Math.PI / 2 },
  wardrobe: [[1337, 207, 1383, 452], 'e'],
  dresser: [[1208, 207, 1322, 240], 'n'],
};

// Looking this way keeps a headboard on the right, as the render does.
const ALONG = { s: 'e', w: 's', n: 'w', e: 'n' };
const OPPOSITE_WALL = { n: 's', s: 'n', e: 'w', w: 'e' };
const YAW = { n: 0, w: Math.PI / 2, s: Math.PI, e: -Math.PI / 2 };
const middle = ([x1, y1, x2, y2]) => [(x1 + x2) / 2, (y1 + y2) / 2];
const overlap = (a, b) => a[0] < b[2] && a[2] > b[0] && a[1] < b[3] && a[3] > b[1];
const grow = ([x1, y1, x2, y2], by) => [x1 - by, y1 - by, x2 + by, y2 + by];

/** The strip `deep` pixels in from one wall of a room, between `from` and `to` along that wall. */
function strip([x1, y1, x2, y2], wall, deep, from, to) {
  if (wall === 'n') return [from, y1, to, y1 + deep];
  if (wall === 's') return [from, y2 - deep, to, y2];
  if (wall === 'w') return [x1, from, x1 + deep, to];
  return [x2 - deep, from, x2, to];
}

/** The longest stretches of a wall with nothing in front of them, as [from, to]. */
function freeRuns(area, wall, deep, obstacles) {
  const flat = wall === 'n' || wall === 's';
  const [start, end] = flat ? [area[0], area[2]] : [area[1], area[3]];
  const taken = obstacles
    .filter((o) => overlap(o, strip(area, wall, deep, start, end)))
    .map((o) => (flat ? [o[0], o[2]] : [o[1], o[3]]))
    .sort((a, b) => a[0] - b[0]);
  const runs = [];
  let at = start;
  for (const [from, to] of taken) {
    if (from > at) runs.push([at, Math.min(from, end)]);
    at = Math.max(at, to);
  }
  if (at < end) runs.push([at, end]);
  return runs.sort((a, b) => b[1] - b[0] - (a[1] - a[0]));
}

/**
 * Where a bedroom allows it, put a wardrobe across the far wall of the view and a television unit
 * facing the bed. Doors keep the space to open, and there is room left to walk round.
 */
function arrangeBedroom(spec, room, taken) {
  const p = spec.ppm;
  const { area } = room;
  const here = (r) => within(area, ...middle(r));
  const bed = spec.beds.find(([r]) => here(r));
  if (!bed) return spec;
  const [bedRect, head] = bed;
  const ahead = ALONG[head];
  const entries = [...spec.doors.map((d) => grow(d, 0.75 * p)), ...spec.leaves.map((l) => grow(l, 0.1 * p))];
  const fixed = [bedRect, ...spec.sideTables.filter(here), ...spec.windows.map((w) => grow(w, 0.15 * p)), ...entries];
  let next = spec;

  const wardrobe = spec.wardrobes.find(([r]) => here(r));
  const run = freeRuns(area, ahead, 0.56 * p, [...fixed, ...taken])[0];
  if (wardrobe && run && run[1] - run[0] >= 1.2 * p) {
    const moved = [strip(area, ahead, Math.round(0.52 * p), run[0], Math.min(run[1], run[0] + 2.6 * p)), ahead];
    next = { ...next, wardrobes: next.wardrobes.map((w) => (w === wardrobe ? moved : w)) };
  }

  if (!spec.dressers.some(([r]) => here(r))) {
    const wall = OPPOSITE_WALL[head];
    const [x1, y1, x2, y2] = bedRect;
    const gap = { n: y1 - area[1], s: area[3] - y2, w: x1 - area[0], e: area[2] - x2 }[wall];
    const clear = [bedRect, ...entries, ...next.wardrobes.map(([r]) => r).filter(here), ...taken];
    const spot = freeRuns(area, wall, 0.4 * p, clear)[0];
    if (gap >= 0.9 * p && spot && spot[1] - spot[0] >= 1 * p) {
      const length = Math.min(1.3 * p, spot[1] - spot[0]);
      const atStart = ahead === 'n' || ahead === 'w'; // as far along the view as it will go
      const from = atStart ? spot[0] : spot[1] - length;
      next = { ...next, dressers: [...next.dressers, [strip(area, wall, Math.round(0.36 * p), from, from + length), wall]] };
    }
  }
  return next;
}

function withBedrooms(spec) {
  const bedrooms = spec.rooms.filter((r) => /^Bedroom/.test(r.name));
  let next = spec;
  for (const room of bedrooms) {
    if (spec.type === '01' && room.name === 'Bedroom 3') {
      const swap = (pieces, piece) => [...pieces.filter(([r]) => !within(room.area, ...middle(r))), piece];
      next = { ...next, wardrobes: swap(next.wardrobes, MASTER_01.wardrobe), dressers: swap(next.dressers, MASTER_01.dresser) };
    } else {
      next = arrangeBedroom(next, room, spec.sideTables);
    }
  }
  // Windows are drawn full height, as in the render, except behind a bed's headboard.
  const behindBed = (w) => next.beds.some(([r, dir]) => overlap(grow(w, 0.3 * spec.ppm), strip(r, dir, 2, ...(dir === 'n' || dir === 's' ? [r[0], r[2]] : [r[1], r[3]]))));
  const tall = next.windows.filter((w) => bedrooms.some((r) => overlap(grow(w, 4), r.area)) && !behindBed(w));
  return { ...next, tall };
}

/** The plan page's own arrangement: nothing moved, only the windows sorted into tall and ordinary. */
function asTraced(spec) {
  const bedrooms = spec.rooms.filter((r) => /^Bedroom/.test(r.name));
  const behindBed = (w) => spec.beds.some(([r, dir]) => overlap(grow(w, 0.3 * spec.ppm), strip(r, dir, 2, ...(dir === 'n' || dir === 's' ? [r[0], r[2]] : [r[1], r[3]]))));
  const tall = spec.windows.filter((w) => bedrooms.some((r) => overlap(grow(w, 4), r.area)) && !behindBed(w));
  return { ...spec, tall, style: 'plan' };
}

/** Stand back from the main counter, facing it, to see the kitchen with its wall cabinets. */
function kitchenView(plan) {
  const p = plan.ppm;
  const room = plan.rooms.find((r) => r.name === 'Kitchen / dining');
  const [rect, dir] = plan.counters[0];
  const [cx, cy] = middle(rect);
  const [dx, dy] = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[dir];
  let best = null;
  const [x1, y1, x2, y2] = room.area;
  for (let x = x1; x <= x2; x += p / 10) {
    for (let y = y1; y <= y2; y += p / 10) {
      if (!plan.canStand(x, y, 0.14)) continue;
      const back = ((cx - x) * dx + (cy - y) * dy) / p;
      const aside = Math.abs((cx - x) * dy - (cy - y) * dx) / p;
      const score = Math.min(back, plan.style === 'plan' ? 2.6 : 1.8) - aside * 0.8; // near enough to see the counter
      if (!best || score > best.score) best = { x, y, score };
    }
  }
  return best && { x: best.x, y: best.y, yaw: YAW[dir], pitch: plan.style === 'plan' ? -0.14 : -0.22, eye: 1.55, fov: plan.style === 'plan' ? 72 : 52 };
}

/** Does the straight line from a to b pass through the rectangle? */
function crosses(a, b, [x1, y1, x2, y2]) {
  for (let t = 0; t <= 1; t += 0.02) {
    if (within([x1 - 4, y1 - 4, x2 + 4, y2 + 4], a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t)) return true;
  }
  return false;
}

/** A spot in a small room from which its open door does not hide the fixture at (mx, my). */
function fixtureView(plan, room, [mx, my], back) {
  const step = plan.ppm / 20;
  const [x1, y1, x2, y2] = room.area;
  let best = null;
  for (let x = x1; x <= x2; x += step) {
    for (let y = y1; y <= y2; y += step) {
      const far = Math.hypot(mx - x, my - y);
      // With `back` given, stand in front of the fixture so that its face shows.
      if (back) {
        const [bx, by] = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[back];
        if ((mx - x) * bx + (my - y) * by < 0.3 * plan.ppm) continue;
      }
      if ((best && far <= best.far) || !plan.canStand(x, y, 0.12) || plan.leaves.some((l) => crosses([x, y], [mx, my], l))) continue;
      best = { x, y, far };
    }
  }
  return best && { x: best.x, y: best.y, yaw: Math.atan2(best.x - mx, best.y - my), pitch: -0.42, eye: 1.6, fov: 78 };
}

function wetViews(plan) {
  const views = {};
  for (const room of plan.rooms.filter((r) => /toilet|Wash/i.test(r.name))) {
    const target = room.name === 'Wash' ? plan.washer : plan.basins.find(([x, y]) => within(room.area, x, y));
    const front = plan.style === 'plan' && room.name === 'Wash' && fixtureView(plan, room, target, target[2]);
    const view = front || (target && fixtureView(plan, room, target));
    if (view) views[room.name] = view;
  }
  return views;
}

/** Stand in the balcony door and look out over the table and both chairs, as the render does. */
function balconyView(plan) {
  const [x1, y1, x2, y2] = plan.rooms.find((r) => r.name === 'Balcony').area;
  const p = plan.ppm;
  const middleY = (y1 + y2) / 2;
  const asides = plan.style === 'plan' ? [0, 0.4, -0.4, 0.7, -0.7, 1, -1] : [0];
  // First from just inside the door, moving along it; only then from out on the balcony.
  for (const [from, to] of [[0.3, 0.15], [0.3, -0.3]]) {
    for (const aside of asides) {
      const py = middleY + aside * p;
      for (let out = from; out >= to; out -= 0.05) {
        const x = x2 + out * p;
        if (plan.canStand(x, py, 0.05)) return { x, y: py, yaw: Math.PI / 2, pitch: -0.36, eye: 1.65, fov: 80 };
      }
    }
  }
  return null;
}

/** For each bedroom, where to stand to see it as the render does: level, along the headboard wall. */
function bedroomViews(plan) {
  const p = plan.ppm;
  const views = {};
  for (const room of plan.rooms.filter((r) => /^Bedroom/.test(r.name))) {
    if (plan.style !== 'plan' && plan.type === '01' && room.name === 'Bedroom 3') { views[room.name] = MASTER_01.view; continue; }
    const [x1, y1, x2, y2] = room.area;
    const here = ([r]) => within(room.area, ...middle(r));
    const bed = plan.beds.find(here);
    if (!bed) continue;
    const [bedX, bedY] = middle(bed[0]);
    const wardrobe = plan.wardrobes.find(here);
    let best = null;
    for (const [ahead, rank] of [[ALONG[bed[1]], 1], [OPPOSITE_WALL[ALONG[bed[1]]], 0]]) {
      const [dx, dy] = { n: [0, -1], s: [0, 1], e: [1, 0], w: [-1, 0] }[ahead];
      for (let x = x1; x <= x2; x += p / 10) {
        for (let y = y1; y <= y2; y += p / 10) {
          if (!plan.canStand(x, y, 0.14)) continue;
          const toBed = ((bedX - x) * dx + (bedY - y) * dy) / p; // metres ahead to the bed
          const aside = Math.abs((bedX - x) * dy - (bedY - y) * dx) / p;
          const toWardrobe = wardrobe ? ((middle(wardrobe[0])[0] - x) * dx + (middle(wardrobe[0])[1] - y) * dy) / p : 0;
          // Standing right beside a wardrobe or an open door would fill the picture with it, and close to
          // the headboard wall the hanging lamp gets in the way. What is behind the camera is unseen.
          let blocked = Math.max(0, 0.8 - aside) * 5;
          for (const r of [wardrobe?.[0], ...plan.leaves].filter(Boolean)) {
            const [mx, my] = middle(r);
            if ((mx - x) * dx + (my - y) * dy < -0.2 * p) continue;
            const gap = Math.hypot(Math.max(r[0] - x, 0, x - r[2]), Math.max(r[1] - y, 0, y - r[3])) / p;
            blocked += Math.max(0, 1 - gap) * 4;
          }
          const score = Math.min(toBed, 2.2) * 2 - Math.abs(aside - 1) + Math.min(toWardrobe, 3) * 0.5 + rank * 0.6 - blocked;
          if (!best || score > best.score) best = { x, y, yaw: YAW[ahead], score };
        }
      }
    }
    if (best) views[room.name] = { x: best.x, y: best.y, yaw: best.yaw };
  }
  return views;
}

/**
 * The drawing room as the brochure's picture frames it: from the far end of the room, looking down it to the
 * balcony glass, with the television wall on one side and the long sofa on the other.
 */
function drawingView(plan) {
  const p = plan.ppm;
  const [x1, y1, x2, y2] = plan.rooms.find((r) => r.name === 'Drawing room').area;
  const toSofa = Math.sign(middle(plan.sofas[0][0])[1] - middle(plan.tv[0])[1]);
  const midY = (y1 + y2) / 2;
  const target = [x1 + 0.9 * p, midY - toSofa * 0.25 * p];
  const stand = midY + toSofa * 0.15 * p; // a little to the sofa's side, so the television wall opens up
  let best = null;
  for (let x = x1; x <= x2 + 0.4 * p; x += p / 20) {
    for (let y = y1; y <= y2; y += p / 20) {
      if (!plan.canStand(x, y, 0.1)) continue;
      const score = Math.min((x - x1) / p, 4.4) - Math.abs(y - stand) / p;
      if (!best || score > best.score) best = { x, y, score };
    }
  }
  return best && { x: best.x, y: best.y, yaw: Math.atan2(best.x - target[0], best.y - target[1]), pitch: -0.1, eye: 1.45, fov: 80 };
}

/** A bedroom as the plan furnishes it: from as far off as the room allows, with bed and wardrobe both in sight. */
function planBedroomViews(plan) {
  const p = plan.ppm;
  const views = {};
  for (const room of plan.rooms.filter((r) => /^Bedroom/.test(r.name))) {
    const [x1, y1, x2, y2] = room.area;
    const here = ([r]) => within(room.area, ...middle(r));
    const bed = plan.beds.find(here);
    if (!bed) continue;
    const marks = [bed[0], plan.wardrobes.find(here)?.[0]].filter(Boolean).map(middle);
    let best = null;
    for (let x = x1; x <= x2; x += p / 10) {
      for (let y = y1; y <= y2; y += p / 10) {
        if (!plan.canStand(x, y, 0.14)) continue;
        const bearings = marks.map(([mx, my]) => Math.atan2(x - mx, y - my));
        const [a, b = a] = bearings;
        const spread = Math.abs(Math.atan2(Math.sin(b - a), Math.cos(b - a)));
        const far = marks.reduce((sum, [mx, my]) => sum + Math.min(Math.hypot(mx - x, my - y) / p, 3), 0);
        const door = plan.leaves.some((l) => Math.hypot(Math.max(l[0] - x, 0, x - l[2]), Math.max(l[1] - y, 0, y - l[3])) < 0.45 * p);
        const score = far - spread * 2 - (door ? 2 : 0);
        if (!best || score > best.score) best = { x, y, score, yaw: a + Math.atan2(Math.sin(b - a), Math.cos(b - a)) / 2 };
      }
    }
    if (best) views[room.name] = { x: best.x, y: best.y, yaw: best.yaw, pitch: -0.24, eye: 1.6, fov: 82 };
  }
  return views;
}

/** Add the things worked out from the tracing: metres, furniture you bump into, and where you can stand. */
function prepare(spec) {
  const { ppm } = spec;
  const xs = spec.rooms.flatMap((r) => [r.area[0], r.area[2]]);
  const ys = spec.rooms.flatMap((r) => [r.area[1], r.area[3]]);
  const centre = [(Math.min(...xs) + Math.max(...xs)) / 2, (Math.min(...ys) + Math.max(...ys)) / 2];
  const furniture = [
    ...[...spec.beds, ...spec.wardrobes, ...spec.dressers, ...spec.sofas, ...spec.counters].map(([r]) => r),
    ...spec.sideTables, spec.coffee, ...(spec.chaise ? [spec.chaise] : []), spec.tv[0], spec.dining[0], spec.fridge[0], spec.cabinet[0],
    ...spec.toilets.map((p) => around(p, 0.36, 0.45, ppm)),
    ...spec.basins.map((p) => around(p, 0.45, 0.35, ppm)),
    around(spec.washer, 0.55, 0.55, ppm),
  ];
  const solids = [...spec.walls, ...spec.windows, ...spec.rails, ...furniture];
  const floors = [...spec.rooms.map((r) => r.area), ...spec.extra, ...spec.doors];
  const drawing = spec.rooms.find((r) => r.name === 'Drawing room').area;
  const bedroom = spec.rooms.find((r) => r.name === 'Bedroom 3').area;
  return {
    ...spec,
    furniture,
    floors,
    drawingNorth: drawing[1] < bedroom[1],
    start: { ...spec.start, yaw: Math.PI / 2 }, // inside the entrance, facing the balcony
    toM: (x, y) => [(x - centre[0]) / ppm, (y - centre[1]) / ppm],
    /** Can a person of this half-width (metres) stand at plan pixel (x, y)? */
    canStand(x, y, half = 0.12) {
      if (!floors.some((r) => within(r, x, y))) return false;
      const h = half * ppm;
      return !solids.some(([x1, y1, x2, y2]) => x > x1 - h && x < x2 + h && y > y1 - h && y < y2 + h);
    },
  };
}

/** The plans exactly as traced, before furniture is rearranged for the 3D views. */
export const TRACED = { '01': TYPE1, '02': TYPE2, '03': TYPE3, '05': TYPE5 };

const build = (arrange) => Object.fromEntries(Object.entries({ '01': TYPE1, '02': TYPE2, '03': mirrorX(TYPE3, 1140), '05': TYPE5 })
  .map(([type, spec]) => {
    const plan = prepare(arrange(spec));
    const views = { ...(plan.style === 'plan' ? planBedroomViews(plan) : bedroomViews(plan)), 'Kitchen / dining': kitchenView(plan), ...wetViews(plan) };
    const balcony = balconyView(plan);
    if (balcony) views.Balcony = balcony;
    const drawing = plan.style !== 'plan' && drawingView(plan);
    if (drawing) views['Drawing room'] = drawing;
    return [type, Object.assign(plan, { views })];
  }));

/** Rearranged and dressed as in the brochure's interior renders. */
export const PLANS = build((spec) => withBedrooms(asInBrochure(spec)));
/** Furnished just where the brochure's unit plan pages draw things, in their colours. */
export const PLAN_STYLE = build(asTraced);
