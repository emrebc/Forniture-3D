import { overallHeight } from "./decor";
import { useState, useRef } from "react";
import {
  ChevronRight,
  ChevronLeft,
  Plus,
  Search,
  ArrowLeft,
  Trash2,
  Copy,
  Lock,
  LockOpen,
  X,
  RotateCw,
  RotateCcw,
  Check,
  CircleAlert,
  Move,
  House,
  PencilRuler,
  PanelsTopLeft,
  LayoutGrid,
  ScanSearch,
  PanelLeftClose,
} from "lucide-react";
import { catalog, categories, fmt, meters, blankRoom } from "./catalog";
import { Dialog, Icon, Colors, Field, Validation } from "./common";
import type { Kind, Item, Project, Room } from "./types";
import { area, bounds, isWall, doorWarning } from "./geometry";
import { world } from "./interior";
import type { Target } from "./Workspace";
export type Panel = "Odalar" | "Mobilya" | "Yapı" | "Yüzeyler" | "Eşyalar";
export const titles = {
  Odalar: "Odalar",
  Mobilya: "Mobilyalar",
  Yapı: "Yapı elemanları",
  Yüzeyler: "Yüzeyler",
  Eşyalar: "Eşya listesi",
};
import { photo } from "./assets";
export { photo };
const clean = (s: string) =>
  s
    .toLocaleLowerCase("tr")
    .replaceAll("ı", "i")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");
