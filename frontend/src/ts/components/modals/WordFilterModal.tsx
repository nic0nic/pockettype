// pockettype: Dialog „Wörter filtern“ neu (statt des englischen „words filter“ von Monkeytype).
// Wörter eines deutschen Wörterbuchs, die nur aus bekannten Zeichen bestehen; die Zeichen kommen
// aus dem Eingabefeld oder aus einer TIPP10-Lektion. Logik in pockettype/woerterfilter.ts.
// Über „eigener Text“: Ersetzen, Hinzufügen, Herunterladen (.txt). Über das Filter-Symbol: Üben.
import type { Language } from "@monkeytype/schemas/languages";

import { tryCatch } from "@monkeytype/util/trycatch";
import {
  createMemo,
  createResource,
  createSignal,
  JSXElement,
  Setter,
  Show,
} from "solid-js";

import { createDebouncedSignal } from "../../hooks/createDebouncedSignal";
import { t, languageName } from "../../pockettype/i18n";
import { ladeLektionen, lektionsName } from "../../pockettype/lektionen";
import {
  bekannteZeichen,
  direktModus,
  filtereWoerter,
  lies,
  merke,
  starteMitWoertern,
  zeichenAlsText,
  zeichenAusEingabe,
  zufallsText,
} from "../../pockettype/woerterfilter";
import { hideModal } from "../../states/modals";
import {
  showNoticeNotification,
  showSuccessNotification,
} from "../../states/notifications";
import * as JSONData from "../../utils/json-data";
import * as Misc from "../../utils/misc";
import { AnimatedModal } from "../common/AnimatedModal";
import { Button } from "../common/Button";
import { LabeledField } from "../ui/form/LabeledField";
import SlimSelect from "../ui/SlimSelect";

type CustomTextIncomingData =
  | ({ set?: boolean; long?: boolean } & (
      | { text: string; splitText?: never }
      | { text?: never; splitText: string[] }
    ))
  | null;

const WOERTERBUECHER = ["german_10k", "german_1k", "german"];

const woerterbuchOptionen = WOERTERBUECHER.map((w) => ({
  value: w,
  text: languageName(w).replace(/_/g, " "),
}));

