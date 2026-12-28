import type { Item, Kind, Room, Project } from "./types";
export const uid = (): string =>
  crypto.randomUUID?.() ??
  Date.now().toString(36) + Math.random().toString(36).slice(2);
export const categories = [
  "Tümü",
  "Oturma",
  "Masalar",
  "Yatak",
  "Depolama",
  "Mutfak",
  "Dekor",
  "Yapı",
];
type Entry = [
  Kind,
  string,
  number,
  number,
  number,
  string,
  number,
  number?,
  number?,
];
const list: Entry[] = [
  ["sofa", "Üçlü kanepe", 230, 92, 85, "#d1bda5", 1],
  ["armchair", "Berjer", 85, 86, 85, "#859077", 1],
  ["sectional", "L koltuk", 285, 175, 84, "#ae9e8b", 1],
  ["coffee", "Orta sehpa", 115, 62, 39, "#ae7951", 2],
  ["bed", "Çift kişilik yatak", 165, 210, 108, "#c6b297", 3],
  ["wardrobe", "Gardırop", 180, 60, 220, "#ceb397", 4, 0, 4],
  ["tv", "TV ünitesi", 180, 43, 130, "#ac764e", 4],
  ["dining", "Yemek takımı", 220, 165, 90, "#c59969", 2],
  ["rug", "Halı", 300, 200, 1, "#cdb89e", 6],
  ["pouf", "Puf", 58, 58, 43, "#be744f", 1],
  ["loveseat", "İkili kanepe", 175, 87, 82, "#899889", 1],
  ["nightstand", "Komodin", 48, 42, 50, "#bd936c", 3],
  ["desk", "Çalışma masası", 125, 60, 76, "#bc8756", 2],
  ["chair", "Sandalye", 48, 52, 87, "#99694b", 1],
  ["side", "Yan sehpa", 48, 48, 53, "#8d5b3d", 2],
  ["roundTable", "Yuvarlak masa", 110, 110, 76, "#c8996a", 2],
  ["kitchen", "Mutfak dolabı", 240, 62, 90, "#819184", 5, 0, 4],
  ["ovalDining", "Oval yemek takımı", 245, 180, 90, "#b68459", 2],
  ["officeChair", "Çalışma koltuğu", 60, 60, 106, "#465550", 1],
  ["workstation", "Bilgisayarlı masa", 150, 70, 125, "#bc9166", 2],
  ["vanity", "Makyaj masası", 110, 46, 150, "#c69d76", 2],
  ["sinkUnit", "Evyeli tezgâh", 120, 62, 126, "#819184", 5, 0, 2],
  ["hobUnit", "Ocaklı tezgâh", 120, 62, 91.5, "#819184", 5, 0, 2],
  ["fridge", "Buzdolabı", 75, 70, 185, "#9b9f9f", 5],
  ["cabinet", "Dolap", 104, 44, 110, "#c69e73", 4, 0, 2],
  ["shelf", "Kitaplık", 100, 32, 190, "#ba8961", 4],
  ["plant", "Salon bitkisi", 60, 60, 155, "#547147", 6],
  ["lamp", "Lambader", 44, 44, 165, "#e2d3b7", 6],
  ["art", "Tablo", 140, 5, 85, "#bd6a47", 6, 124],
  ["curtain", "Perde", 200, 14, 240, "#e2d7c9", 6, 8],
  ["door", "Kapı", 90, 10, 210, "#ac7c52", 7],
  ["window", "Pencere", 210, 18, 184, "#eee3cf", 7, 55],
  ["beam", "Kiriş", 340, 28, 40, "#eeeae3", 7, 230],
  ["column", "Kolon", 36, 36, 270, "#eeeae3", 7],
];
export const catalog = list.map(
  ([kind, name, w, d, h, color, category, base = 0, doors = 0]) => ({
    kind,
    name,
    w,
    d,
    h,
    color,
    category,
    base,
    doors,
  }),
);
export const allowsBlindCorner = (kind: Kind) =>
  kind === "kitchen" || kind === "wardrobe";
export const hasCounter = (kind: Kind) =>
  kind === "kitchen" || kind === "sinkUnit" || kind === "hobUnit";
