import { blankRoom, createItem as item } from "./catalog";
import type { Room, Project } from "./types";

// Drawing coordinates are centimetres, measured from the north-west corner.
// The room polygons partition the full 11 × 10 m internal footprint.
export function daire(): Project {
  const room = (
    name: string,
    x: number,
    y: number,
    w: number,
    d: number,
    wall: string,
    floor: string,
    tile = false,
  ): Room => ({
    ...blankRoom(name, w, d, x, y),
    wall,
    floor,
    ...(tile ? { finish: "tile" as const } : {}),
  });
  const door = (name: string, x: number, y: number, angle: number, w = 90) =>
    item("door", x, y, { name, angle, w, color: "#b38b66" });
  const windowAt = (
    x: number,
    y: number,
    w: number,
    angle = 0,
    base = 55,
    h = 184,
  ) => item("window", x, y, { w, angle, base, h, color: "#eee7d8" });
  const oak = "#dabc98",
    ivory = "#f0ece2",
    walnut = "#a06d49";
  const living = room("Salon", 0, 0, 585, 440, ivory, oak);
  living.items = [
    door("Salon kapısı", 487, 435, 180, 94),
    windowAt(166, 9, 248, 0, 38, 203),
    windowAt(450, 9, 188, 0, 38, 203),
    item("rug", 172, 206, { w: 245, d: 305, color: "#d3bfa1" }),
    item("sectional", 216, 173, {
      angle: 90,
      w: 284,
      d: 166,
      color: "#d4c5af",
    }),
    item("tv", 24, 208, { angle: 270, w: 202, d: 41, h: 139, color: walnut }),
    item("coffee", 127.5, 220, {
      angle: 90,
      w: 94,
      d: 45,
      decor: true,
      color: "#ae7752",
    }),
    item("armchair", 94, 370, { angle: 214, w: 82, d: 86, color: "#8c9a7e" }),
    item("lamp", 278, 353, { w: 40, d: 40, color: "#e5cfaa" }),
    item("plant", 48, 56, { w: 64, d: 64, h: 167, color: "#b77b5b" }),
    item("ovalDining", 442, 195, {
      angle: 90,
      w: 224,
      d: 154,
      color: "#b88355",
    }),
    item("art", 582.5, 172, {
      w: 154,
      h: 92,
      base: 114,
      angle: 90,
      color: "#a16447",
    }),
  ];
  const bath = room("Banyo + WC", 585, 0, 175, 440, "#dce1dd", "#c3c9c5", true);
  bath.items = [
    door("Banyo kapısı", 82, 435, 180, 84),
    windowAt(87, 9, 89, 0, 156, 77),
  ];
  const hobby = room("Hobi odası", 760, 0, 340, 440, "#dde2d5", "#dab894");
  hobby.items = [
    door("Hobi odası kapısı", 78, 435, 180),
    windowAt(176, 9, 211),
    item("workstation", 40, 157, {
      angle: 270,
      w: 153,
      d: 70,
      color: "#bd9065",
    }),
    item("officeChair", 111, 157, {
      angle: 90,
      w: 61,
      d: 61,
      color: "#424a47",
    }),
    item("rug", 192, 202, { w: 195, d: 223, color: "#c1b69c" }),
    item("loveseat", 291, 197, { angle: 90, w: 174, d: 87, color: "#7e9288" }),
    item("art", 337.5, 194, {
      angle: 90,
      w: 114,
      h: 75,
      base: 116,
      color: "#bd713e",
    }),
    item("side", 284, 321, { w: 45, d: 45, decor: true }),
    item("plant", 287, 62, { w: 59, d: 59, h: 155, color: "#c08a68" }),
    item("shelf", 229, 419, {
      w: 129,
      d: 33,
      angle: 180,
      h: 188,
      color: "#bc9269",
    }),
  ];
  const kitchen = room("Mutfak", 0, 440, 420, 335, "#f4f0e8", "#d5cec0", true);
  const units = { color: "#7d9183", counter: "#f7f2e8", d: 62 };
  kitchen.items = [
    door("Mutfak kapısı", 415, 88, 90, 90),
    windowAt(9, 125, 181, 270, 84, 151),
    item("fridge", 44, 296, {
      angle: 180,
      w: 72,
      d: 70,
      h: 192,
      color: "#a7aaa5",
    }),
    item("kitchen", 113, 302, {
      ...units,
      w: 60,
      doors: 1,
      angle: 180,
      name: "Hazırlık tezgâhı",
    }),
    item("sinkUnit", 202, 302, { ...units, w: 117, angle: 180 }),
    item("kitchen", 308, 302, {
      ...units,
      w: 94,
      doors: 2,
      angle: 180,
      name: "Çekmeceli tezgâh",
    }),
    item("kitchen", 386.5, 302, {
      ...units,
      angle: 180,
      w: 62,
      doors: 0,
      name: "Tezgâh köşesi",
    }),
    item("cabinet", 219, 318, {
      angle: 180,
      w: 272,
      d: 34,
      h: 76,
      base: 148,
      doors: 6,
      name: "Üst mutfak dolabı",
      color: "#d5be9c",
    }),
    item("hobUnit", 386.5, 210, { ...units, w: 121, angle: 90 }),
    item("roundTable", 176, 117, {
      w: 105,
      d: 105,
      color: "#be8a5c",
      name: "Yuvarlak yemek masası",
    }),
    ...[45, 135, 225, 315].map((angle) => {
      const rad = (angle * Math.PI) / 180;
      return item("chair", 176 + Math.sin(rad) * 79, 117 - Math.cos(rad) * 79, {
        w: 43,
        d: 46,
        angle,
        color: "#a67651",
      });
    }),
    item("art", 176, 2.5, { w: 92, h: 67, base: 127, color: "#73836b" }),
  ];
  const hall = room("Hol", 420, 440, 680, 560, "#f2ede3", "#d9c5aa");
  hall.points = [
    { x: 0, y: 0 },
    { x: 680, y: 0 },
    { x: 680, y: 140 },
    { x: 140, y: 140 },
    { x: 140, y: 560 },
    { x: 0, y: 560 },
  ];
  hall.items = [
    door("Daire girişi", 675, 70, 90, 100),
    item("rug", 281, 61, {
      w: 360,
      d: 80,
      color: "#c38f70",
      name: "Antre yolluğu",
    }),
    item("rug", 70, 338, {
      w: 79,
      d: 330,
      color: "#c7a387",
      name: "Koridor yolluğu",
    }),
    item("cabinet", 463, 120, {
      angle: 180,
      w: 146,
      d: 34,
      h: 94,
      doors: 3,
      color: "#b58c65",
      name: "Ayakkabılık",
    }),
    item("art", 463, 137.5, {
      angle: 180,
      w: 95,
      h: 75,
      base: 121,
      color: "#637566",
    }),
    windowAt(70, 551, 96, 180, 102, 132),
  ];
  const wc = room("Küçük WC", 560, 580, 150, 180, "#e2ded5", "#c9c7bd", true);
  wc.items = [door("WC kapısı", 5, 94, 270, 80)];
  const dressing = room("Giyinme odası", 0, 775, 420, 225, "#f0e6db", oak);
  const wardrobe = { color: "#cbb69c", h: 235, d: 60 };
  dressing.items = [
    door("Giyinme odası kapısı", 415, 110, 90, 86),
    item("wardrobe", 32, 32, {
      ...wardrobe,
      w: 60,
      doors: 0,
      name: "Kör köşe",
    }),
    item("wardrobe", 176, 32, {
      ...wardrobe,
      w: 225,
      doors: 5,
      name: "Beş kapaklı dolap",
    }),
    item("wardrobe", 32, 142, {
      ...wardrobe,
      w: 157,
      angle: 270,
      doors: 4,
      name: "Dört kapaklı dolap",
    }),
    item("vanity", 219, 199, { angle: 180, w: 116, d: 46, color: "#c69977" }),
    item("pouf", 219, 150, { w: 41, d: 41, h: 43, color: "#ad7259" }),
    item("rug", 182, 130, { w: 200, d: 113, color: "#d2c6b5" }),
    windowAt(350, 216, 109, 180, 96, 138),
  ];
  const bed = room("Yatak odası", 560, 580, 540, 420, "#e4e4d8", oak);
  bed.points = [
    { x: 150, y: 0 },
    { x: 540, y: 0 },
    { x: 540, y: 420 },
    { x: 0, y: 420 },
    { x: 0, y: 180 },
    { x: 150, y: 180 },
  ];
  bed.items = [
    door("Yatak odası kapısı", 5, 238, 270, 90),
    item("rug", 359, 213, { w: 262, d: 310, color: "#d3c4a9" }),
    item("bed", 425, 213, {
      angle: 90,
      w: 184,
      d: 218,
      h: 116,
      color: "#95a395",
    }),
    ...[89, 337].map((y) =>
      item("nightstand", 509, y, {
        angle: 90,
        w: 51,
        d: 45,
        color: "#ab7f56",
        decor: y === 89,
      }),
    ),
    item("art", 537.5, 213, {
      angle: 90,
      w: 132,
      h: 74,
      base: 136,
      color: "#768e78",
    }),
    item("cabinet", 176, 85, {
      w: 138,
      d: 44,
      angle: 270,
      doors: 3,
      h: 92,
      color: "#b6865b",
      name: "Şifonyer",
    }),
    item("armchair", 89, 358, { angle: 215, w: 80, d: 81, color: "#bb8864" }),
    item("lamp", 27, 390, { w: 32, d: 32 }),
    item("plant", 227, 364, { w: 55, d: 55, h: 145, color: "#d8bd93" }),
    windowAt(351, 411, 224, 180, 45, 190),
  ];
  return {
    name: "3+1 Daire · 110 m²",
    rooms: [living, bath, hobby, kitchen, hall, wc, dressing, bed],
  };
}
