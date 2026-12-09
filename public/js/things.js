// Everyday things for Prop Blind: furniture, appliances and odds and ends at
// real-life size. The maps place them, and hiders can turn into any of them.
// Every thing is built around its floor centre with its front facing +z.
//
// A thing is named by a key: its kind, plus a variant number when the kind
// comes in several colours ("chair.2"). The same key always builds the same
// look, so a hider who copies a chair looks exactly like the chair they copied.

const pick = (arr, v) => arr[v % arr.length];
const PI = Math.PI;

// size: [width (x), depth (z), height]. v: number of variants.
// cols: collision boxes [x0, y0, z0, x1, y1, z1] when the whole box would be wrong
// (tables and desks only block at the top and the sides, so small things fit under them).
// start: false keeps big or awkward things out of the random shape a hider starts a round as.
export const THINGS = {
  // ------------------------------------------------------------ seating
  chair: {
    name: 'Chair', size: [0.46, 0.5, 0.92], v: 4,
    build(B, v) {
      const c = B.col(pick(['#8b5a2b', '#c49a6c', '#3b2a1e', '#f1ece2'], v));
      B.box(0, 0.43, 0.02, 0.46, 0.05, 0.46, c);
      for (const [x, z] of [[-0.2, -0.19], [0.2, -0.19], [-0.2, 0.23], [0.2, 0.23]]) B.box(x, 0, z, 0.04, 0.43, 0.04, c);
      B.box(-0.2, 0.48, -0.21, 0.04, 0.44, 0.04, c);
      B.box(0.2, 0.48, -0.21, 0.04, 0.44, 0.04, c);
      B.box(0, 0.7, -0.21, 0.44, 0.2, 0.03, c);
    },
  },
  stool: {
    name: 'Bar stool', size: [0.4, 0.4, 0.76], v: 3,
    build(B, v) {
      const seat = B.col(pick(['#b3202e', '#1f6f8b', '#2b2d42'], v));
      const chrome = B.M.steel;
      B.cyl(0, 0, 0, 0.2, 0.22, 0.03, chrome);
      B.cyl(0, 0.03, 0, 0.03, 0.03, 0.64, chrome);
      B.mesh(new B.THREE.TorusGeometry(0.15, 0.012, 6, 20), chrome, 0, 0.28, 0, { rx: PI / 2 });
      B.cyl(0, 0.67, 0, 0.19, 0.18, 0.09, seat);
    },
  },
  armchair: {
    name: 'Armchair', size: [0.86, 0.84, 0.9], v: 3,
    build(B, v) {
      const f = pick([B.M.fabricBlue, B.M.fabricMustard, B.M.fabricGrey], v);
      const leg = B.col('#3b2a1e');
      for (const [x, z] of [[-0.36, -0.34], [0.36, -0.34], [-0.36, 0.34], [0.36, 0.34]]) B.box(x, 0, z, 0.05, 0.12, 0.05, leg);
      B.box(0, 0.12, 0.04, 0.62, 0.3, 0.72, f);
      B.box(0, 0.12, -0.32, 0.86, 0.78, 0.2, f);
      B.box(-0.37, 0.12, 0.04, 0.12, 0.5, 0.76, f);
      B.box(0.37, 0.12, 0.04, 0.12, 0.5, 0.76, f);
    },
  },
  sofa: {
    name: 'Sofa', size: [2.0, 0.9, 0.84], v: 3, start: false,
    build(B, v) {
      const f = pick([B.M.fabricGrey, B.M.fabricBlue, B.M.leather], v);
      const leg = B.col('#2b2118');
      for (const [x, z] of [[-0.92, -0.38], [0.92, -0.38], [-0.92, 0.38], [0.92, 0.38]]) B.box(x, 0, z, 0.06, 0.1, 0.06, leg);
      B.box(0, 0.1, 0.05, 1.72, 0.32, 0.78, f);
      B.box(0, 0.1, -0.35, 2.0, 0.74, 0.2, f);
      B.box(-0.92, 0.1, 0.05, 0.16, 0.5, 0.8, f);
      B.box(0.92, 0.1, 0.05, 0.16, 0.5, 0.8, f);
      B.box(-0.43, 0.42, 0.05, 0.84, 0.1, 0.7, f);
      B.box(0.43, 0.42, 0.05, 0.84, 0.1, 0.7, f);
    },
  },
  pouf: {
    name: 'Pouf', size: [0.5, 0.5, 0.42], v: 3,
    build(B, v) {
      const c = B.col(pick(['#d4a72c', '#4f7a4a', '#c95d63'], v));
      B.cyl(0, 0, 0, 0.25, 0.25, 0.4, c, { seg: 20 });
      B.cyl(0, 0.4, 0, 0.23, 0.25, 0.02, c, { seg: 20 });
    },
  },
  bench: {
    name: 'Bench', size: [1.6, 0.62, 0.84], start: false,
    build(B) {
      const wood = B.M.wood;
      const iron = B.col('#2f3437');
      for (const x of [-0.68, 0.68]) {
        B.box(x, 0, 0, 0.06, 0.44, 0.56, iron);
        B.box(x, 0.44, -0.24, 0.06, 0.4, 0.06, iron);
      }
      for (const z of [-0.12, 0.02, 0.16]) B.box(0, 0.42, z, 1.6, 0.04, 0.11, wood);
      for (const y of [0.56, 0.7]) B.box(0, y, -0.25, 1.6, 0.1, 0.03, wood);
    },
  },

  // ------------------------------------------------------------ tables and storage
  coffeeTable: {
    name: 'Coffee table', size: [1.1, 0.6, 0.42], v: 2,
    build(B, v) {
      const top = v ? B.M.woodLight : B.M.woodDark;
      B.box(0, 0.37, 0, 1.1, 0.05, 0.6, top);
      for (const [x, z] of [[-0.5, -0.25], [0.5, -0.25], [-0.5, 0.25], [0.5, 0.25]]) B.box(x, 0, z, 0.05, 0.37, 0.05, top);
      B.box(0, 0.08, 0, 1.0, 0.03, 0.5, top);
    },
  },
  sideTable: {
    name: 'Bedside table', size: [0.46, 0.4, 0.56], v: 2,
    build(B, v) {
      const w = v ? B.M.woodLight : B.M.woodDark;
      B.box(0, 0, 0, 0.46, 0.56, 0.4, w);
      B.box(0, 0.34, 0.2, 0.4, 0.15, 0.01, B.col(v ? '#e7d7bb' : '#5e3d22'));
      B.ball(0, 0.415, 0.21, 0.018, B.col('#c9a227'));
    },
  },
  bookcase: {
    name: 'Bookcase', size: [0.9, 0.32, 1.8], v: 2, start: false,
    build(B, v) {
      const w = v ? B.M.woodLight : B.M.woodDark;
      B.box(-0.43, 0, 0, 0.04, 1.8, 0.32, w);
      B.box(0.43, 0, 0, 0.04, 1.8, 0.32, w);
      B.box(0, 0, -0.15, 0.82, 1.8, 0.02, w);
      for (const y of [0, 0.44, 0.88, 1.32, 1.76]) B.box(0, y, 0, 0.82, 0.04, 0.32, w);
      for (const y of [0.04, 0.48, 0.92, 1.36]) B.box(0, y, 0.0, 0.8, 0.34, 0.26, B.M.books);
    },
  },
  dresser: {
    name: 'Chest of drawers', size: [0.9, 0.48, 0.95], v: 2, start: false,
    build(B, v) {
      const w = v ? B.M.woodLight : B.M.woodDark;
      B.box(0, 0.05, 0, 0.9, 0.9, 0.48, w);
      for (const [x, z] of [[-0.4, -0.2], [0.4, -0.2], [-0.4, 0.2], [0.4, 0.2]]) B.box(x, 0, z, 0.05, 0.05, 0.05, w);
      const knob = B.col('#c9a227');
      for (const y of [0.25, 0.53, 0.81]) {
        B.box(0, y - 0.12, 0.241, 0.84, 0.25, 0.01, B.col(v ? '#e7d7bb' : '#5e3d22'));
        for (const x of [-0.2, 0.2]) B.ball(x, y, 0.25, 0.02, knob);
      }
    },
  },
  desk: {
    name: 'Desk', size: [1.4, 0.7, 0.75], v: 2, start: false,
    cols: [[-0.7, 0.71, -0.35, 0.7, 0.75, 0.35], [-0.7, 0, -0.35, -0.66, 0.71, 0.35], [0.66, 0, -0.35, 0.7, 0.71, 0.35]],
    build(B, v) {
      const top = v ? B.col('#e9e6df') : B.M.woodLight;
      const side = B.col(v ? '#8d939a' : '#c9b48f');
      B.box(0, 0.71, 0, 1.4, 0.04, 0.7, top);
      B.box(-0.68, 0, 0, 0.04, 0.71, 0.66, side);
      B.box(0.68, 0, 0, 0.04, 0.71, 0.66, side);
      B.box(0, 0.32, -0.33, 1.32, 0.38, 0.02, side);
    },
  },
  tvStand: {
    name: 'TV stand', size: [1.4, 0.42, 0.5], start: false,
    build(B) {
      B.box(0, 0.04, 0, 1.4, 0.46, 0.42, B.col('#2b2d33'));
      B.box(-0.35, 0.1, 0.212, 0.62, 0.34, 0.01, B.col('#3a3d45'));
      B.box(0.35, 0.1, 0.212, 0.62, 0.34, 0.01, B.col('#3a3d45'));
      for (const x of [-0.62, 0.62]) B.box(x, 0, 0, 0.06, 0.04, 0.36, B.col('#111'));
    },
  },
  tv: {
    name: 'TV', size: [1.0, 0.22, 0.64],
    build(B) {
      B.box(0, 0, 0, 0.32, 0.02, 0.22, B.col('#1a1a1d'));
      B.box(0, 0.02, -0.02, 0.06, 0.06, 0.04, B.col('#1a1a1d'));
      B.box(0, 0.06, -0.01, 1.0, 0.58, 0.05, B.col('#1a1a1d'));
      B.panel(0, 0.35, 0.016, 0.95, 0.53, B.col('#20262e'));
    },
  },
  cardboardBox: {
    name: 'Cardboard box', size: [0.5, 0.4, 0.38], v: 2,
    build(B, v) {
      B.box(0, 0, 0, 0.5, 0.38, 0.4, B.M.cardboard, { ry: v ? 0 : 0 });
      B.box(0, 0.375, 0, 0.5, 0.01, 0.06, B.col('#c9b88c'));
      if (v) B.panel(0, 0.2, 0.201, 0.2, 0.12, B.col('#f4efe4'));
    },
  },
  bigBox: {
    name: 'Big box', size: [0.7, 0.6, 0.62],
    build(B) {
      B.box(0, 0, 0, 0.7, 0.62, 0.6, B.M.cardboard);
      B.box(0, 0.615, 0, 0.7, 0.01, 0.07, B.col('#c9b88c'));
      B.panel(0.18, 0.42, 0.301, 0.18, 0.12, B.label('THIS SIDE UP', '#c39b6a', '#5a3d26'));
    },
  },
  crate: {
    name: 'Wooden crate', size: [0.6, 0.5, 0.46],
    build(B) {
      B.box(0, 0, 0, 0.6, 0.46, 0.5, B.M.crate);
      for (const x of [-0.28, 0.28]) B.box(x, 0, 0, 0.05, 0.46, 0.52, B.col('#8a5f38'));
    },
  },
  pallet: {
    name: 'Pallet', size: [1.2, 1.0, 0.14], start: false,
    build(B) {
      const w = B.col('#c8a46e');
      for (const x of [-0.55, 0, 0.55]) B.box(x, 0, 0, 0.1, 0.1, 1.0, w);
      for (const z of [-0.45, -0.22, 0, 0.22, 0.45]) B.box(0, 0.1, z, 1.2, 0.03, 0.12, w);
    },
  },
  milkCrate: {
    name: 'Milk crate', size: [0.34, 0.34, 0.28], v: 3,
    build(B, v) {
      const c = B.col(pick(['#d62828', '#1d4ed8', '#f9c74f'], v));
      B.box(0, 0, 0, 0.34, 0.03, 0.34, c);
      for (const [x, z, w, d] of [[0, 0.16, 0.34, 0.02], [0, -0.16, 0.34, 0.02], [0.16, 0, 0.02, 0.34], [-0.16, 0, 0.02, 0.34]]) {
        B.box(x, 0, z, w, 0.28, d, c);
      }
    },
  },
  laundryBasket: {
    name: 'Laundry basket', size: [0.52, 0.38, 0.44], v: 2,
    build(B, v) {
      B.box(0, 0, 0, 0.52, 0.36, 0.38, B.col(v ? '#f1ece2' : '#7aa6c2'));
      B.ball(-0.08, 0.36, 0.02, 0.15, B.col('#e9c46a'), { scale: [1.2, 0.5, 0.9] });
      B.ball(0.1, 0.37, -0.03, 0.13, B.col('#8ecae6'), { scale: [1.3, 0.55, 0.9] });
    },
  },

  // ------------------------------------------------------------ lights and plants
  floorLamp: {
    name: 'Floor lamp', size: [0.38, 0.38, 1.62], v: 3,
    build(B, v) {
      const metal = B.col(pick(['#2b2b2b', '#b08d57', '#e8e8e8'], v));
      B.cyl(0, 0, 0, 0.16, 0.18, 0.03, metal);
      B.cyl(0, 0.03, 0, 0.015, 0.015, 1.3, metal);
      B.cyl(0, 1.26, 0, 0.12, 0.19, 0.34, B.col(pick(['#f2e2c4', '#fdf6e3', '#e9d8a6'], v)));
    },
  },
  tableLamp: {
    name: 'Table lamp', size: [0.3, 0.3, 0.5], v: 3,
    build(B, v) {
      const base = B.col(pick(['#2a7f7a', '#e9e4da', '#c1693c'], v));
      B.ball(0, 0.1, 0, 0.1, base, { scale: [1, 1.05, 1] });
      B.cyl(0, 0.18, 0, 0.012, 0.012, 0.14, B.col('#b08d57'));
      B.cyl(0, 0.3, 0, 0.09, 0.15, 0.2, B.col('#fdf6e3'));
    },
  },
  pottedPlant: {
    name: 'Potted plant', size: [0.5, 0.5, 1.15], v: 3,
    build(B, v) {
      const pot = B.col(pick(['#c1693c', '#e9e4da', '#2f3e46'], v));
      B.cyl(0, 0, 0, 0.2, 0.15, 0.34, pot);
      B.cyl(0, 0.3, 0, 0.18, 0.18, 0.02, B.col('#4a3426'));
      const leaf = B.M.foliage;
      if (v === 1) {
        B.cyl(0, 0.3, 0, 0.02, 0.03, 0.6, B.M.bark);
        B.ball(0, 0.9, 0, 0.24, leaf, { scale: [1, 1.1, 1] });
        B.ball(0.1, 0.76, 0.05, 0.16, leaf);
      } else {
        for (let i = 0; i < 7; i++) {
          const a = (i / 7) * PI * 2 + v;
          B.mesh(new B.THREE.ConeGeometry(0.06, 0.7, 5), leaf, Math.cos(a) * 0.08, 0.62, Math.sin(a) * 0.08, { rz: Math.cos(a) * 0.35, rx: -Math.sin(a) * 0.35 });
        }
        B.ball(0, 0.45, 0, 0.16, leaf);
      }
    },
  },
  smallPlant: {
    name: 'Little plant', size: [0.22, 0.22, 0.36], v: 3,
    build(B, v) {
      B.cyl(0, 0, 0, 0.1, 0.075, 0.15, B.col(pick(['#c1693c', '#f1faee', '#457b9d'], v)));
      if (v === 2) {
        B.cyl(0, 0.13, 0, 0.05, 0.055, 0.18, B.col('#4c956c'));
        B.ball(0, 0.31, 0, 0.05, B.col('#4c956c'));
      } else B.ball(0, 0.24, 0, 0.11, B.M.foliage, { scale: [1, 0.9, 1] });
    },
  },

  // ------------------------------------------------------------ kitchen
  fridge: {
    name: 'Fridge', size: [0.74, 0.7, 1.8], v: 2, start: false,
    build(B, v) {
      const c = B.col(v ? '#d8dbde' : '#f3f3f0');
      B.box(0, 0, 0, 0.74, 1.8, 0.7, c);
      B.box(0, 1.18, 0.351, 0.72, 0.012, 0.01, B.col('#9aa0a6'));
      const h = B.col('#8d939a');
      B.box(0.3, 1.3, 0.37, 0.03, 0.36, 0.03, h);
      B.box(0.3, 0.6, 0.37, 0.03, 0.42, 0.03, h);
    },
  },
  stove: {
    name: 'Cooker', size: [0.76, 0.66, 0.92], start: false,
    build(B) {
      B.box(0, 0, 0, 0.76, 0.9, 0.66, B.col('#f3f3f0'));
      B.box(0, 0.9, 0, 0.76, 0.02, 0.66, B.col('#1d1d1f'));
      for (const [x, z] of [[-0.18, -0.15], [0.18, -0.15], [-0.18, 0.15], [0.18, 0.15]]) B.cyl(x, 0.92, z, 0.08, 0.08, 0.01, B.col('#3a3a3d'));
      B.panel(0, 0.45, 0.331, 0.5, 0.3, B.col('#2a2c30'));
      B.box(0, 0.68, 0.34, 0.6, 0.03, 0.03, B.M.steel);
      for (let i = 0; i < 4; i++) B.ball(-0.24 + i * 0.16, 0.82, 0.335, 0.022, B.col('#2a2c30'));
    },
  },
  microwave: {
    name: 'Microwave', size: [0.5, 0.38, 0.3], v: 2,
    build(B, v) {
      B.box(0, 0, 0, 0.5, 0.3, 0.38, B.col(v ? '#2b2d33' : '#f1f1ee'));
      B.panel(-0.06, 0.15, 0.191, 0.3, 0.2, B.col('#1b1d22'));
      B.panel(0.18, 0.15, 0.191, 0.08, 0.22, B.col('#5c6168'));
    },
  },
  toaster: {
    name: 'Toaster', size: [0.28, 0.18, 0.2], v: 2,
    build(B, v) {
      B.box(0, 0, 0, 0.28, 0.19, 0.17, v ? B.M.steel : B.col('#c0392b'));
      B.box(0, 0.19, 0, 0.2, 0.01, 0.12, B.col('#222'));
      B.box(0.15, 0.1, 0, 0.02, 0.03, 0.03, B.col('#222'));
    },
  },
  kettle: {
    name: 'Kettle', size: [0.24, 0.18, 0.26], v: 2,
    build(B, v) {
      const c = v ? B.M.steel : B.col('#f1f1ee');
      B.cyl(0, 0, 0, 0.08, 0.09, 0.22, c);
      B.cyl(0, 0.22, 0, 0.03, 0.08, 0.03, c);
      B.mesh(new B.THREE.TorusGeometry(0.07, 0.012, 6, 12, PI), B.col('#222'), -0.02, 0.24, 0, { rz: PI / 2 + 0.3, ry: PI / 2 });
      B.cyl(0.1, 0.13, 0, 0.012, 0.02, 0.08, c, { rz: -0.8 });
    },
  },
  coffeeMachine: {
    name: 'Coffee machine', size: [0.3, 0.38, 0.42],
    build(B) {
      B.box(0, 0, -0.04, 0.3, 0.42, 0.3, B.col('#1f1f22'));
      B.box(0, 0, 0.12, 0.3, 0.03, 0.14, B.col('#2d2d31'));
      B.box(0, 0.3, 0.12, 0.3, 0.12, 0.14, B.col('#1f1f22'));
      B.cyl(0, 0.03, 0.12, 0.04, 0.035, 0.09, B.col('#f1ece2'));
    },
  },
  mug: {
    name: 'Mug', size: [0.12, 0.09, 0.1], v: 4,
    build(B, v) {
      const c = B.col(pick(['#e63946', '#f1faee', '#2a9d8f', '#ffb703'], v));
      B.cyl(0, 0, 0, 0.045, 0.042, 0.1, c);
      B.cyl(0, 0.098, 0, 0.04, 0.04, 0.003, B.col('#3b2416'));
      B.mesh(new B.THREE.TorusGeometry(0.026, 0.007, 5, 10), c, 0.05, 0.05, 0);
    },
  },
  sauceBottle: {
    name: 'Sauce bottle', size: [0.07, 0.07, 0.22], v: 2,
    build(B, v) {
      const c = B.col(v ? '#f2c80f' : '#c0161f');
      B.cyl(0, 0, 0, 0.034, 0.034, 0.15, c);
      B.cyl(0, 0.15, 0, 0.014, 0.034, 0.04, c);
      B.cyl(0, 0.19, 0, 0.008, 0.014, 0.03, B.col('#f1f1ee'));
    },
  },
  napkins: {
    name: 'Napkin holder', size: [0.14, 0.1, 0.14],
    build(B) {
      B.box(0, 0, 0, 0.14, 0.14, 0.1, B.M.steel);
      B.box(0, 0.14, 0, 0.12, 0.01, 0.06, B.col('#ffffff'));
    },
  },
  kitchenBin: {
    name: 'Kitchen bin', size: [0.34, 0.34, 0.64], v: 2,
    build(B, v) {
      const c = v ? B.M.steel : B.col('#f1f1ee');
      B.cyl(0, 0, 0, 0.16, 0.15, 0.6, c, { seg: 18 });
      B.cyl(0, 0.6, 0, 0.165, 0.165, 0.04, c, { seg: 18 });
      B.box(0, 0, 0.15, 0.08, 0.03, 0.06, B.col('#333'));
    },
  },
  cashRegister: {
    name: 'Till', size: [0.4, 0.42, 0.32],
    build(B) {
      B.box(0, 0, 0, 0.4, 0.12, 0.42, B.col('#2b2d33'));
      B.box(0, 0.12, -0.04, 0.36, 0.1, 0.3, B.col('#3d4048'), { rx: 0.25 });
      B.box(0, 0.2, -0.16, 0.22, 0.12, 0.04, B.col('#1b1d22'));
      B.panel(0, 0.26, -0.139, 0.18, 0.07, B.col('#57cc99'));
    },
  },

  // ------------------------------------------------------------ bathroom and utility
  toilet: {
    name: 'Toilet', size: [0.4, 0.68, 0.78],
    build(B) {
      const w = B.col('#f7f7f5');
      B.cyl(0, 0, 0.05, 0.13, 0.16, 0.38, w, { seg: 16 });
      B.cyl(0, 0.38, 0.06, 0.19, 0.17, 0.05, w, { seg: 20 });
      B.box(0, 0.36, -0.24, 0.4, 0.42, 0.18, w);
      B.box(0, 0.78, -0.24, 0.42, 0.02, 0.2, w);
    },
  },
  washer: {
    name: 'Washing machine', size: [0.6, 0.6, 0.85], start: false,
    build(B) {
      B.box(0, 0, 0, 0.6, 0.85, 0.6, B.col('#f3f3f0'));
      B.mesh(new B.THREE.TorusGeometry(0.17, 0.03, 8, 24), B.col('#b9bec3'), 0, 0.4, 0.31);
      B.mesh(new B.THREE.CircleGeometry(0.16, 24), B.col('#3c5a73'), 0, 0.4, 0.302);
      B.panel(-0.14, 0.76, 0.301, 0.24, 0.07, B.col('#d9dcdf'));
      B.ball(0.18, 0.76, 0.3, 0.03, B.col('#8d939a'));
    },
  },
  bucket: {
    name: 'Bucket', size: [0.32, 0.32, 0.32], v: 3,
    build(B, v) {
      const c = B.col(pick(['#1d4ed8', '#e63946', '#ffb703'], v));
      B.cyl(0, 0, 0, 0.16, 0.13, 0.3, c, { seg: 18 });
      B.mesh(new B.THREE.TorusGeometry(0.15, 0.007, 4, 16, PI), B.col('#666'), 0, 0.3, 0, {});
    },
  },
  mop: {
    name: 'Mop bucket', size: [0.42, 0.34, 1.2],
    build(B) {
      B.box(0, 0.03, 0, 0.42, 0.3, 0.34, B.col('#f2c80f'));
      for (const [x, z] of [[-0.17, -0.13], [0.17, -0.13], [-0.17, 0.13], [0.17, 0.13]]) B.ball(x, 0.03, z, 0.03, B.col('#222'));
      B.cyl(0.05, 0.1, 0, 0.012, 0.012, 1.1, B.col('#b08968'), { rz: 0.1 });
      B.cyl(0.02, 0.1, 0, 0.08, 0.06, 0.12, B.col('#e8e2d4'));
    },
  },
  wetSign: {
    name: 'Wet floor sign', size: [0.3, 0.3, 0.62],
    build(B) {
      const y = B.col('#f2c80f');
      B.box(0, 0, 0.06, 0.3, 0.62, 0.02, y, { rx: -0.18 });
      B.box(0, 0, -0.06, 0.3, 0.62, 0.02, y, { rx: 0.18 });
      B.panel(0, 0.32, 0.12, 0.2, 0.2, B.label('WET', '#f2c80f', '#222222'), 0);
    },
  },
  vacuum: {
    name: 'Vacuum cleaner', size: [0.32, 0.32, 1.08], v: 2,
    build(B, v) {
      const c = B.col(v ? '#8e44ad' : '#e63946');
      B.box(0, 0, 0.02, 0.32, 0.08, 0.26, B.col('#2b2d33'));
      B.box(0, 0.08, -0.04, 0.24, 0.5, 0.18, c);
      B.cyl(0, 0.58, -0.04, 0.02, 0.02, 0.44, B.col('#9aa0a6'));
      B.box(0, 1.0, -0.04, 0.16, 0.06, 0.04, B.col('#2b2d33'));
    },
  },
  floorFan: {
    name: 'Fan', size: [0.42, 0.3, 1.12], v: 2,
    build(B, v) {
      const c = B.col(v ? '#f1f1ee' : '#2b2d33');
      B.cyl(0, 0, 0, 0.17, 0.19, 0.04, c);
      B.cyl(0, 0.04, 0, 0.02, 0.02, 0.7, c);
      B.box(0, 0.72, -0.08, 0.12, 0.14, 0.16, c);
      B.mesh(new B.THREE.TorusGeometry(0.2, 0.012, 6, 28), c, 0, 0.9, 0.04);
      B.mesh(new B.THREE.CircleGeometry(0.19, 20), B.col(v ? '#dfe7ec' : '#444a52'), 0, 0.9, 0.035);
    },
  },
  extinguisher: {
    name: 'Fire extinguisher', size: [0.18, 0.16, 0.58],
    build(B) {
      B.cyl(0, 0, 0, 0.075, 0.075, 0.46, B.col('#c0161f'));
      B.cyl(0, 0.46, 0, 0.03, 0.06, 0.05, B.col('#c0161f'));
      B.box(0, 0.51, 0, 0.12, 0.03, 0.03, B.col('#222'));
      B.cyl(0.06, 0.3, 0.04, 0.01, 0.01, 0.22, B.col('#222'), { rz: 0.3 });
    },
  },
  toolbox: {
    name: 'Toolbox', size: [0.5, 0.24, 0.28], v: 2,
    build(B, v) {
      const c = B.col(v ? '#1d4ed8' : '#c0161f');
      B.box(0, 0, 0, 0.5, 0.22, 0.24, c);
      B.box(0, 0.22, 0, 0.5, 0.02, 0.24, B.col('#2b2d33'));
      B.box(0, 0.24, 0, 0.26, 0.04, 0.03, B.col('#2b2d33'));
    },
  },
  paintCan: {
    name: 'Paint tin', size: [0.2, 0.2, 0.22], v: 3,
    build(B, v) {
      B.cyl(0, 0, 0, 0.1, 0.1, 0.22, B.M.steel);
      B.cyl(0, 0.05, 0, 0.101, 0.101, 0.12, B.col(pick(['#2a9d8f', '#e76f51', '#e9c46a'], v)));
    },
  },
  tire: {
    name: 'Tyre', size: [0.66, 0.24, 0.66],
    build(B) {
      B.mesh(new B.THREE.TorusGeometry(0.25, 0.09, 10, 24), B.col('#1f1f21'), 0, 0.33, 0);
      B.mesh(new B.THREE.CylinderGeometry(0.17, 0.17, 0.16, 18), B.M.steel, 0, 0.33, 0, { rx: PI / 2 });
    },
  },
  barrel: {
    name: 'Oil drum', size: [0.6, 0.6, 0.9], v: 3,
    build(B, v) {
      const c = B.col(pick(['#2d6a4f', '#1d4ed8', '#c0392b'], v));
      B.cyl(0, 0, 0, 0.29, 0.29, 0.88, c, { seg: 20 });
      for (const y of [0.29, 0.58]) B.cyl(0, y, 0, 0.3, 0.3, 0.025, B.col('#333'), { seg: 20 });
      B.cyl(0.14, 0.88, 0, 0.03, 0.03, 0.015, B.col('#555'));
    },
  },
  propane: {
    name: 'Gas bottle', size: [0.31, 0.31, 0.6],
    build(B) {
      const c = B.col('#e8e8e8');
      B.cyl(0, 0, 0, 0.15, 0.15, 0.44, c);
      B.ball(0, 0.44, 0, 0.15, c, { scale: [1, 0.45, 1] });
      B.cyl(0, 0.48, 0, 0.1, 0.1, 0.1, B.col('#c9cdd2'));
    },
  },

  // ------------------------------------------------------------ office
  officeChair: {
    name: 'Office chair', size: [0.62, 0.62, 1.05], v: 3,
    build(B, v) {
      const c = B.col(pick(['#2b2d33', '#1f4e79', '#7a2e3a'], v));
      const dark = B.col('#1b1b1e');
      for (let i = 0; i < 5; i++) {
        const a = (i / 5) * PI * 2;
        B.box(Math.sin(a) * 0.14, 0.04, Math.cos(a) * 0.14, 0.04, 0.03, 0.3, dark, { ry: a });
        B.ball(Math.sin(a) * 0.28, 0.03, Math.cos(a) * 0.28, 0.03, dark);
      }
      B.cyl(0, 0.07, 0, 0.025, 0.025, 0.36, B.M.steel);
      B.box(0, 0.43, 0.02, 0.5, 0.08, 0.48, c);
      B.box(0, 0.55, -0.24, 0.46, 0.5, 0.07, c, { rx: -0.08 });
      for (const x of [-0.25, 0.25]) B.box(x, 0.58, 0.02, 0.05, 0.03, 0.3, dark);
    },
  },
  monitor: {
    name: 'Computer screen', size: [0.56, 0.2, 0.46],
    build(B) {
      const c = B.col('#1b1b1e');
      B.box(0, 0, 0, 0.22, 0.015, 0.18, c);
      B.box(0, 0.015, -0.04, 0.04, 0.16, 0.03, c);
      B.box(0, 0.12, -0.02, 0.56, 0.34, 0.03, c);
      B.panel(0, 0.29, -0.004, 0.53, 0.31, B.col('#2f5d8a'));
    },
  },
  printer: {
    name: 'Printer', size: [0.48, 0.42, 0.3],
    build(B) {
      B.box(0, 0, 0, 0.48, 0.24, 0.42, B.col('#e6e6e3'));
      B.box(0, 0.24, -0.06, 0.4, 0.06, 0.26, B.col('#cfd0cc'));
      B.box(0, 0.08, 0.2, 0.34, 0.02, 0.1, B.col('#ffffff'));
      B.panel(0.15, 0.2, 0.211, 0.1, 0.05, B.col('#3a86ff'));
    },
  },
  copier: {
    name: 'Photocopier', size: [0.64, 0.62, 1.16], start: false,
    build(B) {
      B.box(0, 0.05, 0, 0.64, 0.9, 0.62, B.col('#e6e6e3'));
      B.box(0, 0.95, -0.03, 0.62, 0.18, 0.56, B.col('#d3d4d0'));
      B.box(0.18, 1.0, 0.27, 0.22, 0.05, 0.1, B.col('#3d4048'));
      for (const y of [0.18, 0.42, 0.66]) B.box(0, y, 0.311, 0.58, 0.01, 0.01, B.col('#b5b6b2'));
      for (const [x, z] of [[-0.28, -0.26], [0.28, -0.26], [-0.28, 0.26], [0.28, 0.26]]) B.ball(x, 0.03, z, 0.03, B.col('#222'));
    },
  },
  waterCooler: {
    name: 'Water cooler', size: [0.34, 0.34, 1.32],
    build(B) {
      B.box(0, 0, 0, 0.32, 0.92, 0.32, B.col('#f1f1ee'));
      B.box(0, 0.62, 0.16, 0.12, 0.08, 0.04, B.col('#3a86ff'));
      B.cyl(0, 0.92, 0, 0.14, 0.14, 0.3, B.col('#8ecae6'), { seg: 18 });
      B.cyl(0, 1.22, 0, 0.06, 0.14, 0.08, B.col('#8ecae6'), { seg: 18 });
    },
  },
  filingCabinet: {
    name: 'Filing cabinet', size: [0.46, 0.62, 1.32], v: 2, start: false,
    build(B, v) {
      const c = B.col(v ? '#7d8790' : '#c9ccd0');
      B.box(0, 0, 0, 0.46, 1.32, 0.62, c);
      for (let i = 0; i < 4; i++) {
        B.box(0, 0.06 + i * 0.32, 0.311, 0.42, 0.28, 0.01, B.col(v ? '#6c757d' : '#b7bbc0'));
        B.box(0, 0.26 + i * 0.32, 0.32, 0.14, 0.02, 0.02, B.col('#444'));
      }
    },
  },
  paperBin: {
    name: 'Waste basket', size: [0.28, 0.28, 0.34], v: 3,
    build(B, v) {
      B.cyl(0, 0, 0, 0.14, 0.11, 0.34, B.col(pick(['#2b2d33', '#7d8790', '#2a9d8f'], v)), { seg: 16 });
      B.ball(0.02, 0.32, 0.01, 0.06, B.col('#f4f1ea'));
    },
  },
  coatRack: {
    name: 'Coat stand', size: [0.5, 0.5, 1.78],
    build(B) {
      const w = B.M.woodDark;
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * PI * 2;
        B.box(Math.sin(a) * 0.12, 0, Math.cos(a) * 0.12, 0.04, 0.04, 0.26, w, { ry: a });
      }
      B.cyl(0, 0, 0, 0.025, 0.03, 1.72, w);
      B.ball(0, 1.74, 0, 0.04, w);
      B.box(0.06, 0.95, 0.06, 0.34, 0.62, 0.14, B.col('#4a5a73'), { ry: 0.6 });
    },
  },
  whiteboard: {
    name: 'Whiteboard', size: [1.4, 0.56, 1.86], start: false,
    cols: [[-0.72, 0.8, -0.05, 0.72, 1.86, 0.05], [-0.72, 0, -0.28, -0.62, 0.8, 0.28], [0.62, 0, -0.28, 0.72, 0.8, 0.28]],
    build(B) {
      const frame = B.col('#9aa0a6');
      for (const x of [-0.67, 0.67]) {
        B.box(x, 0, 0, 0.04, 1.84, 0.04, frame);
        B.box(x, 0, 0, 0.06, 0.04, 0.54, frame);
      }
      B.box(0, 0.86, 0, 1.4, 0.96, 0.03, frame);
      B.panel(0, 1.34, 0.017, 1.34, 0.9, B.col('#fbfbf8'));
      B.box(0, 0.86, 0.04, 1.2, 0.02, 0.06, frame);
    },
  },
  vending: {
    name: 'Vending machine', size: [0.92, 0.82, 1.86], v: 2, start: false,
    build(B, v) {
      const face = v ? B.M.vendBlue : B.M.vendRed;
      const body = B.col(v ? '#1b4f72' : '#922b21');
      B.box(0, 0, 0, 0.92, 1.86, 0.82, [body, body, body, body, face, body]);
      B.box(0, 0.12, 0.42, 0.6, 0.16, 0.03, B.col('#111'));
    },
  },

  // ------------------------------------------------------------ toys and odds and ends
  teddy: {
    name: 'Teddy bear', size: [0.34, 0.28, 0.46], v: 2,
    build(B, v) {
      const c = B.col(v ? '#e7c6a1' : '#8b5a2b');
      B.ball(0, 0.15, 0, 0.13, c, { scale: [1, 1.1, 0.9] });
      B.ball(0, 0.35, 0.01, 0.1, c);
      for (const x of [-0.07, 0.07]) B.ball(x, 0.44, 0, 0.035, c);
      for (const x of [-0.1, 0.1]) B.ball(x, 0.04, 0.08, 0.05, c);
      for (const x of [-0.14, 0.14]) B.ball(x, 0.19, 0.03, 0.045, c);
      B.ball(0, 0.33, 0.1, 0.035, B.col('#f1e3cf'));
    },
  },
  ball: {
    name: 'Ball', size: [0.24, 0.24, 0.24], v: 2,
    build(B, v) {
      B.ball(0, 0.12, 0, 0.12, v ? B.col('#e07a1f') : B.M.beachBall);
    },
  },
  pillow: {
    name: 'Cushion', size: [0.48, 0.34, 0.16], v: 3,
    build(B, v) {
      B.ball(0, 0.08, 0, 0.24, B.col(pick(['#ef476f', '#ffd166', '#118ab2'], v)), { scale: [1, 0.32, 0.7] });
    },
  },
  books: {
    name: 'Pile of books', size: [0.26, 0.2, 0.16], v: 2,
    build(B, v) {
      const cols = v ? ['#2e86de', '#f5f0e1', '#c0392b'] : ['#27ae60', '#8e44ad', '#f39c12'];
      cols.forEach((c, i) => B.box((i - 1) * 0.01, i * 0.05, 0, 0.24 - i * 0.02, 0.05, 0.18 - i * 0.01, B.col(c), { ry: (i - 1) * 0.12 }));
    },
  },
  guitar: {
    name: 'Guitar', size: [0.38, 0.2, 1.0], start: false,
    build(B) {
      const body = B.col('#c27c3a');
      B.box(0, 0, -0.04, 0.3, 0.02, 0.2, B.col('#2b2d33'));
      B.ball(0, 0.22, 0, 0.17, body, { scale: [1, 1.1, 0.35] });
      B.ball(0, 0.45, 0, 0.13, body, { scale: [1, 1.1, 0.35] });
      B.box(0, 0.55, 0, 0.05, 0.4, 0.03, B.col('#3b2a1e'));
      B.box(0, 0.95, 0, 0.08, 0.05, 0.03, B.col('#3b2a1e'));
      B.mesh(new B.THREE.CircleGeometry(0.045, 16), B.col('#222'), 0, 0.42, 0.065);
    },
  },

  // ------------------------------------------------------------ outdoors and the diner
  trafficCone: {
    name: 'Traffic cone', size: [0.36, 0.36, 0.7],
    build(B) {
      B.box(0, 0, 0, 0.36, 0.03, 0.36, B.col('#e85d04'));
      B.cyl(0, 0.03, 0, 0.025, 0.14, 0.67, B.col('#f48c06'));
      B.cyl(0, 0.36, 0, 0.074, 0.096, 0.1, B.col('#f7f7f7'));
      B.cyl(0, 0.53, 0, 0.042, 0.06, 0.07, B.col('#f7f7f7'));
    },
  },
  hydrant: {
    name: 'Fire hydrant', size: [0.4, 0.36, 0.78], v: 2,
    build(B, v) {
      const c = B.col(v ? '#f2c80f' : '#c0161f');
      B.cyl(0, 0, 0, 0.15, 0.15, 0.05, c);
      B.cyl(0, 0.05, 0, 0.11, 0.12, 0.55, c);
      B.ball(0, 0.6, 0, 0.12, c, { scale: [1, 0.8, 1] });
      B.cyl(0, 0.68, 0, 0.03, 0.03, 0.08, c);
      B.cyl(0, 0.42, 0, 0.05, 0.05, 0.36, c, { rz: PI / 2 });
      B.cyl(0, 0.42, 0.06, 0.055, 0.055, 0.1, c, { rx: PI / 2 });
    },
  },
  newsBox: {
    name: 'Newspaper box', size: [0.46, 0.44, 1.02], v: 3,
    build(B, v) {
      const c = B.col(pick(['#1d4ed8', '#c0161f', '#2d6a4f'], v));
      for (const [x, z] of [[-0.18, -0.16], [0.18, -0.16], [-0.18, 0.16], [0.18, 0.16]]) B.box(x, 0, z, 0.04, 0.34, 0.04, B.col('#333'));
      B.box(0, 0.34, 0, 0.46, 0.64, 0.44, c);
      B.panel(0, 0.74, 0.221, 0.34, 0.26, B.col('#cfe8ef'));
      B.panel(0, 0.48, 0.221, 0.3, 0.1, B.label('NEWS', '#f1faee', '#1d3557'));
    },
  },
  trashCan: {
    name: 'Rubbish bin', size: [0.56, 0.56, 0.96], v: 2,
    build(B, v) {
      const c = v ? B.M.steel : B.col('#3f5d4a');
      B.cyl(0, 0, 0, 0.27, 0.24, 0.82, c, { seg: 20 });
      B.ball(0, 0.82, 0, 0.28, c, { scale: [1, 0.42, 1] });
      for (const y of [0.2, 0.5]) B.cyl(0, y, 0, 0.275, 0.275, 0.02, B.col('#2b2d33'), { seg: 20 });
    },
  },
  wheelieBin: {
    name: 'Wheelie bin', size: [0.58, 0.72, 1.06], v: 2,
    build(B, v) {
      const c = B.col(v ? '#1d4ed8' : '#2d6a4f');
      B.box(0, 0.05, 0.02, 0.56, 0.95, 0.64, c);
      B.box(0, 1.0, 0.04, 0.58, 0.05, 0.7, c);
      B.box(0, 0.92, -0.34, 0.5, 0.04, 0.05, B.col('#1b1b1e'));
      for (const x of [-0.24, 0.24]) B.mesh(new B.THREE.CylinderGeometry(0.1, 0.1, 0.05, 14), B.col('#1b1b1e'), x, 0.1, -0.3, { rz: PI / 2 });
    },
  },
  dumpster: {
    name: 'Skip', size: [1.8, 1.1, 1.26], start: false,
    build(B) {
      const c = B.col('#2d6a4f');
      B.box(0, 0.1, 0, 1.8, 1.0, 1.1, c);
      B.box(0, 1.1, -0.05, 1.82, 0.06, 1.12, B.col('#22543d'), { rx: -0.08 });
      for (const [x, z] of [[-0.8, -0.45], [0.8, -0.45], [-0.8, 0.45], [0.8, 0.45]]) B.ball(x, 0.08, z, 0.08, B.col('#1b1b1e'));
      B.panel(0, 0.6, 0.551, 1.0, 0.24, B.label('NO DUMPING', '#2d6a4f', '#f1faee'));
    },
  },
  jukebox: {
    name: 'Jukebox', size: [0.74, 0.52, 1.5], start: false,
    build(B) {
      B.box(0, 0, 0, 0.74, 1.1, 0.52, B.col('#7a2e3a'));
      B.mesh(new B.THREE.CylinderGeometry(0.37, 0.37, 0.52, 24, 1, false, 0, PI), B.col('#7a2e3a'), 0, 1.1, 0, { rx: PI / 2, rz: PI / 2 });
      B.panel(0, 0.86, 0.261, 0.56, 0.36, B.col('#f4d58d'));
      B.panel(0, 0.4, 0.261, 0.5, 0.36, B.M.rainbow);
      B.mesh(new B.THREE.TorusGeometry(0.33, 0.02, 6, 24, PI), B.col('#ffd166'), 0, 1.1, 0.262);
    },
  },
  gumball: {
    name: 'Gumball machine', size: [0.36, 0.36, 1.16],
    build(B) {
      const red = B.col('#c0161f');
      B.cyl(0, 0, 0, 0.16, 0.18, 0.06, red);
      B.cyl(0, 0.06, 0, 0.03, 0.03, 0.62, B.M.steel);
      B.box(0, 0.68, 0, 0.24, 0.14, 0.24, red);
      B.ball(0, 0.94, 0, 0.17, B.M.polka);
      B.cyl(0, 1.08, 0, 0.06, 0.08, 0.06, red);
    },
  },
  bicycle: {
    name: 'Bike', size: [0.5, 1.7, 1.0], start: false,
    build(B) {
      const tyre = B.col('#1f1f21');
      const frame = B.col('#e63946');
      for (const z of [-0.55, 0.55]) B.mesh(new B.THREE.TorusGeometry(0.33, 0.025, 6, 24), tyre, 0, 0.35, z, { ry: PI / 2 });
      B.cyl(0, 0.35, 0, 0.018, 0.018, 1.1, frame, { rx: PI / 2 });
      B.cyl(0, 0.35, 0.05, 0.018, 0.018, 0.55, frame, { rx: 0.3 });
      B.box(0, 0.86, -0.2, 0.12, 0.04, 0.24, B.col('#1b1b1e'));
      B.box(0, 0.95, 0.45, 0.5, 0.03, 0.03, B.col('#9aa0a6'));
    },
  },
};

