import { describe, expect, it } from "vitest";
import { counted, pluralWord } from "../src/lib/plural";

describe("Russian count labels", () => {
  it.each([[0, "событий"], [1, "событие"], [2, "события"], [5, "событий"], [11, "событий"], [21, "событие"], [24, "события"]])(
    "uses the right form for %i", (value, word) => {
      expect(pluralWord(value, "событие", "события", "событий")).toBe(word);
      expect(counted(value, "событие", "события", "событий")).toBe(`${value} ${word}`);
    });
});