export function WordFilterModal(props: {
  setChainedData: Setter<CustomTextIncomingData>;
}): JSXElement {
  const gespeichertesBuch = lies("woerterbuch") ?? "";
  const [woerterbuch, setWoerterbuch] = createSignal(
    WOERTERBUECHER.includes(gespeichertesBuch)
      ? gespeichertesBuch
      : "german_10k",
  );
  const [buchstaben, setBuchstaben] = createSignal(lies("buchstaben") ?? "");
  const [lektionNr, setLektionNr] = createSignal(Number(lies("lektion")) || 0);
  const [minLaenge, setMinLaenge] = createSignal(lies("min") ?? "");
  const [maxLaenge, setMaxLaenge] = createSignal(lies("max") ?? "");
  const [zeichenzahl, setZeichenzahl] = createSignal(
    lies("zeichenzahl") ?? "300",
  );

  const [lektionen] = createResource(async () => {
    const { data } = await tryCatch(ladeLektionen());
    return data ?? [];
  });

  const lektionsOptionen = () => [
    { value: "0", text: t("filter.keineLektion") },
    ...(lektionen() ?? []).map((l) => ({
      value: String(l.nr),
      text: lektionsName(l.nr),
    })),
  ];

  const [woerterListe] = createResource(woerterbuch, async (lang) => {
    const { data } = await tryCatch(JSONData.getLanguage(lang as Language));
    return data?.words ?? null;
  });

  const eingaben = () => ({
    buchstaben: buchstaben(),
    min: minLaenge(),
    max: maxLaenge(),
  });
  const verzoegert = createDebouncedSignal(eingaben, 250);

  const treffer = createMemo<string[] | null>(() => {
    const woerter = woerterListe();
    if (woerter === null || woerter === undefined) return null;
    const e = verzoegert();
    return filtereWoerter(
      woerter,
      zeichenAusEingabe(e.buchstaben),
      e.min === "" ? 1 : parseInt(e.min),
      e.max === "" ? 999 : parseInt(e.max),
    );
  });

  const waehleLektion = (wert: string | undefined) => {
    const nr = Number(wert) || 0;
    setLektionNr(nr);
    merke("lektion", String(nr));
    if (nr > 0) {
      const text = zeichenAlsText(bekannteZeichen(nr, lektionen() ?? []));
      setBuchstaben(text);
      merke("buchstaben", text);
    }
  };

  const aktuelleTreffer = (): string[] | null => {
    // ohne Verzögerung, falls direkt nach dem Tippen geklickt wird
    const woerter = woerterListe();
    if (!woerter) return null;
    const w = filtereWoerter(
      woerter,
      zeichenAusEingabe(buchstaben()),
      minLaenge() === "" ? 1 : parseInt(minLaenge()),
      maxLaenge() === "" ? 999 : parseInt(maxLaenge()),
    );
    if (w.length === 0) {
      showNoticeNotification(t("filter.keineWoerter"));
      return null;
    }
    return w;
  };

  const uebernehmen = (set: boolean) => {
    const w = aktuelleTreffer();
    if (!w) return;
    props.setChainedData({ splitText: w, set });
    hideModal("WordFilter");
  };

  const ueben = () => {
    const w = aktuelleTreffer();
    if (!w) return;
    hideModal("WordFilter");
    starteMitWoertern(w);
  };

  const passtZurLektion = () =>
    lektionNr() > 0 &&
    buchstaben() ===
      zeichenAlsText(bekannteZeichen(lektionNr(), lektionen() ?? []));

  const herunterladen = () => {
    const w = aktuelleTreffer();
    if (!w) return;
    const n = parseInt(zeichenzahl());
    if (!(n > 0)) {
      showNoticeNotification(t("filter.zeichenzahlFehlt"));
      return;
    }
    const text = zufallsText(w, n);
    const name = passtZurLektion()
      ? `tipptext-lektion-${lektionNr()}-${n}-zeichen.txt`
      : `tipptext-${n}-zeichen.txt`;
    Misc.download({
      filename: name,
      data: new Blob([text], { type: "text/plain;charset=utf-8" }),
    });
    showSuccessNotification(t("filter.heruntergeladen", { n: text.length }));
  };

  const zahlFeld = (
    wert: () => string,
    setzen: (v: string) => void,
    schluessel: string,
  ) => (
    <input
      type="number"
      min="1"
      class="w-full"
      value={wert()}
      onInput={(e) => {
        setzen(e.currentTarget.value);
        merke(schluessel, e.currentTarget.value);
      }}
    />
  );

  return (
    <AnimatedModal
      id="WordFilter"
      modalClass="max-w-[600px]"
      title={t("filter.titel")}
    >
      <div class="grid gap-4">
        <LabeledField label={t("filter.woerterbuch")}>
          <SlimSelect
            appendTo="container"
            options={woerterbuchOptionen}
            selected={woerterbuch()}
            onChange={(v) => {
              if (v === undefined) return;
              setWoerterbuch(v);
              merke("woerterbuch", v);
            }}
          />
        </LabeledField>
        <LabeledField label={t("filter.lektion")}>
          <SlimSelect
            appendTo="container"
            options={lektionsOptionen()}
            selected={String(lektionNr())}
            onChange={waehleLektion}
          />
        </LabeledField>
        <LabeledField label={t("filter.buchstaben")}>
          <input
            type="text"
            class="w-full"
            autocomplete="off"
            placeholder="asdfjklö en"
            value={buchstaben()}
            onInput={(e) => {
              setBuchstaben(e.currentTarget.value);
              merke("buchstaben", e.currentTarget.value);
            }}
          />
        </LabeledField>
        <div class="text-xs text-sub">{t("filter.hinweis")}</div>
        <div class="grid grid-cols-2 gap-4">
          <LabeledField label={t("filter.min")}>
            {zahlFeld(minLaenge, setMinLaenge, "min")}
          </LabeledField>
          <LabeledField label={t("filter.max")}>
            {zahlFeld(maxLaenge, setMaxLaenge, "max")}
          </LabeledField>
        </div>
        <div class="text-center text-xs text-sub">
          {(() => {
            const w = treffer();
            if (w === null) return t("filter.laedt");
            return t("filter.gefunden", { n: w.length });
          })()}
        </div>
        <Show when={(treffer()?.length ?? 0) > 0}>
          <div class="text-center text-sm break-words text-sub">
            {treffer()?.slice(0, 30).join(" ")}
            {(treffer()?.length ?? 0) > 30 ? " …" : ""}
          </div>
        </Show>
        <Show
          when={!direktModus()}
          fallback={
            <>
              <div class="text-xs text-sub">{t("filter.uebenHinweis")}</div>
              <Button
                variant="button"
                fa={{ icon: "fa-keyboard" }}
                text={t("filter.ueben")}
                onClick={ueben}
              />
            </>
          }
        >
          <div class="text-xs text-sub">{t("filter.ersetzenHinweis")}</div>
          <div class="grid grid-cols-2 gap-2">
            <Button
              variant="button"
              text={t("filter.ersetzen")}
              onClick={() => uebernehmen(true)}
            />
            <Button
              variant="button"
              text={t("filter.hinzufuegen")}
              onClick={() => uebernehmen(false)}
            />
          </div>
          <div class="grid grid-cols-[1fr_auto] items-end gap-2">
            <LabeledField label={t("filter.zeichenzahl")}>
              {zahlFeld(zeichenzahl, setZeichenzahl, "zeichenzahl")}
            </LabeledField>
            <Button
              variant="button"
              fa={{ icon: "fa-file-download" }}
              text={t("filter.herunterladen")}
              onClick={herunterladen}
            />
          </div>
        </Show>
      </div>
    </AnimatedModal>
  );
}