export const KINDS = Object.keys(THINGS);

export function parseKey(key) {
  const [kind, v = '0'] = String(key || '').split('.');
  return [kind, Number(v) | 0];
}

export function thingKey(kind, v = 0) {
  const def = THINGS[kind];
  return def && (def.v || 1) > 1 ? `${kind}.${v % def.v}` : kind;
}

export const thingDef = (key) => THINGS[parseKey(key)[0]] || null;
export const thingName = (key) => thingDef(key)?.name || 'something';

// Build one thing into a new group. kit supplies THREE, materials and UV-scaled geometry.
export function buildThing(kit, key) {
  const [kind, v] = parseKey(key);
  const def = THINGS[kind];
  if (!def) return null;
  const { THREE } = kit;
  const group = new THREE.Group();
  const tileOf = (m) => (m && m.userData && m.userData.tile) || 2;
  const put = (geom, mat, x, y, z, o = {}) => {
    const m = new THREE.Mesh(geom, mat);
    m.position.set(x, y, z);
    m.rotation.set(o.rx || 0, o.ry || 0, o.rz || 0);
    if (o.scale) m.scale.set(...o.scale);
    group.add(m);
    return m;
  };
  const B = {
    THREE,
    col: kit.col,
    M: kit.M,
    label: kit.label,
    // y is the bottom of the box / cylinder; balls and meshes are placed by their centre.
    box: (x, y, z, w, h, d, mat, o) => put(kit.uvBox(w, h, d, Array.isArray(mat) ? mat.map(tileOf) : tileOf(mat)), mat, x, y + h / 2, z, o),
    cyl: (x, y, z, rt, rb, h, mat, o = {}) => put(kit.uvCylinder(rt, rb, h, tileOf(mat), o.seg || 14), mat, x, y + h / 2, z, o),
    ball: (x, y, z, r, mat, o) => put(kit.uvSphere(r, tileOf(mat), 14, 10), mat, x, y, z, o),
    mesh: (geom, mat, x, y, z, o) => put(geom, mat, x, y, z, o),
    panel: (x, y, z, w, h, mat, ry = 0) => put(new THREE.PlaneGeometry(w, h), mat, x, y, z, { ry }),
  };
  def.build(B, v % (def.v || 1));
  group.userData.thing = key;
  return group;
}

// Footprint of a thing turned by angle ry, as an axis-aligned box around (x, z).
export function turnedBox(lx0, lz0, lx1, lz1, ry) {
  const c = Math.cos(ry);
  const s = Math.sin(ry);
  let minX = Infinity;
  let maxX = -Infinity;
  let minZ = Infinity;
  let maxZ = -Infinity;
  for (const [lx, lz] of [[lx0, lz0], [lx1, lz0], [lx0, lz1], [lx1, lz1]]) {
    const x = lx * c + lz * s;
    const z = -lx * s + lz * c;
    minX = Math.min(minX, x);
    maxX = Math.max(maxX, x);
    minZ = Math.min(minZ, z);
    maxZ = Math.max(maxZ, z);
  }
  return [minX, minZ, maxX, maxZ];
}
