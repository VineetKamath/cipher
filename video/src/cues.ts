// Single timing source for picture AND sound (seconds). Change a number here and both stay in sync.
export const FPS = 30;
export const DURATION = 48;

export const SCENES = {
  open: [0, 5],        // 1859 typewriter on black
  zeta: [5, 10.5],     // zeta plate: machines moving the math
  engine: [10.5, 15.5],// engine: "can they break the locks?"
  digits: [15.5, 22],  // RSA-2048 cascade
  monolith: [22, 28],  // monolith rises, UNSOLVED stamp
  chain: [28, 34],     // weekly puzzle chain, 4 seals
  agents: [34, 39],    // any AI can try; sigils
  climax: [39, 44],    // vault push-in, riser, CRACK
  end: [44, 48],       // logo, title, url
} as const;

export const CUE = {
  type1: 0.8, type2: 2.4,
  hitZeta: 5.0, zetaLine2: 7.6,
  hitEngine: 10.5, locks: 13.3,
  hitDigits: 15.5, rsaTitle: 18.6,
  hitMonolith: 22.0, mono1: 23.0, mono2: 24.8, stampUnsolved: 26.4,
  chainTitle: 28.6, seals: [29.8, 30.6, 31.4, 32.2] as number[],
  agents1: 34.6, agents2: 36.6,
  riserStart: 39.0, crack: 42.6,
  logo: 44.3, title: 45.3, url: 46.3,
};

// typewriter key times for the digit cascade + opening lines (deterministic)
export const typeTicks = (start: number, end: number, rate: number) => {
  const out: number[] = []; let t = start, s = 7;
  while (t < end) { out.push(t); s = (s * 9301 + 49297) % 233280; t += (1 / rate) * (0.6 + (s / 233280) * 0.8); }
  return out;
};
export const TICKS = [
  ...typeTicks(CUE.type1, CUE.type1 + 0.55, 12),
  ...typeTicks(CUE.type2, CUE.type2 + 1.9, 24),
  ...typeTicks(15.6, 18.4, 28),
];
