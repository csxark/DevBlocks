/**
 * Code points with a glyph in every weight of each pack, read from the fonts' cmap tables
 * (see test/font-coverage.test.ts, which re-checks them). A number is one code point, a pair a range.
 */
export type CodepointRange = number | readonly [number, number];

export const LATIN_RANGES: readonly CodepointRange[] = [
  0,
  [32, 126],
  [160, 172],
  [174, 255],
  305,
  [338, 339],
  700,
  710,
  730,
  732,
  [768, 769],
  [771, 772],
  [776, 777],
  803,
  [8211, 8212],
  [8216, 8218],
  [8220, 8222],
  8226,
  8230,
  [8242, 8243],
  [8249, 8250],
  8260,
  8364,
  8482,
  8593,
  8595,
  8722,
  65279,
];
export const CYRILLIC_RANGES: readonly CodepointRange[] = [
  [1024, 1119],
  [1168, 1169],
  [1200, 1201],
  8470,
];
export const GREEK_RANGES: readonly CodepointRange[] = [
  [884, 886],
  [890, 895],
  [900, 906],
  908,
  [910, 929],
  [931, 983],
  [988, 989],
  [1008, 1014],
  [1017, 1018],
  [1020, 1023],
];
