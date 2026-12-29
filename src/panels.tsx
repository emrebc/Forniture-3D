import { overallHeight } from "./decor";
import { ItemDimensions } from "./ItemDimensions";
import { sizeLabel } from "./measurements";
import { useState, useRef, useLayoutEffect } from "react";
import {
  ChevronRight,
  PackageOpen,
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
  MoveRight,
  MoveLeft,
} from "lucide-react";
import { allowsBlindCorner, fmt, meters } from "./catalog";
import { Icon, Field } from "./common";
import type { Kind, Item, Project, Room } from "./types";
import { area, bounds, isWall, doorWarning } from "./geometry";
import { world } from "./interior";
import { isOutside } from "./outside";
import type { Target } from "./Workspace";
export type Panel = "Odalar" | "Mobilya" | "Yapı" | "Eşya listesi" | "Yüzeyler";
export const titles = {
  Odalar: "Odalar",
  Mobilya: "Mobilyalar",
  Yapı: "Yapı elemanları",
  "Eşya listesi": "Eşya listesi",
  Yüzeyler: "Yüzeyler",
};
import { itemMime, kindPrefix } from "./Staging";
import { photo } from "./assets";
export { photo };
import { groups, productCount, structures, findProducts } from "./groups";
import { ItemPreview } from "./ItemPreview";
import { PartEditor } from "./PartEditor";

import { projectLimits } from "./validation";
import "./catalogPanel.css";

type RoomActions = {
  room: Room;
  edit: () => void;
  detail: () => void;
};

