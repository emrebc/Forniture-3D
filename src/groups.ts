import { catalog } from "./catalog";
import type { Kind } from "./types";

type Family = { label: string; kinds: Kind[]; tags?: string };

const families: Family[] = [
  {
    label: "Yemek masası",
    kinds: [
      "dining",
      "roundDining",
      "squareDining",
      "ovalDining",
      "softDining",
      "eggDining",
    ],
    tags: "sandalyeli yemek takımı",
  },
  {
    label: "Kanepe",
    kinds: [
      "sofa",
      "loveseat",
      "sectional",
      "cornerRight",
      "chester",
      "moduleSofa",
      "tuxSofa",
    ],
    tags: "koltuk",
  },
  {
    label: "Berjer",
    kinds: ["armchair", "wingChair", "swivelChair", "barrelChair", "recliner"],
    tags: "tekli koltuk",
  },
  { label: "Sehpa", kinds: ["coffee", "roundCoffee", "side", "nesting"] },
  { label: "Halı", kinds: ["rug", "roundRug", "runner"] },
  { label: "Yatak", kinds: ["bed", "singleBed", "upholsteredBed", "bunk"] },
  {
    label: "Mutfak",
    kinds: ["kitchen", "island", "sinkUnit", "hobUnit", "fridge"],
  },
  { label: "Dolap", kinds: ["wardrobe", "cabinet", "console", "shoe"] },
  { label: "TV ünitesi", kinds: ["tv", "mediaWall"], tags: "televizyon" },
  {
    label: "Ofis",
    kinds: ["desk", "workstation", "officeChair"],
    tags: "çalışma",
  },
  { label: "Sandalye", kinds: ["chair", "stoolBar", "officeChair"] },
  { label: "Puf ve bank", kinds: ["pouf", "bench"] },
  { label: "Komodin ve şifonyer", kinds: ["nightstand", "dresser", "vanity"] },
  { label: "Kitaplık ve raf", kinds: ["shelf", "wallShelf"] },
  { label: "Aydınlatma", kinds: ["lamp", "arcLamp"], tags: "lamba" },
  { label: "Bitki", kinds: ["plant", "ficus"] },
  { label: "Ev dekoru", kinds: ["curtain", "art", "floorMirror"] },
];

const aliases: Partial<Record<Kind, string>> = {
  sofa: "3 kişilik 3lü",
  loveseat: "2 kişilik 2li",
  sectional: "sol köşe kanepe",
  cornerRight: "köşe kanepe",
  wardrobe: "gardrop gardrob yatak odası dolabı",
  kitchen: "tezgah dolap",
  island: "tezgah ada",
  officeChair: "ofis koltuğu çalışma sandalyesi döner sandalye",
  workstation: "çalışma masası bilgisayar masası ekran monitör",
  vanity: "ayna aynalı makyaj",
  sinkUnit: "mutfak dolabı lavabo musluk evye eviye",
  hobUnit: "mutfak dolabı ocak ankastre",
  nightstand: "komidin",
  beam: "serbest kiriş",
  softDining: "yuvarlatılmış kenar",
  balcony: "balkon kapı",
  eggDining: "organik asimetrik",
  recliner: "baba koltuğu",
  bunk: "çocuk",
  console: "büfe",
  shoe: "portmanto",
};

const normalize = (s: string) =>
  s
    .toLocaleLowerCase("tr")
    .replaceAll("ı", "i")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "");

const byKind = new Map(catalog.map((entry) => [entry.kind, entry]));
export const groups = families.map(({ label, kinds }) => ({
  label,
  products: kinds.map((kind) => byKind.get(kind)!),
}));
export const productCount = new Set(families.flatMap((f) => f.kinds)).size;
export const structures = catalog.filter(
  ({ category, kind }) => category === 7 || kind === "curtain",
);
const index = catalog
  .filter((entry) => entry.kind !== "roundTable")
  .map((entry) => {
    const { kind, name } = entry;
    const familyTags = families
      .filter((f) => f.kinds.includes(kind))
      .map(
        (f) => (f.label.includes(" ve ") ? "" : f.label) + " " + (f.tags ?? ""),
      )
      .join(" ");
    return {
      entry,
      tags: normalize([name, aliases[kind], familyTags].join(" ")),
    };
  });

export function findProducts(query: string) {
  const words = normalize(query.trim()).split(/\s+/);
  return index
    .filter(({ tags }) =>
      words.every((word) =>
        word.length === 1 && words.length > 1
          ? tags.split(/\s+/).includes(word)
          : tags.includes(word),
      ),
    )
    .map(({ entry }) => entry);
}
