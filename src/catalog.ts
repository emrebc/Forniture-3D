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
  ["dining", "Dikdörtgen yemek takımı", 220, 165, 90, "#c59969", 2],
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
  ["squareDining", "Kare yemek takımı", 165, 165, 88, "#c79d68", 2],
  ["eggDining", "Yumurta yemek takımı", 215, 165, 88, "#b78759", 2],
  ["softDining", "Yuvarlatılmış yemek takımı", 230, 172, 88, "#cc9e66", 2],
  ["roundDining", "Yuvarlak yemek takımı", 166, 166, 88, "#be8a5c", 2],
  ["wingChair", "Kulaklı berjer", 86, 90, 106, "#b98258", 1],
  ["swivelChair", "Döner berjer", 84, 84, 79, "#aca28b", 1],
  ["barrelChair", "Yuvarlak berjer", 90, 84, 77, "#c49d89", 1],
  ["recliner", "Dinlenme koltuğu", 93, 155, 103, "#8b715e", 1],
  ["chester", "Chester kanepe", 235, 96, 83, "#a46d4c", 1],
  ["moduleSofa", "Modüler kanepe", 305, 102, 77, "#a7a690", 1],
  ["tuxSofa", "Düz kollu kanepe", 208, 91, 78, "#c5b6a6", 1],
  ["cornerRight", "Sağ L koltuk", 285, 175, 84, "#7b9288", 1],
  ["roundCoffee", "Yuvarlak orta sehpa", 91, 91, 38, "#a67a50", 2],
  ["nesting", "İkili zigon sehpa", 112, 63, 46, "#caa178", 2],
  ["console", "Konsol", 184, 43, 82, "#b1885d", 4, 0, 4],
  ["bench", "Döşemeli bank", 123, 45, 46, "#aba78a", 1],
  ["stoolBar", "Bar taburesi", 46, 48, 95, "#986b4c", 1],
  ["bunk", "Ranza", 103, 206, 177, "#c99f72", 3],
  ["singleBed", "Tek kişilik yatak", 105, 204, 88, "#8a9f97", 3],
  ["upholsteredBed", "Döşemeli yatak", 184, 218, 120, "#b8a693", 3],
  ["dresser", "Şifonyer", 112, 49, 97, "#b68760", 4],
  ["mediaWall", "Panelli TV ünitesi", 254, 43, 197, "#b99372", 4],
  ["island", "Mutfak adası", 180, 90, 92, "#788980", 5, 0, 4],
  ["shoe", "Ayakkabılık", 98, 31, 114, "#c4aa8e", 4],
  ["wallShelf", "Duvar rafı", 108, 26, 41, "#a37c52", 4, 130],
  ["floorMirror", "Boy aynası", 68, 12, 182, "#a57955", 6],
  ["roundRug", "Yuvarlak halı", 188, 188, 1, "#b4a385", 6],
  ["runner", "Yolluk", 80, 255, 1, "#b5886f", 6],
  ["ficus", "Kauçuk ağacı", 66, 64, 170, "#557253", 6],
  ["arcLamp", "Kavisli lambader", 98, 47, 180, "#a3875d", 6],
  ["balcony", "Balkon kapısı", 174, 14, 222, "#ebebe7", 7],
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
  kind === "kitchen" ||
  kind === "island" ||
  kind === "sinkUnit" ||
  kind === "hobUnit";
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
