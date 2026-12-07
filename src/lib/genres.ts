/** Music styles a night can have. Stored as these keys; labels live in the dictionaries. */
export const GENRES = [
  "reggaeton",
  "latin",
  "commercial",
  "techno",
  "house",
  "electronic",
  "hiphop",
  "pop",
  "indie",
  "rock",
  "eighties",
] as const;
export type Genre = (typeof GENRES)[number];
export const isGenre = (value: string): value is Genre => (GENRES as readonly string[]).includes(value);