export function createItem(
  kind: Kind,
  x = 0,
  y = 0,
  opts: Partial<Item> = {},
): Item {
  const { category, ...v } = catalog.find((p) => p.kind === kind)!;
  return { ...v, id: uid(), x, y, angle: 0, counter: "#f4eee3", ...opts };
}
export const rect = (w: number, d: number) => [
  { x: 0, y: 0 },
  { x: w, y: 0 },
  { x: w, y: d },
  { x: 0, y: d },
];
export const blankRoom = (
  name = "Oda",
  w = 400,
  d = 350,
  x = 0,
  y = 0,
): Room => ({
  id: uid(),
  name,
  x,
  y,
  height: 270,
  points: rect(w, d),
  items: [],
  wall: "#f2ece1",
  floor: "#deb991",
});
export const sample = (): Project => {
  const salon = blankRoom("Salon", 540, 420);
  // Recessed sofa bay between two full-height wall projections.
  salon.points = [
    [0, 0],
    [70, 0],
    [70, 32],
    [104, 32],
    [104, -18],
    [383, -18],
    [383, 32],
    [417, 32],
    [417, 0],
    [540, 0],
    [540, 420],
    [0, 420],
  ].map(([x, y]) => ({ x, y }));
  salon.items = [
    createItem("beam", 243.5, 7, {
      w: 279,
      d: 50,
      h: 38,
      base: 232,
      color: "#ede3d3",
    }),
    createItem("rug", 249, 207, { w: 343, d: 241, color: "#dccdb7" }),
    createItem("sofa", 242, 66, { w: 248, d: 98, color: "#d7c6af" }),
    createItem("art", 243, -15.5, { w: 153, h: 89, base: 119 }),
    createItem("plant", 52, 74, { w: 70, d: 70, h: 182, color: "#d5c4ae" }),
    createItem("window", 9, 236, { w: 253, h: 215, base: 31, angle: 270 }),
    createItem("lamp", 404, 78, { w: 42, d: 42 }),
    createItem("door", 479, 5),
    createItem("door", 55, 415, { angle: 180, w: 86, name: "Mutfak kapısı" }),
    createItem("art", 537.5, 282, {
      w: 127,
      h: 86,
      base: 117,
      angle: 90,
      color: "#63785d",
    }),
    createItem("coffee", 252, 204, { w: 121, d: 66, decor: true }),
    createItem("armchair", 110, 247, {
      angle: 245,
      w: 91,
      d: 93,
      h: 88,
      color: "#858c6a",
    }),
    createItem("pouf", 387, 228, { w: 67, d: 67 }),
    createItem("side", 86, 151, { w: 42, d: 42 }),
  ];
  const bed = blankRoom("Yatak odası", 390, 420, 540);
  bed.items = [
    createItem("bed", 230, 116, { color: "#b2a38c" }),
    createItem("nightstand", 116, 36, { decor: true }),
    createItem("nightstand", 347, 36),
    createItem("wardrobe", 34, 277, { angle: 270 }),
    createItem("rug", 220, 235, { w: 260, d: 152, color: "#ddceb8" }),
    createItem("window", 381, 213, { w: 180, h: 208, angle: 90, base: 36 }),
    createItem("door", 5, 134, { w: 86, angle: 270 }),
    createItem("art", 230, 2.5, { w: 125, h: 73, base: 135, color: "#8c9a73" }),
    createItem("plant", 55, 47, { w: 67, d: 67, h: 153, color: "#d1b899" }),
  ];
  const kitchen = blankRoom("Mutfak", 365, 320, 0, 420);
  kitchen.items = [
    createItem("kitchen", 191, 32, { w: 164 }),
    createItem("fridge", 320, 38),
    createItem("dining", 184, 193, { w: 192, d: 140 }),
    createItem("window", 9, 172, { w: 164, h: 173, base: 67, angle: 270 }),
    createItem("art", 191, 2.5, { w: 113, h: 76, base: 136 }),
    createItem("plant", 58, 122, { w: 56, d: 56, h: 128, color: "#cda585" }),
  ];
  return { name: "Evim", rooms: [salon, bed, kitchen] };
};
export const fmt = (n: number, d = 2) =>
  n.toLocaleString("tr-TR", { maximumFractionDigits: d });
export const meters = (n: number) =>
  (n / 100).toLocaleString("tr-TR", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 3,
  }) + " m";
export const num = (n: number) => Math.round(n * 100) / 100;
