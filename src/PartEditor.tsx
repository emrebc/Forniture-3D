import { useLayoutEffect, useRef, useState } from "react";
import { Check, ChevronLeft, ChevronRight, Pipette } from "lucide-react";
import { catalog, hasCounter } from "./catalog";
import { isDining } from "./dining";
import { editableFinishes, primaryFinishChange } from "./parts";
import { Icon } from "./common";
import type { Item } from "./types";

const palette = [
  ["Kırık beyaz", "#f4eee3"],
  ["Keten", "#dfcfb6"],
  ["Kum", "#c3a588"],
  ["Vizon", "#99816f"],
  ["Ceviz", "#764728"],
  ["Antrasit", "#353639"],
  ["Kiremit", "#bb6748"],
  ["Gül kurusu", "#af7776"],
  ["Safran", "#ca9246"],
  ["Adaçayı", "#879377"],
  ["Petrol", "#365c5d"],
  ["Çivit", "#465c7c"],
];
const tops = [
  ["oak", "Meşe", "#c99b6d"],
  ["walnut", "Ceviz", "#8c5535"],
  ["porcelain", "Porselen", "#f5f1eb"],
  ["travertine", "Traverten", "#d9c5ac"],
] as const;
const legs = [
  ["oak", "Meşe", "#a2744e"],
  ["walnut", "Ceviz", "#764728"],
  ["metal", "Metal", "#434443"],
] as const;

export function ColorField({
  value,
  onChange,
}: {
  value: string;
  onChange: (color: string) => void;
}) {
  const [hex, set] = useState(value);
  const valid = /^#?[0-9a-f]{6}$/i.test(hex);
  const picker = useRef<HTMLInputElement>(null);
  // Native color controls report many intermediate input events while dragging.
  // A single change event commits the color and creates one undo entry.
  useLayoutEffect(() => {
    const el = picker.current!;
    const commitColor = () => {
      if (el.value !== value) onChange(el.value);
    };
    el.addEventListener("change", commitColor);
    return () => el.removeEventListener("change", commitColor);
  }, [value, onChange]);
  function commit() {
    if (!valid) {
      set(value);
      return;
    }
    const result = ("#" + hex.replace("#", "")).toLowerCase();
    if (result !== value.toLowerCase()) onChange(result);
    set(result);
  }
  return (
    <>
      <div className="custom-color">
        <label title="Özel renk seç" className="color-picker">
          <span style={{ backgroundColor: value }} />
          <Pipette />
          <input
            type="color"
            aria-label="Özel renk seç"
            ref={picker}
            defaultValue={value}
          />
        </label>
        <label className="inputrow">
          HEX
          <input
            aria-label="HEX renk kodu"
            aria-invalid={!valid}
            spellCheck={false}
            maxLength={7}
            value={hex}
            onChange={(e) => set(e.target.value.trim())}
            onBlur={commit}
            onFocus={(e) => e.currentTarget.select()}
            onKeyDown={(e) => {
              if (e.key === "Enter") {
                if (valid) e.currentTarget.blur();
              }
              if (e.key === "Escape") {
                e.stopPropagation();
                set(value);
              }
            }}
          />
        </label>
      </div>
      {!valid && (
        <small className="danger">6 basamaklı bir renk kodu girin.</small>
      )}
    </>
  );
}

export function PartEditor({
  item: i,
  change,
}: {
  item: Item;
  change: (p: Partial<Item>) => void;
}) {
  const dining = isDining(i.kind);
  const [selected, select] = useState(hasCounter(i.kind) ? "counter" : "main");
  const parts = editableFinishes(i);
  const index = Math.max(
    0,
    parts.findIndex((p) => p.key === selected),
  );
  const { color, key, label } = parts[index];
  const top = dining && key === "main",
    leg = dining && key === "legs";
  function applyColor(value: string) {
    if (
      value === color &&
      !(
        key === "main" &&
        hasCounter(i.kind) &&
        (i.parts?.doors || i.parts?.base)
      )
    )
      return;
    if (key === "main") change(primaryFinishChange(i, value));
    else if (key === "counter") change({ counter: value });
    else change({ parts: { ...i.parts, [key]: value } });
  }
  function reset() {
    if (key === "main") {
      const match = top && tops.find(([m]) => m === i.topMaterial);
      change(
        primaryFinishChange(
          i,
          match ? match[2] : catalog.find((e) => e.kind === i.kind)!.color,
        ),
      );
    } else if (key === "counter") change({ counter: "#f4eee3" });
    else {
      const overrides = { ...i.parts };
      delete overrides[key];
      change({ parts: overrides });
    }
  }
  return (
    <div className="part-editor">
      {parts.length === 2 && (
        <div
          className="material-list finish-pair"
          role="group"
          aria-label="Parça seç"
        >
          {parts.map((part) => (
            <button
              key={part.key}
              aria-pressed={key === part.key}
              onClick={() => select(part.key)}
            >
              <i style={{ backgroundColor: part.color }} /> {part.label}
            </button>
          ))}
        </div>
      )}
      {parts.length > 2 && (
        <>
          <div className="row part-title">
            <h3>Parça</h3>
            <small>
              {index + 1} / {parts.length}
            </small>
          </div>
          <div className="part-select">
            <Icon
              icon={ChevronLeft}
              label="Önceki parça"
              action={() =>
                select(parts[(index + parts.length - 1) % parts.length].key)
              }
            />
            <select
              aria-label="Parça seç"
              className="plain"
              value={key}
              onChange={(e) => select(e.target.value)}
            >
              {parts.map((p) => (
                <option key={p.key} value={p.key}>
                  {p.label}
                </option>
              ))}
            </select>
            <Icon
              icon={ChevronRight}
              label="Sonraki parça"
              action={() => select(parts[(index + 1) % parts.length].key)}
            />
          </div>
        </>
      )}
      {(top || leg) && (
        <>
          <div className="row part-title">
            <h3>Malzeme</h3>
          </div>
          <div className="material-list">
            {top
              ? tops.map(([material, name, tint]) => (
                  <button
                    key={material}
                    aria-pressed={(i.topMaterial ?? "oak") === material}
                    onClick={() =>
                      change({ topMaterial: material, color: tint })
                    }
                  >
                    <i className={material} />
                    {name}
                  </button>
                ))
              : legs.map(([material, name, tint]) => (
                  <button
                    key={material}
                    aria-pressed={(i.legMaterial ?? "oak") === material}
                    onClick={() =>
                      change({
                        legMaterial: material,
                        parts: { ...i.parts, legs: tint },
                      })
                    }
                  >
                    <i className={material} />
                    {name}
                  </button>
                ))}
          </div>
        </>
      )}
      <div className="row part-title">
        <h3>Renk</h3>
        <button
          className="link"
          title={label + " rengini sıfırla"}
          onClick={reset}
        >
          Rengi sıfırla
        </button>
      </div>
      <div className="part-palette">
        {palette.map(([name, tint]) => (
          <button
            key={tint}
            aria-label={name}
            title={name}
            aria-pressed={color.toLowerCase() === tint}
            style={{ backgroundColor: tint }}
            onClick={() => applyColor(tint)}
          >
            {color.toLowerCase() === tint && <Check />}
          </button>
        ))}
      </div>
      <ColorField key={key + color} value={color} onChange={applyColor} />
    </div>
  );
}
