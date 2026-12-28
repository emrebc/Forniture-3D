import { useState } from "react";
import { fmt } from "./catalog";
import { Field } from "./common";
import { isDining } from "./dining";
import { diningFit } from "./diningFit";
import { circularProfile, dimensions, isCircular } from "./measurements";
import type { Item } from "./types";

export function ItemDimensions({
  item: i,
  change,
  invalid,
  radius,
  setRadius,
}: {
  radius: boolean;
  setRadius: (v: boolean) => void;
  item: Item;
  change: (p: Partial<Item>) => void;
  invalid: boolean;
}) {
  const [showTop, setTop] = useState(false);

  const fit = isDining(i.kind) ? diningFit(i) : undefined;
  const circle = isCircular(i);
  const top = !!fit && (circle || showTop);
  const size = dimensions(i, top);
  const pair = (w: number, d: number) => fmt(w, 1) + " × " + fmt(d, 1) + " cm";
  const resize = (k: "w" | "d" | "h", n: number) => change(size.resize(k, n));
  if (circle) {
    const factor = radius ? 2 : 1;
    const other = radius ? "Çap " + fmt(size.w) : "Yarıçap " + fmt(size.w / 2);
    return (
      <>
        <div className="row subtitle circle-title">
          <h3>{fit ? "Masa tablası" : "Ölçüler"}</h3>
          <div className="radial-toggle" role="group" aria-label="Daire ölçüsü">
            {["Yarıçap", "Çap"].map((name, j) => (
              <button
                type="button"
                key={name}
                aria-pressed={radius === (j === 0)}
                disabled={invalid}
                onClick={() => setRadius(j === 0)}
              >
                {name}
              </button>
            ))}
          </div>
        </div>
        <div className="fields">
          <Field
            key={radius ? "r" : "d"}
            min={0.1 / factor}
            max={100000 / factor}
            label={radius ? "Yarıçap" : "Çap"}
            value={size.w / factor}
            onChange={(n) => resize("w", n * factor)}
          />
          <Field
            label="Yükseklik"
            value={size.h}
            onChange={(n) => resize("h", n)}
          />
        </div>
        <div className="circle-summary">
          <svg
            viewBox="0 0 40 40"
            width="38"
            height="38"
            fill="none"
            stroke="currentColor"
            aria-hidden="true"
          >
            <circle cx="20" cy="20" r="17" strokeWidth="1.5" />
            <circle cx="20" cy="20" r="2" fill="currentColor" />
            <path
              d={radius ? "M20 20L34.7 11" : "M5.3 29L34.7 11"}
              strokeWidth="1.8"
            />
          </svg>
          <p>
            <strong>{other} cm</strong>
            {fit ? (
              <span>
                {fit.seats} sandalye dahil {fmt(i.w)} cm
              </span>
            ) : (
              <span>Çevre {fmt(size.w * Math.PI, 1)} cm</span>
            )}
          </p>
        </div>
      </>
    );
  }
  return (
    <>
      <div className="row subtitle">
        <h3>{fit ? (top ? "Tabla ölçüleri" : "Takım ölçüleri") : "Ölçüler"}</h3>
        {fit && (
          <button
            className="link"
            disabled={invalid}
            onClick={() => setTop(!showTop)}
          >
            {top ? "Takım ölçüsü gir" : "Tabla ölçüsü gir"}
          </button>
        )}
        <span>cm</span>
      </div>
      <div className="fields three">
        {(["w", "d", "h"] as const).map((axis, j) => (
          <Field
            key={axis}
            label={
              [
                i.kind === "beam" ? "Uzunluk" : "Genişlik",
                "Derinlik",
                "Yükseklik",
              ][j]
            }
            value={size[axis]}
            unit=""
            onChange={(n) => resize(axis, n)}
          />
        ))}
      </div>
      {fit && (
        <p className="description">
          {fit.seats} kişilik ·{" "}
          {top
            ? "Sandalyelerle " + pair(i.w, i.d)
            : "Tabla " +
              pair((i.w * fit.topW) / fit.width, (i.d * fit.topD) / fit.depth)}
          . Takım birlikte ölçeklenir.
        </p>
      )}
      {circularProfile(i.kind) && (
        <p className="description">
          Bu ürün oval ölçülerle kaydedilmiş.{" "}
          <button
            className="link"
            disabled={invalid}
            onClick={() => change({ d: i.w })}
          >
            Genişliği çap olarak kullan
          </button>
        </p>
      )}
    </>
  );
}
