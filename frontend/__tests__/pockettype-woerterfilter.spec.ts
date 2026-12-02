import { describe, it, expect } from "vitest";
import type { Lektion } from "../src/ts/pockettype/lektionen";
import {
  bekannteZeichen,
  filtereWoerter,
  zeichenAlsText,
  zeichenAusEingabe,
  zufallsText,
} from "../src/ts/pockettype/woerterfilter";

const lektionen: Lektion[] = [
  { nr: 1, titel: "asdf jklö", saetze: false, zeilen: ["asdf jklö", "das"] },
  { nr: 2, titel: "en", saetze: false, zeilen: ["enen nene", "denken"] },
  {
    nr: 6,
    titel: "Großschreibung",
    saetze: false,
    zeilen: ["Ende", "Nase"],
  },
];

describe("woerterfilter", () => {
  it("bekannteZeichen: Zeichen der Lektionen bis nr, ohne Leerzeichen", () => {
    expect(zeichenAlsText(bekannteZeichen(1, lektionen))).toBe("adfjklös");
    expect(bekannteZeichen(2, lektionen).has("n")).toBe(true);
    expect(bekannteZeichen(2, lektionen).has("E")).toBe(false);
    expect(bekannteZeichen(6, lektionen).has("E")).toBe(true);
    expect(bekannteZeichen(6, lektionen).has(" ")).toBe(false);
  });

  it("filtereWoerter: nur bekannte Zeichen, Groß/klein getrennt", () => {
    const w = ["das", "Das", "denken", "Haus", "als", "das"];
    expect(filtereWoerter(w, zeichenAusEingabe("asdf jklö"))).toEqual([
      "das",
      "als",
    ]);
    expect(filtereWoerter(w, zeichenAusEingabe("asdf jklö D"))).toEqual([
      "das",
      "Das",
      "als",
    ]);
    expect(filtereWoerter(w, zeichenAusEingabe(""))).toEqual([]);
    expect(filtereWoerter(w, zeichenAusEingabe("asdl"), 1, 2)).toEqual([]);
  });

  it("zufallsText: höchstens zeichenzahl, endet mit ganzem Wort", () => {
    const w = ["das", "als", "fall", "lass"];
    for (let i = 0; i < 20; i++) {
      const text = zufallsText(w, 50);
      expect(text.length).toBeLessThanOrEqual(50);
      expect(text.length).toBeGreaterThan(40);
      for (const teil of text.split(" ")) expect(w).toContain(teil);
    }
    expect(zufallsText([], 50)).toBe("");
    expect(zufallsText(["lang"], 3)).toBe("");
  });
});
