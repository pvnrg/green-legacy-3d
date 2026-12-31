// Road names and neighbouring projects as Google Maps names them around the plot, which OpenStreetMap
// mostly lacks. Positions are in metres east and south of the plot's pin, read by eye: approximate,
// and the blocks standing for each project are stand-ins, not surveyed shapes or heights.

export const ROADS = [
  ['Kavisha Atria Road', 190, 90],
  ['Turquoise Blu Road', 60, 55],
  ['VIP Road', 30, -235],
  ['VIP Road', -340, -320],
  ['Hanumanji Mandir Road', 560, -70],
  ['Shivalik Sharda Park View 2 Road', -450, -150],
  ['Ratna Turquoise Road', -110, 100],
  ['Maher Homes Road', 195, 320],
  ['Shivalik Parkview Road', 550, 260],
  ['Club O7 Road', 360, 545],
];

// name, east, south, blocks across, blocks deep, floors
const PROJECTS = [
  ['Elenza Greenfield', -5, -115, 3, 2, 14],
  ['Kavisha Amara', -110, -225, 2, 2, 14],
  ['Kavisha AER', -125, -35, 2, 3, 14],
  ['Turquoise Greenz', -135, 40, 2, 2, 12],
  ['VR Reflections', -150, 115, 2, 2, 12],
  ['Shivalik Parkview 2', -335, -130, 5, 2, 13],
  ['Sarathya West', 270, -55, 2, 2, 13],
  ['Turquoise Blu', 250, 25, 2, 1, 13],
  ['Kavisha Atria', 295, 75, 2, 1, 13],
  ['Maher Homes 2', 280, 135, 2, 2, 7],
  ['Vishwanath Sopan', 170, 255, 2, 2, 7],
  ['Maher Homes', 255, 250, 2, 3, 7],
  ['Shilp Ananta', 435, 315, 2, 2, 12],
  ['Samanvay Scintilla', 525, -280, 2, 2, 13],
  ['LDR International School', 265, -245, 2, 1, 4],
];

const GRID = 0.26; // the streets here run about 15 degrees off east to west
const [BLOCK_W, BLOCK_D, GAP] = [26, 15, 11];

/** The blocks of each project, as `{ name, x, z, floors, corners }` in plot metres. */
export function neighbourBlocks() {
  const cos = Math.cos(GRID);
  const sin = Math.sin(GRID);
  return PROJECTS.flatMap(([name, east, south, across, deep, floors]) => {
    const blocks = [];
    for (let i = 0; i < across; i++) {
      for (let k = 0; k < deep; k++) {
        const u = (i - (across - 1) / 2) * (BLOCK_W + GAP);
        const v = (k - (deep - 1) / 2) * (BLOCK_D + GAP);
        const x = east + u * cos - v * sin;
        const z = south + u * sin + v * cos;
        const corners = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([a, b]) => {
          const [du, dv] = [(a * BLOCK_W) / 2, (b * BLOCK_D) / 2];
          return [x + du * cos - dv * sin, z + du * sin + dv * cos];
        });
        blocks.push({ name, x, z, floors, corners });
      }
    }
    return blocks;
  });
}
