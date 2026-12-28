import type { Item, Kind, Part } from "./types";

export const walnut = "#946442",
  oak = "#c3986a",
  ink = "#302c28",
  brass = "#b5905a",
  linen = "#f3eada";
const steel = "#414241",
  graphite = "#282b2c",
  stone = "#e5d9c7";

export const hasPairedPillows = (kind: Kind) =>
  kind === "sofa" || kind === "sectional" || kind === "cornerRight";

// Parts inheriting the main finish track it until the first explicit edit.
// Keep the descriptors and the colors used in both renderers in one place.
export function modelParts(i: Item): Part[] {
  const parts: Part[] = [];
  const add = (key: string, label: string, color = i.color) => {
    parts.push({ key, label, color: i.parts?.[key] ?? color });
  };
  const legs = (color = walnut) => add("legs", "Ayaklar", color);
  const fabric = () => {
    add("seat", "Oturma minderi");
    add("back", "Sırt minderi");
    add("arms", "Kolçaklar");
  };
  const sidePillows = (left: string, right: string) => {
    add("pillow1", "Sol yastık", left);
    add("pillow2", "Sağ yastık", right);
  };
  const handles = (color = brass) => add("handles", "Kulplar", color);
  const books = () => {
    add("books", "Kitap kapakları", "#586653");
    add("bookAccent", "Üst kitap", linen);
    add("pages", "Kitap sayfaları", "#d5c7ad");
  };
  const flowers = () => {
    add("vase", "Vazo", "#e7decd");
    add("branches", "Dallar", "#5c6a40");
    add("leaves", "Yapraklar", "#879264");
  };
  switch (i.kind) {
    case "sofa":
    case "sectional":
    case "cornerRight":
    case "loveseat":
      fabric();
      if (i.kind === "loveseat") sidePillows("#acae8a", "#b37854");
      else {
        add("pillow1", "Kare yastıklar", "#acae8a");
        add("pillow2", "Dikdörtgen yastık", "#b37854");
        add("throw", "Koltuk şalı", i.kind === "sofa" ? "#c3a489" : "#d7b999");
        add("trim", "Şal şeritleri", linen);
      }
      legs();
      break;
    case "chester":
    case "tuxSofa":
    case "moduleSofa":
      fabric();
      sidePillows("#c78d66", linen);
      if (i.kind === "chester") {
        add("buttons", "Kapitoneler");
        add("studs", "Kabartma çiviler", brass);
      }
      legs(i.kind === "tuxSofa" ? ink : walnut);
      break;
    case "armchair":
      add("back", "Sırt minderi");
      add("arms", "Kolçaklar", oak);
      add("pillow1", "Yastık", "#ead9bd");
      add("frame", "Ahşap iskelet", walnut);
      add("pins", "Bağlantı pimleri", brass);
      break;
    case "wingChair":
    case "recliner":
    case "swivelChair":
    case "barrelChair":
      fabric();
      if (i.kind === "recliner") {
        add("head", "Baş desteği");
        add("foot", "Ayak desteği");
        add("lever", "Ayar kolu", ink);
      } else add("pillow1", "Yastık", "#e7d9bc");
      if (i.kind === "wingChair") add("wings", "Kulaklar");
      legs(i.kind === "swivelChair" ? brass : walnut);
      break;
    case "pouf":
      add("seat", "Oturma minderi");
      add("base", "Kaide", walnut);
      break;
    case "bed":
      add("head", "Yatak başlığı");
      add("mattress", "Şilte", linen);
      add("duvet", "Nevresim", "#ebe1d0");
      add("sheet", "Çarşaf", "#f6efdf");
      add("throw", "Yatak örtüsü");
      add("trim", "Örtü şeritleri", linen);
      add("pillow1", "Yastık 1", linen);
      if (i.w >= 125) add("pillow2", "Yastık 2", linen);
      add("cushion1", "Kırlent 1", i.w < 125 ? "#b2ae94" : "#b7a588");
      if (i.w >= 125) add("cushion2", "Kırlent 2", "#b2ae94");
      add("base", "Baza altlığı", walnut);
      break;
    case "coffee":
    case "side":
    case "nightstand":
      if (i.kind === "nightstand") {
        add("drawers", "Çekmeceler");
        handles();
        legs();
      } else {
        add("shelf", "Alt raf");
        legs(i.color);
        if (i.kind === "coffee") books();
      }
      if (i.decor) flowers();
      break;
    case "desk":
      legs(i.color);
      add("drawers", "Çekmece");
      handles();
      break;
    case "roundTable":
      legs(i.color);
      break;
    case "chair":
      add("seat", "Oturma minderi", linen);
      add("back", "Sırt minderi", linen);
      legs(i.color);
      break;
    case "tv":
      add("doors", "Kapaklar");
      add("slats", "Çıtalar");
      add("shelf", "Orta raf");
      add("screen", "Ekran", "#262932");
      add("frame", "TV çerçevesi", "#171817");
      add("stand", "TV ayakları", ink);
      add("player", "Medya oynatıcı", ink);
      add("badge", "Amblem", brass);
      legs(ink);
      books();
      break;
    case "cabinet":
    case "wardrobe":
    case "kitchen":
    case "sinkUnit":
    case "hobUnit":
      add(
        "doors",
        i.doors === 0 && ["kitchen", "wardrobe"].includes(i.kind)
          ? "Kör panel"
          : "Kapaklar",
      );
      if (i.doors !== 0 || !["kitchen", "wardrobe"].includes(i.kind))
        handles(i.kind === "cabinet" ? brass : ink);
      add("base", "Baza");
      if (i.kind === "wardrobe" || i.kind === "cabinet")
        add("top", "Üst tabla");
      if (i.kind === "sinkUnit") {
        add("sink", "Evye", "#899295");
        add("rim", "Evye çerçevesi", "#bcc2c3");
        add("tap", "Batarya", "#bcc2c3");
        add("drain", "Gider", "#475056");
      }
      if (i.kind === "hobUnit") {
        add("hob", "Ocak camı", "#1d2226");
        add("rings", "Ocak gözleri", "#a0a9ae");
        add("keys", "Kumanda", "#959da2");
        add("indicator", "Gösterge", "#b24e34");
      }
      break;
    case "shelf":
      add("shelf", "Raflar");
      add("spines", "Kitap sırtları", "#56624a");
      add("labels", "Kitap etiketleri", linen);
      books();
      flowers();
      break;
    case "fridge":
      add("doors", "Soğutucu kapağı");
      add("freezer", "Dondurucu kapağı");
      handles(ink);
      add("badge", "Amblem", ink);
      break;
    case "plant":
      add("leaves", "Yapraklar", "#587640");
      add("branches", "Dallar", "#6b582d");
      add("soil", "Toprak", "#453629");
      break;
    case "lamp":
      add("stem", "Gövde", brass);
      add("base", "Kaide", ink);
      break;
    case "rug":
      add("border", "Bordür");
      add("pattern", "Desen");
      add("fringe", "Saçaklar");
      break;
    case "art":
      add("frame", "Çerçeve", walnut);
      add("mat", "Paspartu", "#fffaf2");
      add("sky", "Gökyüzü", "#eadfce");
      add("sun", "Güneş");
      add("rays", "Işınlar", brass);
      add("mountains", "Dağlar", "#bea58c");
      add("hills", "Tepeler", "#7b805f");
      add("valley", "Vadi", "#565640");
      break;
    case "door":
      add("frame", "Kasa");
      add("panel", "Göbek");
      add("lock", "Rozet", ink);
      add("handles", "Kapı kolu", brass);
      break;
    case "curtain":
    case "window":
      add("right", "Sağ kanat");
      add("rail", "Korniş", "#857865");
      add("rings", "Halkalar", brass);
      if (i.kind === "window") {
        add("frame", "Doğrama", "#faf8f1");
        add("glass", "Cam", "#b6d2dc");
      }
      break;
    case "officeChair":
      add("back", "Sırt minderi");
      add("lumbar", "Bel desteği");
      add("arms", "Kolçaklar", graphite);
      add("frame", "İskelet", steel);
      add("shell", "Sırt kabuğu", graphite);
      add("wheels", "Tekerlekler", graphite);
      add("chrome", "Metal detaylar", "#bdbcb4");
      break;
    case "workstation":
      legs(steel);
      add("trim", "Metal detaylar", "#898e8f");
      add("monitor", "Monitör", graphite);
      add("screen", "Ekran", "#374751");
      add("keyboard", "Klavye", graphite);
      add("keys", "Tuşlar", "#696d70");
      add("mouse", "Fare", steel);
      break;
    case "vanity":
      legs(brass);
      add("drawers", "Çekmeceler");
      handles();
      add("frame", "Ayna çerçevesi", brass);
      add("light", "Aydınlatma", "#fff0dc");
      add("glass", "Ayna", "#bccecf");
      add("tray", "Tepsi", stone);
      add("bottles", "Şişeler", "#91775e");
      add("caps", "Kapaklar", brass);
      add("holder", "Fırçalık", stone);
      add("brush", "Fırçalar", "#886449");
      break;
  }
  return parts;
}
export type ModelColors = Record<string, string>;
export function modelColors(i: Item): ModelColors {
  const colors = Object.fromEntries(
    modelParts(i).map(({ key, color }) => [key, color]),
  );
  // Older saves can still have a unique finish on the opposite square pillow.
  if (hasPairedPillows(i.kind))
    colors.pillow3 = i.parts?.pillow3 ?? colors.pillow1;
  return colors;
}
