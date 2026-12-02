/* woerterfilter.ts – Wörter nach bekannten Buchstaben bzw. TIPP10-Lektion filtern
 *
 * Genutzt vom Dialog „Wörter filtern“ (components/modals/WordFilterModal.tsx). Erreichbar über
 * „eigener Text“ (Ersetzen/Hinzufügen/Herunterladen) und über das Filter-Symbol in der Leiste
 * über dem Text (direktModus: nur „Üben“, startet sofort).
 *
 * bekannteZeichen(nr, lektionen)  alle Zeichen der Lektionen 1…nr (Großbuchstaben erst ab Lektion 6)
 * zeichenAusEingabe(text)          Zeichen aus dem Eingabefeld (ohne Leerzeichen); enthält die Eingabe
 *                                  keinen Großbuchstaben, gelten nur Kleinbuchstaben
 * filtereWoerter(w, zeichen, min, max)  Wörter, die nur aus diesen Zeichen bestehen (ohne Doppelte)
 * zufallsText(w, zeichenzahl)      zufällige Wörter mit Leerzeichen, höchstens zeichenzahl Zeichen,
 *                                  endet mit einem ganzen Wort
 * starteMitWoertern(w)             eigener Text: Wörter zufällig, 50 Wörter, Test neu starten
 * direktModus, setDirektModus      Dialog über das Filter-Symbol geöffnet?
 * filterAktiv                      läuft gerade ein Text aus dem Filter-Symbol?
 * lies/merke                       Einstellungen des Dialogs in localStorage (pockettype.filter.*)
 */
import { createSignal } from "solid-js";

import { setConfig } from "../config/setters";
import { restartTestEvent } from "../events/test";
import { getLoadedChallenge, setLoadedChallenge } from "../states/test";
import * as CustomText from "../test/custom-text";
import * as PractiseWords from "../test/practise-words";
import type { Lektion } from "./lektionen";

export const WOERTER_IM_TEST = 50;

const [direktModusSignal, setDirektModusSignal] = createSignal(false);
export const direktModus = direktModusSignal;
export const setDirektModus = setDirektModusSignal;

const [filterAktivSignal, setFilterAktivSignal] = createSignal(false);
export const filterAktiv = filterAktivSignal;
export const setFilterAktiv = setFilterAktivSignal;

export function bekannteZeichen(nr: number, lektionen: Lektion[]): Set<string> {
  const zeichen = new Set<string>();
  for (const l of lektionen) {
    if (l.nr > nr) continue;
    for (const z of l.zeilen.join("")) {
      if (z.trim() !== "") zeichen.add(z);
    }
  }
  return zeichen;
}

export function zeichenAusEingabe(text: string): Set<string> {
  return new Set([...text].filter((z) => z.trim() !== ""));
}

/** Zeichen als Text fürs Eingabefeld: Kleinbuchstaben, Großbuchstaben, übrige Zeichen */
export function zeichenAlsText(zeichen: Set<string>): string {
  const alle = [...zeichen].sort((a, b) => a.localeCompare(b, "de"));
  const klein = alle.filter((z) => z !== z.toUpperCase());
  const gross = alle.filter((z) => z !== z.toLowerCase());
  const rest = alle.filter(
    (z) => z === z.toUpperCase() && z === z.toLowerCase(),
  );
  return [klein, gross, rest]
    .map((g) => g.join(""))
    .filter((g) => g !== "")
    .join(" ");
}

export function filtereWoerter(
  woerter: string[],
  zeichen: Set<string>,
  min = 1,
  max = 999,
): string[] {
  if (zeichen.size === 0) return [];
  const out = new Set<string>();
  for (const w of woerter) {
    if (w.length < min || w.length > max) continue;
    if ([...w].every((z) => zeichen.has(z))) out.add(w);
  }
  return [...out];
}

export function zufallsText(
  woerter: string[],
  zeichenzahl: number,
  zufall: () => number = Math.random,
): string {
  if (woerter.length === 0) return "";
  let text = "";
  let letztes = "";
  let fehlversuche = 0;
  while (fehlversuche < 50) {
    const w = woerter[Math.floor(zufall() * woerter.length)] ?? "";
    if (w === letztes && woerter.length > 1) continue;
    const neu = text === "" ? w : `${text} ${w}`;
    if (neu.length > zeichenzahl) {
      fehlversuche++;
      continue;
    }
    text = neu;
    letztes = w;
  }
  return text;
}

export function starteMitWoertern(woerter: string[]): void {
  CustomText.setText(woerter);
  CustomText.setMode("random");
  CustomText.setPipeDelimiter(false);
  CustomText.setLimitMode("word");
  CustomText.setLimitValue(WOERTER_IM_TEST);
  if (getLoadedChallenge() !== null) setLoadedChallenge(null);
  setConfig("mode", "custom");
  PractiseWords.resetBefore();
  setFilterAktivSignal(true);
  restartTestEvent.dispatch();
}

export function lies(k: string): string | null {
  try {
    return localStorage.getItem(`pockettype.filter.${k}`);
  } catch {
    return null;
  }
}

export function merke(k: string, v: string): void {
  try {
    localStorage.setItem(`pockettype.filter.${k}`, v);
  } catch {
    // ohne Speicher gilt die Wahl bis zum Neuladen
  }
}