export function Catalog({
  build,
  start,
  editor,
  detail,
  close,
}: {
  build: boolean;
  start: (k: Kind) => void;
  editor: () => void;
  detail: () => void;
  close: () => void;
}) {
  const [cat, setCat] = useState(0),
    [search, query] = useState(""),
    [scrolled, scroll] = useState(0);
  const ref = useRef<HTMLDivElement>(null);
  const results = catalog.filter(
    (e) =>
      (build
        ? e.category === 7 || e.kind === "curtain"
        : search
          ? true
          : cat
            ? e.category === cat
            : e.category !== 7) &&
      clean(
        e.name +
          " " +
          ((
            {
              sofa: "koltuk kanepe üçlü",
              sectional: "köşe kanepe koltuk",
              armchair: "tekli koltuk",
              wardrobe: "yatak odası dolabı",
              kitchen: "tezgah dolap",
              dining: "yemek masası sandalye",
              nightstand: "komidin",
              loveseat: "koltuk",
            } as Partial<Record<Kind, string>>
          )[e.kind] || ""),
      ).includes(clean(search.trim())),
  );
  return (
    <>
      <div className="heading">
        <h2>{build ? "Yapı elemanları" : "Mobilyalar"}</h2>
        <Icon icon={PanelLeftClose} label="Paneli kapat" action={close} />
      </div>
      {build ? (
        <div className="structure-tools">
          <button className="primary" onClick={detail}>
            <PanelsTopLeft /> Kiriş ve duvar detayı
          </button>
          <button className="outline" onClick={editor}>
            <PencilRuler /> Duvarları çiz ve düzenle
          </button>
        </div>
      ) : (
        <label className="search">
          <Search />
          <input
            placeholder="Mobilya ara…"
            aria-label="Mobilya ara"
            value={search}
            onChange={(e) => query(e.target.value)}
          />
          {search && (
            <Icon label="Aramayı temizle" action={() => query("")} icon={X} />
          )}
        </label>
      )}
      {!build && !search && (
        <div className="tabwrap">
          {scrolled > 4 && (
            <button
              className="backchips"
              aria-label="Önceki kategoriler"
              onClick={() =>
                ref.current!.scrollBy({ left: -155, behavior: "smooth" })
              }
            >
              <ChevronLeft />
            </button>
          )}
          <div
            className="chips"
            ref={ref}
            onScroll={(e) => scroll(e.currentTarget.scrollLeft)}
          >
            {categories.map((name, n) => (
              <button
                key={n}
                aria-pressed={cat === n}
                onClick={(e) => {
                  setCat(n);
                  e.currentTarget.scrollIntoView({
                    block: "nearest",
                    inline: "center",
                    behavior: "smooth",
                  });
                }}
              >
                {name}
              </button>
            ))}
          </div>
          {(!ref.current ||
            scrolled <
              ref.current.scrollWidth - ref.current.clientWidth - 3) && (
            <button
              className="nextchips"
              aria-label="Sonraki kategoriler"
              onClick={() =>
                ref.current!.scrollBy({ left: 165, behavior: "smooth" })
              }
            >
              <ChevronRight />
            </button>
          )}
        </div>
      )}
      {!!search && <p className="description">{results.length} sonuç</p>}
      <div className="scroll products">
        {results.map((p) => (
          <button
            key={p.kind}
            className="product"
            title={p.name + " · Ölçü gir veya sürükle"}
            onClick={() => start(p.kind)}
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData("application/forma", p.kind);
              e.dataTransfer.setData("application/forma-" + p.kind, p.kind);
              e.dataTransfer.effectAllowed = "copy";
            }}
          >
            <div className="thumb">
              <img src={photo(p.kind)} alt="" draggable={false} />
              <span>
                <Plus />
              </span>
            </div>
            <strong>{p.kind === "beam" ? "Serbest kiriş" : p.name}</strong>
            <small>
              {p.w} × {p.d} cm
            </small>
          </button>
        ))}
        {!results.length && (
          <div className="empty">
            <ScanSearch />
            <strong>Sonuç bulunamadı</strong>
            <button className="outline" onClick={() => query("")}>
              Aramayı temizle
            </button>
          </div>
        )}
      </div>
    </>
  );
}
type DetailProps = {
  target: Target;
  draft: boolean;
  isNew: boolean;
  change: (p: Partial<Item>) => void;
  close: () => void;
  apply: () => void;
  remove: () => void;
  duplicate: () => void;
  error?: string | null;
  spot: () => void;
  mobile: () => void;
};
export function Details({
  target: { i, r },
  draft,
  isNew,
  change,
  close,
  apply,
  remove,
  duplicate,
  error,
  spot,
  mobile,
}: DetailProps) {
  const wall = isWall(i.kind),
    locked = !!i.locked,
    warning = doorWarning(i, r);
  return (
    <>
      <div className="heading">
        <Icon icon={ArrowLeft} action={close} label="Geri" />
        <h2>{isNew ? "Eşya ekle" : "Özellikler"}</h2>
        {!isNew && !draft && (
          <Icon
            label="Sil"
            extra="danger"
            disabled={locked}
            icon={Trash2}
            action={remove}
          />
        )}
        {!isNew && (
          <Icon
            label={locked ? "Kilidi aç" : "Kilitle"}
            icon={locked ? Lock : LockOpen}
            action={() => change({ locked: !locked })}
          />
        )}
      </div>
      <div className="scroll details">
        <div className="chosen-item">
          <img src={photo(i.kind)} alt="" />
          <div>
            <input
              aria-label="Eşya adı"
              defaultValue={i.name}
              key={i.id + i.name}
              maxLength={60}
              disabled={locked}
              onBlur={(e) => {
                let name = e.target.value.trim() || i.name;
                e.target.value = name;
                if (name !== i.name) change({ name });
              }}
              onKeyDown={(e) => {
                if (e.key === "Enter") e.currentTarget.blur();
              }}
            />
            <p>{r.name}</p>
          </div>
        </div>
        {locked ? (
          <p className="description">Değişiklik yapmak için kilidi açın.</p>
        ) : (
          <>
            <div className="row subtitle">
              <h3>Ölçüler</h3>
              <span>cm</span>
            </div>
            <div className="fields three">
              {(["w", "d", "h"] as const).map((key, j) => (
                <Field
                  key={key}
                  label={
                    (i.kind === "beam"
                      ? ["Uzunluk", "Derinlik", "Yükseklik"]
                      : ["Genişlik", "Derinlik", "Yükseklik"])[j]
                  }
                  value={i[key]}
                  unit=""
                  onChange={(n) => change({ [key]: n })}
                />
              ))}
            </div>
            {i.kind === "beam" && (
              <p className="description">
                Kiriş altı net yükseklik {fmt(i.base)} cm.{" "}
                {Math.abs(i.base + i.h - r.height) < 1e-6
                  ? "Tavandan " + fmt(i.h) + " cm sarkıyor."
                  : ""}
              </p>
            )}
            {i.doors > 0 && (
              <div className="fields">
                <Field
                  label="Kapak sayısı"
                  unit="adet"
                  min={1}
                  step={1}
                  max={24}
                  value={i.doors}
                  onChange={(doors) => change({ doors })}
                />
              </div>
            )}
            {i.kind === "kitchen" && (
              <Colors
                label="Tezgâh"
                value={i.counter}
                change={(counter) => change({ counter })}
                colors={[
                  "#f4eee3",
                  "#dad9d7",
                  "#c4b49f",
                  "#ab896d",
                  "#7a8281",
                  "#3f3e3d",
                ]}
              />
            )}
            <div className="row subtitle">
              <h3>Konum</h3>
              <button className="link" onClick={spot}>
                Boş yer bul
              </button>
            </div>
            <div className="fields">
              <Field
                label="Merkez X"
                value={i.x}
                min={-1e7}
                max={1e7}
                onChange={(x) => change({ x })}
              />
              <Field
                label="Merkez Y"
                value={i.y}
                min={-1e7}
                max={1e7}
                onChange={(y) => change({ y })}
              />
            </div>
            <div className="fields">
              <Field
                label="Zeminden"
                value={i.base}
                min={0}
                onChange={(base) => change({ base })}
              />
              <Field
                label="Dönüş"
                value={i.angle}
                min={-360}
                max={360}
                unit="°"
                disabled={wall}
                onChange={(angle) => change({ angle })}
              />
            </div>
            {wall ? (
              <p className="description">En yakın duvara otomatik hizalanır.</p>
            ) : (
              <div className="fields">
                <button
                  className="outline"
                  onClick={() => change({ angle: i.angle - 45 })}
                >
                  <RotateCcw /> −45°
                </button>
                <button
                  className="outline"
                  onClick={() => change({ angle: i.angle + 45 })}
                >
                  <RotateCw /> +45°
                </button>
              </div>
            )}
            <Colors
              label="Renk"
              value={i.color}
              change={(color) => change({ color })}
            />
            {["coffee", "side", "nightstand"].includes(i.kind) && (
              <label className="switch">
                <input
                  type="checkbox"
                  checked={!!i.decor}
                  onChange={() => change({ decor: !i.decor })}
                />
                Masa üstü dekoru
                {i.decor ? " · " + fmt(overallHeight(i)) + " cm toplam" : ""}
              </label>
            )}
          </>
        )}
      </div>
      <div className="foot">
        {!error && warning && (
          <p className="error caution">
            <CircleAlert />
            {warning}
          </p>
        )}
        {error && (
          <p className="error">
            <CircleAlert />
            {error}
          </p>
        )}
        {draft ? (
          <div key="draft" className="fields">
            <button className="outline" onClick={close}>
              Vazgeç
            </button>
            <button className="primary" disabled={!!error} onClick={apply}>
              <Check />
              {isNew ? "Yerleştir" : "Uygula"}
            </button>
          </div>
        ) : (
          <div key="actions" className="fields">
            <button className="outline" disabled={!!error} onClick={duplicate}>
              <Copy /> Kopyala
            </button>
            <button className="primary" disabled={!!error} onClick={close}>
              <Check /> Tamam
            </button>
          </div>
        )}
        <button
          className="outline wide mobileonly"
          disabled={error === "Ölçü alanlarını kontrol edin."}
          onClick={mobile}
        >
          <Move /> Planda taşı
        </button>
      </div>
    </>
  );
}
export function Rooms({
  project,
  room,
  all,
  pick,
  edit,
  detail,
  add,
  remove,
  update,
  layout,
}: {
  project: Project;
  room: Room;
  all: boolean;
  pick: (r?: Room) => void;
  edit: (r: Room) => void;
  detail: () => void;
  add: () => void;
  remove: () => void;
  update: (r: Room) => void;
  layout: () => void;
}) {
  const rooms = project.rooms,
    total = rooms.reduce((a, r) => a + area(r.points), 0) / 1e4,
    box = bounds(rooms.flatMap(world));
  return (
    <div className="scroll rooms-panel">
      <button
        className={"room-row " + (all ? "current" : "")}
        onClick={() => pick()}
      >
        <House />
        <div>
          <strong>Tüm ev</strong>
          <small>
            {rooms.length} oda · {fmt(total)} m²
          </small>
        </div>
        <ChevronRight />
      </button>
      <div className="room-list">
        {rooms.map((r) => (
          <button
            key={r.id}
            className={
              "room-row " + (!all && room.id === r.id ? "current" : "")
            }
            onClick={() => pick(r)}
          >
            <LayoutGrid />
            <div>
              <strong>{r.name}</strong>
              <small>
                {fmt(area(r.points) / 1e4)} m² · {r.items.length} eşya
              </small>
            </div>
            <ChevronRight />
          </button>
        ))}
      </div>
      <button
        className="outline wide"
        disabled={rooms.length >= 30}
        onClick={add}
      >
        <Plus />
        Oda ekle
      </button>
      <div className="row subtitle">
        <h3>{room.name}</h3>
        <Icon
          icon={Trash2}
          label="Odayı sil"
          action={remove}
          disabled={rooms.length <= 1}
        />
      </div>
      <button className="primary wide" onClick={() => edit(room)}>
        <PencilRuler />
        Odayı çiz ve düzenle
      </button>
      <button className="outline wide" onClick={detail}>
        <PanelsTopLeft /> Kiriş ve duvar detayı
      </button>
      <div className="row subtitle">
        <h3>Evdeki konumu</h3>
      </div>
      <div className="fields">
        <Field
          label="X"
          value={room.x}
          min={-1e7}
          max={1e7}
          onChange={(x) => update({ ...room, x })}
        />
        <Field
          label="Y"
          value={room.y}
          min={-1e7}
          max={1e7}
          onChange={(y) => update({ ...room, y })}
        />
      </div>
      <button className="outline wide" onClick={layout}>
        <Move />
        Odaları planda taşı
      </button>
      <p className="description">
        Ev ölçüsü {meters(box.w)} × {meters(box.d)}
      </p>
    </div>
  );
}
export function NewProject({
  initialName = "",
  firstName = "Salon",
  close,
  create,
}: {
  close: () => void;
  initialName?: string;
  firstName?: string;
  create: (p: Project) => void;
}) {
  const [invalid, report] = useState<string[]>([]);
  const [n, count] = useState(1),
    [name, setName] = useState(initialName || "Yeni evim");
  const [rows, setRows] = useState(() =>
    Array.from({ length: 30 }, (_, j) => ({
      name:
        [firstName, "Yatak odası", "Mutfak", "Banyo"][j] || "Oda " + (j + 1),
      w: j === 0 ? 500 : 400,
      d: 400,
    })),
  );
  const patch = (j: number, p: Partial<(typeof rows)[0]>) =>
    setRows(rows.map((r, k) => (k === j ? { ...r, ...p } : r)));
  function submit() {
    let x = 0,
      y = 0,
      row = 0;
    const cols = Math.ceil(Math.sqrt(n));
    const rooms = rows.slice(0, n).map(({ name, w, d }, j) => {
      if (j && j % cols === 0) {
        x = 0;
        y += row;
        row = 0;
      }
      const r = blankRoom(name.trim() || "Oda " + (j + 1), w, d, x, y);
      x += w;
      row = Math.max(row, d);
      return r;
    });
    create({ name: name.trim() || "Yeni evim", rooms });
  }
  return (
    <Dialog close={close} title="Oda sayısı ve ölçüler">
      <p className="description">
        Odaları santimetreyle tanımlayın. Girinti ve çıkıntıları “Odayı çiz ve
        düzenle” ile ekleyebilirsiniz.
      </p>
      <div className="fields newtitle">
        <label className="field">
          Proje adı
          <input
            className="plain"
            value={name}
            maxLength={80}
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label className="field">
          Oda sayısı
          <select
            aria-label="Oda sayısı"
            className="plain"
            value={n}
            onChange={(e) => count(+e.target.value)}
          >
            {rows.map((_, j) => (
              <option key={j}>{j + 1}</option>
            ))}
          </select>
        </label>
      </div>
      {n > 3 && (
        <span className="muted">
          Tüm odaları düzenlemek için listeyi kaydırın · {n} oda
        </span>
      )}
      <Validation.Provider value={report}>
        <div className="new-rooms">
          {rows.slice(0, n).map((r, j) => (
            <div key={j} className="fields newrow">
              <label className="field">
                Oda {j + 1}
                <input
                  className="plain"
                  value={r.name}
                  maxLength={60}
                  onChange={(e) => patch(j, { name: e.target.value })}
                />
              </label>
              <Field
                label="Genişlik"
                value={r.w}
                min={1}
                onChange={(w) => patch(j, { w })}
              />
              <Field
                label="Derinlik"
                value={r.d}
                min={1}
                onChange={(d) => patch(j, { d })}
              />
            </div>
          ))}
        </div>
      </Validation.Provider>
      <p className="description">
        Odalar boş oluşturulur. Varsa kaydedilmemiş ilk oda çiziminin yerine bu
        ölçüler kullanılır.
      </p>
      <div className="row dialog-actions">
        <button className="outline" onClick={close}>
          Vazgeç
        </button>
        <button
          className="primary"
          disabled={!!invalid.length}
          onClick={submit}
        >
          <Plus /> Projeyi oluştur
        </button>
      </div>
    </Dialog>
  );
}
