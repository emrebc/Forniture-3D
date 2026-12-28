import { allowsBlindCorner, catalog, hasCounter } from "./catalog";
import { roomError } from "./geometry";
import type { Item, Point, Project, Room } from "./types";

export const projectLimits = {
  bytes: 5 * 1024 * 1024,
  rooms: 30,
  itemsPerRoom: 150,
  itemsTotal: 600,
  points: 100,
  doors: 24,
  dimension: 100_000,
  coordinate: 10_000_000,
} as const;

function record(value: unknown, label: string): Record<string, unknown> {
  if (!value || typeof value !== "object" || Array.isArray(value))
    throw new Error(`${label} bilgisi eksik veya hatalı.`);
  return value as Record<string, unknown>;
}

function list(
  value: unknown,
  label: string,
  min: number,
  max: number,
): unknown[] {
  if (!Array.isArray(value) || value.length < min || value.length > max)
    throw new Error(`${label} sayısı ${min} ile ${max} arasında olmalı.`);
  return value;
}

function numberIn(value: unknown, label: string, min: number, max: number) {
  if (
    typeof value !== "number" ||
    !Number.isFinite(value) ||
    value < min ||
    value > max
  )
    throw new Error(`${label} için ${min} ile ${max} arasında bir sayı girin.`);
  return value;
}

function dimension(value: unknown, label: string) {
  return numberIn(value, label, 0.1, projectLimits.dimension);
}

function point(obj: Record<string, unknown>): Point {
  const max = projectLimits.coordinate;
  return {
    x: numberIn(obj.x, "X konumu", -max, max),
    y: numberIn(obj.y, "Y konumu", -max, max),
  };
}

function title(value: unknown, label: string, max = 60) {
  if (
    typeof value !== "string" ||
    !value.trim() ||
    value.length > max ||
    /[\u0000-\u001F\u007F]/.test(value)
  )
    throw new Error(
      `${label} boş bırakılamaz ve en fazla ${max} karakter olabilir.`,
    );
  return value;
}

function color(value: unknown, label: string) {
  if (typeof value !== "string" || !/^#[a-fA-F0-9]{6}$/.test(value))
    throw new Error(`${label} için #RRGGBB biçiminde bir renk girin.`);
  return value;
}

function boolean(value: unknown, label: string) {
  if (typeof value !== "boolean")
    throw new Error(`${label} açık veya kapalı olmalı.`);
  return value;
}

// Build fresh objects from the permitted fields. Never spread unknown input
// into the scene, history or browser storage, even if the rest looks valid.
export function parseProject(raw: string): Project {
  const tooLarge = "Proje dosyası 5 MB sınırını aşıyor.";
  if (typeof raw !== "string")
    throw new Error("Proje dosyası metin biçiminde olmalı.");
  if (
    raw.length > projectLimits.bytes ||
    new TextEncoder().encode(raw).byteLength > projectLimits.bytes
  )
    throw new Error(tooLarge);
  let data: unknown;
  try {
    data = JSON.parse(raw.replace(/^\uFEFF/, ""));
  } catch {
    throw new Error(
      "JSON okunamadı. Forma’dan dışa aktardığınız proje dosyasını açın.",
    );
  }
  const project = record(data, "Proje");
  const name = title(project.name, "Proje adı", 80);
  const ids = new Set<string>();
  function id(value: unknown) {
    if (
      typeof value !== "string" ||
      !/^[a-zA-Z0-9][a-zA-Z0-9_-]{0,127}$/.test(value) ||
      value in Object.prototype
    )
      throw new Error("Oda veya eşya kimliği geçersiz.");
    if (ids.has(value))
      throw new Error(
        "Aynı oda veya eşya kimliği birden fazla kez kullanılmış.",
      );
    ids.add(value);
    return value;
  }

  function parseItem(value: unknown): Item {
    const o = record(value, "Eşya");
    const kind = catalog.find((entry) => entry.kind === o.kind)?.kind;
    if (!kind) throw new Error("Katalogda bulunmayan bir eşya türü var.");
    const minDoors =
      !allowsBlindCorner(kind) && (kind === "cabinet" || hasCounter(kind))
        ? 1
        : 0;
    const doors = numberIn(
      o.doors,
      "Kapak sayısı",
      minDoors,
      projectLimits.doors,
    );
    if (!Number.isInteger(doors))
      throw new Error("Kapak sayısı tam sayı olmalı.");
    return {
      id: id(o.id),
      kind,
      name: title(o.name, "Eşya adı"),
      ...point(o),
      w: dimension(o.w, "Genişlik"),
      d: dimension(o.d, "Derinlik"),
      h: dimension(o.h, "Yükseklik"),
      base: numberIn(o.base, "Zeminden yükseklik", 0, projectLimits.dimension),
      angle: numberIn(o.angle, "Açı", -1e7, 1e7),
      color: color(o.color, "Eşya rengi"),
      counter: color(o.counter, "Tezgâh rengi"),
      doors,
      ...(o.locked === undefined ? {} : { locked: boolean(o.locked, "Kilit") }),
      ...(o.decor === undefined ? {} : { decor: boolean(o.decor, "Dekor") }),
    };
  }

  let total = 0;
  const rooms: Room[] = list(project.rooms, "Oda", 1, projectLimits.rooms).map(
    (row, index) => {
      try {
        const r = record(row, "Oda");
        const items = list(
          r.items,
          "Odadaki eşya",
          0,
          projectLimits.itemsPerRoom,
        );
        total += items.length;
        if (total > projectLimits.itemsTotal)
          throw new Error("Projenin tamamında en fazla 600 eşya olabilir.");
        return {
          id: id(r.id),
          name: title(r.name, "Oda adı"),
          ...point(r),
          height: dimension(r.height, "Tavan yüksekliği"),
          floor: color(r.floor, "Zemin"),
          ...(r.finish === "tile" ? { finish: "tile" as const } : {}),
          wall: color(r.wall, "Duvar"),
          points: list(r.points, "Köşe", 3, projectLimits.points).map((p) =>
            point(record(p, "Köşe")),
          ),
          items: items.map(parseItem),
        };
      } catch (error) {
        if (error instanceof Error)
          throw new Error(`${index + 1}. oda — ${error.message}`);
        throw error;
      }
    },
  );
  for (let k = 0; k < rooms.length; k++) {
    const error = roomError(rooms[k], rooms.slice(0, k), {
      checkConnections: false,
    });
    if (error) throw new Error(`${rooms[k].name} — ${error}`);
  }
  return { name, rooms };
}
