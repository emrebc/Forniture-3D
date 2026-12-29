import { PackageOpen, Trash2, X } from "lucide-react";
import type { Item } from "./types";
import { ItemPhoto } from "./ItemPreview";
import { useLayoutEffect, useState, useRef } from "react";
import { sizeLabel } from "./measurements";
import { catalog } from "./catalog";
import { Icon } from "./common";
import "./staging.css";

export const itemMime = "application/forniture-3d";
export const kindPrefix = itemMime + "-";
export const indexPrefix = itemMime + "-index-";
export const stagedMime = itemMime + "-staged";

export type Tray = {
  items: Item[];
  open: boolean;
  toggle: (v: boolean) => void;
  restore: (i: Item) => void;
  remove: (i: Item) => void;
  add: (k: Item["kind"]) => void;
};
type Contact = { clientX: number; clientY: number };
type Slide = (item: Item, point: Contact | null, finish?: boolean) => void;
export function Staging({
  items,
  open,
  toggle,
  restore,
  remove,
  add,
  slide,
}: Tray & { slide: Slide }) {
  const origin = useRef<{ x: number; y: number; id: number } | null>(null);
  const moved = useRef(false);
  const [dragging, drag] = useState(false);
  useLayoutEffect(() => {
    if (!open) drag(false);
  }, [open]);
  const touch = window.matchMedia("(pointer: coarse)").matches;
  return (
    <section
      className="staging menu-root"
      data-dock=""
      data-dragging={dragging}
      aria-label="Proje çalışma alanı"
      onDragOver={(e) => {
        if (
          e.dataTransfer.types.includes(itemMime) &&
          !e.dataTransfer.types.includes(stagedMime)
        ) {
          e.preventDefault();
          e.currentTarget.dataset.over = "true";
        }
      }}
      onDragLeave={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null))
          delete e.currentTarget.dataset.over;
      }}
      onDrop={(e) => {
        e.preventDefault();
        delete e.currentTarget.dataset.over;
        const type = catalog.find(
          (p) => p.kind === e.dataTransfer.getData(itemMime),
        );
        if (type && !e.dataTransfer.types.includes(stagedMime)) add(type.kind);
      }}
    >
      <button
        className="dock-trigger"
        aria-expanded={open}
        aria-label="Çalışma alanı"
        title="Eşyaları daha sonra yerleştirmek için buraya sürükleyin"
        onClick={() => toggle(!open)}
      >
        <PackageOpen />
        <span>Çalışma alanı</span>
        {items.length > 0 && <b>{items.length}</b>}
      </button>
      {open && (
        <div className="dock-pop">
          <div className="row">
            <h3>Çalışma alanı</h3>
            <Icon
              label="Çalışma alanını kapat"
              icon={X}
              action={() => toggle(false)}
            />
          </div>
          <p>
            {touch
              ? items.length
                ? "Eşyaya dokunun veya görseli parmağınızla odaya sürükleyin."
                : "Eşya özelliklerinde “Çalışma alanına al” düğmesine dokunun. Eşyalar projeyle kaydedilir."
              : items.length
                ? "Yerleştirmek için bir eşya seçin veya odaya sürükleyin."
                : "Katalogdan veya odadan eşyaları buraya sürükleyin. Sakladığınız eşyalar projeyle kaydedilir."}
          </p>
          <div className="dock-list">
            {items.map((i, n) => (
              <div key={i.id} className="dock-row">
                <button
                  draggable
                  type="button"
                  className="dock-item"
                  aria-label={i.name + " yerleştir"}
                  onPointerDown={() => {
                    moved.current = false;
                  }}
                  onClick={(e) => {
                    if (!moved.current || e.detail === 0) restore(i);
                    moved.current = false;
                  }}
                  onDragEnd={() => drag(false)}
                  onDragStart={(e) => {
                    drag(true);
                    e.dataTransfer.setData(itemMime, i.kind);
                    e.dataTransfer.setData(stagedMime, i.id);
                    e.dataTransfer.setData(indexPrefix + n, i.id);
                    e.dataTransfer.effectAllowed = "move";
                  }}
                >
                  <span
                    className="dock-grab"
                    onPointerDown={(e) => {
                      if (e.pointerType === "mouse" || !e.isPrimary) return;
                      e.currentTarget.setPointerCapture(e.pointerId);
                      origin.current = {
                        x: e.clientX,
                        y: e.clientY,
                        id: e.pointerId,
                      };
                    }}
                    onPointerMove={(e) => {
                      const first = origin.current;
                      if (!first || first.id !== e.pointerId) return;
                      if (
                        !moved.current &&
                        Math.hypot(e.clientX - first.x, e.clientY - first.y) < 7
                      )
                        return;
                      moved.current = true;
                      drag(true);
                      slide(i, e);
                    }}
                    onPointerUp={(e) => {
                      if (origin.current?.id !== e.pointerId) return;
                      origin.current = null;
                      drag(false);
                      if (moved.current) {
                        e.preventDefault();
                        slide(i, e, true);
                      }
                    }}
                    onLostPointerCapture={(e) => {
                      if (origin.current?.id === e.pointerId) {
                        origin.current = null;
                        drag(false);
                        slide(i, null);
                      }
                    }}
                  >
                    <ItemPhoto item={i} />
                  </span>
                  <span>
                    <strong>{i.name}</strong>
                    <small>
                      <i style={{ backgroundColor: i.color }} />
                      {sizeLabel(i, true)}
                    </small>
                  </span>
                </button>
                <Icon
                  label={i.name + " çalışma alanından sil"}
                  icon={Trash2}
                  action={() => remove(i)}
                />
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  );
}
