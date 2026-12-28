// Anybody's width axis runs from 50 % to 150 %, and the edges of a word follow it in a straight line. Four numbers per
// word are enough to stretch it to an exact width, without measuring anything in the browser.

/** Where the ink of each word begins and ends at weight 900, in em: [left, right] at 50 %, then [left, right] at 150 %. */
export const WORDS: Record<string, readonly [number, number, number, number]> = {
  Track: [.005, 1.82, .062, 5.043], Interligne: [.006, 3.065, .112, 8.694],
  Voxline: [.005, 2.252, .043, 6.16], Octet: [.005, 1.673, .04, 4.853],
};

/** The empty strip before the word, and the width of its ink, in em. */
export function ink(word: string, stretch: number): { left: number; width: number } {
  const [l0, r0, l1, r1] = WORDS[word], t = (stretch - 50) / 100;
  const left = l0 + (l1 - l0) * t;
  return { left, width: r0 + (r1 - r0) * t - left };
}