export function Catalog({
  build,
  start,
  selected,
  chooseRoom,
  close,
}: {
  build: boolean;
  start: (k: Kind) => void;
  selected?: RoomActions;
  chooseRoom: () => void;
  close: () => void;
}) {
  const [family, setFamily] = useState<(typeof groups)[number]>(),
    [search, query] = useState("");
  const scroll = useRef<HTMLDivElement>(null);
  const lastGroupTop = useRef(0);
  const returnFocus = useRef<number | undefined>(undefined);
  const searching = !!search.trim();
  const results = build
    ? structures
    : searching
      ? findProducts(search)
      : family?.products;
  const back = () => {
    if (family) returnFocus.current = groups.indexOf(family);
    setFamily(undefined);
    query("");
  };
  useLayoutEffect(() => {
    const list = scroll.current;
    if (!list) return;
    list.scrollTop = results ? 0 : lastGroupTop.current;
    if (!results && returnFocus.current !== undefined) {
      const previous = list.children[returnFocus.current] as
        HTMLButtonElement | undefined;
      previous?.focus({ preventScroll: true });
      returnFocus.current = undefined;
    }
  }, [family, search]);
  return (
    <>
      <div className="heading">
        {!build && (family || searching) && (
          <Icon icon={ArrowLeft} label="Tüm kategorilere dön" action={back} />
        )}
        <h2>
          {build
            ? "Yapı elemanları"
            : searching
              ? "Arama"
              : (family?.label ?? "Mobilyalar")}
        </h2>
        <Icon icon={PanelLeftClose} label="Paneli kapat" action={close} />
      </div>
      {build ? (
        <div className="structure-tools">
          {selected ? (
            <>
              <button className="primary" onClick={selected.detail}>
                <PanelsTopLeft /> Kiriş ve duvar detayı
              </button>
              <button className="outline" onClick={selected.edit}>
                <PencilRuler /> Odayı düzenle
              </button>
            </>
          ) : (
            <button className="outline" onClick={chooseRoom}>
              <LayoutGrid /> Duvar ve kiriş için oda seç
            </button>
          )}
        </div>
      ) : (
        <>
          <div className="search">
            <Search />
            <input
              placeholder="Tüm ürünlerde ara…"
              aria-label="Mobilya ara"
              value={search}
              onChange={(e) => query(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Escape" && search) {
                  e.stopPropagation();
                  query("");
                }
              }}
            />
            {search && (
              <Icon label="Aramayı temizle" action={() => query("")} icon={X} />
            )}
          </div>
          <div className="family-summary" aria-live="polite">
            <span>
              {searching
                ? results!.length + " sonuç"
                : family
                  ? family.products.length + " model"
                  : "Kategoriler"}
            </span>
            {family && !searching ? (
              <button className="link" onClick={back}>
                Tüm kategoriler
              </button>
            ) : (
              !searching && <small>{productCount} ürün</small>
            )}
          </div>
        </>
      )}
      <div
        className={"scroll products" + (results ? "" : " family-list")}
        ref={scroll}
        onScroll={(e) => {
          if (!results && e.currentTarget.clientHeight)
            lastGroupTop.current = e.currentTarget.scrollTop;
        }}
      >
        {!results &&
          groups.map((group) => (
            <button
              key={group.label}
              aria-label={group.label}
              className="family-tile"
              onClick={() => setFamily(group)}
            >
              <div className="thumb">
                <img
                  src={photo(group.products[0].kind)}
                  alt=""
                  draggable={false}
                />
              </div>
              <strong>{group.label}</strong>
              <small>
                {group.products.length} model <ChevronRight />
              </small>
            </button>
          ))}
        {results?.map((p) => (
          <button
            key={p.kind}
            className="product"
            title={p.name + " · Ölçü gir veya sürükle"}
            onClick={() => start(p.kind)}
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData(itemMime, p.kind);
              e.dataTransfer.setData(kindPrefix + p.kind, p.kind);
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
            <small>{sizeLabel(p)}</small>
          </button>
        ))}
        {results?.length === 0 && (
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
  radius: boolean;
  setRadius: (v: boolean) => void;
  target: Target;
  model: Item;
  destinations?: Room[];
  sideAction?: (destination?: Room) => void;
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
  park?: () => void;
};
export function Details({
  radius,
  setRadius,
  target: { i, r },
  model,
  destinations,
  sideAction,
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
  park,
}: DetailProps) {
  const [style, setStyle] = useState(false);
  const wall = isWall(i.kind),
    locked = !!i.locked,
    warning = !isOutside(r) && doorWarning(i, r);
  return (
    <>
      <div className="heading">
        <Icon icon={ArrowLeft} action={close} label="Geri" />
        <h2>{isNew ? "Eşya ekle" : "Özellikler"}</h2>
        {park && (
          <Icon
            label="Çalışma alanına taşı"
            icon={PackageOpen}
            disabled={error === "Ölçü alanlarını kontrol edin."}
            action={park}
          />
        )}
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
          {sideAction && isOutside(r) && destinations ? (
            <select
              aria-label="Odaya al"
              className="outline side-action"
              value=""
              disabled={error === "Ölçü alanlarını kontrol edin."}
              onChange={(e) =>
                sideAction(
                  destinations.find((room) => room.id === e.target.value),
                )
              }
            >
              <option value="" disabled>
                Odaya al
              </option>
              {destinations.map((room) => (
                <option key={room.id} value={room.id}>
                  {room.name}
                </option>
              ))}
            </select>
          ) : (
            sideAction && (
              <button
                type="button"
                className="outline side-action"
                onClick={() => sideAction()}
                disabled={error === "Ölçü alanlarını kontrol edin."}
                title={
                  isOutside(r)
                    ? "Odada uygun bir yer bul"
                    : "Planın yanında görünür şekilde beklet"
                }
              >
                {isOutside(r) ? (
                  <>
                    <MoveLeft />
                    Odaya al
                  </>
                ) : (
                  <>
                    Kenara al
                    <MoveRight />
                  </>
                )}
              </button>
            )
          )}
        </div>
        <ItemPreview item={model} />
        {locked ? (
          <p className="description">Değişiklik yapmak için kilidi açın.</p>
        ) : (
          <>
            <div className="detail-switch">
              <button aria-pressed={!style} onClick={() => setStyle(false)}>
                Ölçü ve konum
              </button>
              <button
                aria-pressed={style}
                disabled={error === "Ölçü alanlarını kontrol edin."}
                onClick={() => setStyle(true)}
              >
                Renk ve doku
              </button>
            </div>
            <div hidden={style} className="measurement-fields">
              <ItemDimensions
                radius={radius}
                setRadius={setRadius}
                item={i}
                change={change}
                invalid={error === "Ölçü alanlarını kontrol edin."}
              />
              {i.kind === "beam" && (
                <p className="description">
                  Kiriş altı net yükseklik {fmt(i.base)} cm.{" "}
                  {Math.abs(i.base + i.h - r.height) < 1e-6
                    ? "Tavandan " + fmt(i.h) + " cm sarkıyor."
                    : ""}
                </p>
              )}
              {(i.doors > 0 || allowsBlindCorner(i.kind)) && (
                <div className="fields">
                  <Field
                    label="Kapak sayısı"
                    unit="adet"
                    min={allowsBlindCorner(i.kind) ? 0 : 1}
                    step={1}
                    max={24}
                    value={i.doors}
                    onChange={(doors) => change({ doors })}
                  />
                </div>
              )}
              {allowsBlindCorner(i.kind) && (
                <p className="description">
                  {i.doors === 0
                    ? "Kör köşe modülü. Ön yüzü düz ve kulpsuz."
                    : "Kör köşe oluşturmak için kapak sayısını 0 yapın."}
                </p>
              )}
              {(i.kind === "sinkUnit" || i.kind === "hobUnit") && (
                <p className="description">
                  Yüksekliğe {i.kind === "sinkUnit" ? "musluk" : "ocak"}{" "}
                  dahildir. Tezgâh yüzeyi{" "}
                  {fmt((i.h * 90) / (i.kind === "sinkUnit" ? 126 : 91.5))} cm.
                </p>
              )}
              {i.kind === "balcony" && (
                <p className="description">
                  Sürgülü balkon kapısı dış duvara yerleşir. Yeni oda veya geçiş
                  oluşturmaz.
                </p>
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
                <p className="description">
                  En yakın duvara otomatik hizalanır.
                </p>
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
            </div>
            <div hidden={!style}>
              <PartEditor item={i} change={change} />
            </div>
            {park && (
              <button
                className="outline wide park-item"
                disabled={error === "Ölçü alanlarını kontrol edin."}
                onClick={park}
              >
                <PackageOpen />
                Çalışma alanına al
              </button>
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
  selected,
  pick,
  add,
  remove,
  update,
  layout,
}: {
  project: Project;
  selected?: RoomActions;
  pick: (r?: Room) => void;
  add: () => void;
  remove: () => void;
  update: (r: Room) => void;
  layout: () => void;
}) {
  const room = selected?.room;
  const list = useRef<HTMLDivElement>(null);
  useLayoutEffect(() => {
    const active = list.current?.querySelector(".current");
    if (active) active.scrollIntoView({ block: "nearest" });
    else if (list.current) list.current.scrollTop = 0;
  }, [room?.id]);
  const rooms = project.rooms,
    total = rooms.reduce((a, r) => a + area(r.points), 0) / 1e4,
    box = bounds(rooms.flatMap(world));
  return (
    <div className="scroll rooms-panel" data-overview={!room}>
      <button
        className={"room-row " + (!room ? "current" : "")}
        onClick={() => pick()}
      >
        <House />
        <div>
          <strong>Tüm ev</strong>
          <small>
            {rooms.length} bölüm · {fmt(total)} m²
          </small>
        </div>
        <ChevronRight />
      </button>
      <div className="room-list" ref={list}>
        {rooms.map((r) => (
          <button
            key={r.id}
            className={"room-row " + (room?.id === r.id ? "current" : "")}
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
        className={room ? "outline wide" : "primary wide"}
        disabled={rooms.length >= projectLimits.rooms}
        onClick={add}
      >
        <Plus />
        Oda ekle
      </button>
      {selected && room && (
        <>
          <div className="row subtitle">
            <h3>{room.name}</h3>
            <Icon
              icon={Trash2}
              label="Odayı sil"
              action={remove}
              disabled={rooms.length <= 1}
            />
          </div>
          <button className="primary wide" onClick={selected.edit}>
            <PencilRuler />
            Odayı düzenle
          </button>
          <button className="outline wide" onClick={selected.detail}>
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
        </>
      )}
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
