// Anybody's width axis runs from 50 % to 150 %, and the edges of a word follow it in a straight line. Four numbers per
// word are enough to stretch it to an exact width, without measuring anything in the browser.

/** Where the ink of each word begins and ends at weight 900, in em: [left, right] at 50 %, then [left, right] at 150 %. */
export const WORDS: Record<string, readonly [number, number, number, number]> = {
  vidgame: [.005, 2.627, .007, 7.31], Track: [.005, 1.82, .062, 5.043], "LETEC+": [.005, 1.675, .07, 5.345],
  Voxline: [.005, 2.252, .043, 6.16], Octet: [.005, 1.673, .04, 4.853],
};

/** The empty strip before the word, and the width of its ink, in em. */
export function ink(word: string, stretch: number): { left: number; width: number } {
  const [l0, r0, l1, r1] = WORDS[word], t = (stretch - 50) / 100;
  const left = l0 + (l1 - l0) * t;
  return { left, width: r0 + (r1 - r0) * t - left };
}

/** The tallest setting whose ink fills `width` exactly, up to `maxSize`; short of `width` only if 150 % is not enough. */
export function fit(word: string, width: number, maxSize: number): { size: number; stretch: number; left: number } {
  const narrow = ink(word, 50).width, wide = ink(word, 150).width;
  const size = Math.max(1, Math.min(maxSize, width / narrow));
  const stretch = Math.min(150, Math.max(50, 50 + 100 * (width / size - narrow) / (wide - narrow)));
  return { size, stretch, left: ink(word, stretch).left * size };
}
