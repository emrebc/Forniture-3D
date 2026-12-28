export type Kind =
  | "squareDining"
  | "eggDining"
  | "softDining"
  | "roundDining"
  | "wingChair"
  | "swivelChair"
  | "barrelChair"
  | "recliner"
  | "chester"
  | "moduleSofa"
  | "tuxSofa"
  | "cornerRight"
  | "roundCoffee"
  | "nesting"
  | "console"
  | "bench"
  | "stoolBar"
  | "bunk"
  | "singleBed"
  | "upholsteredBed"
  | "dresser"
  | "mediaWall"
  | "island"
  | "shoe"
  | "wallShelf"
  | "floorMirror"
  | "roundRug"
  | "runner"
  | "ficus"
  | "arcLamp"
  | "balcony"
  | "sofa"
  | "sectional"
  | "armchair"
  | "coffee"
  | "tv"
  | "rug"
  | "plant"
  | "lamp"
  | "side"
  | "dining"
  | "ovalDining"
  | "chair"
  | "officeChair"
  | "workstation"
  | "vanity"
  | "desk"
  | "shelf"
  | "bed"
  | "nightstand"
  | "wardrobe"
  | "cabinet"
  | "kitchen"
  | "sinkUnit"
  | "hobUnit"
  | "fridge"
  | "curtain"
  | "door"
  | "window"
  | "art"
  | "beam"
  | "column"
  | "pouf"
  | "roundTable"
  | "loveseat";
export type Point = { x: number; y: number };
export type Part = { key: string; label: string; color: string };
export type Item = Point & {
  id: string;
  kind: Kind;
  name: string;
  w: number;
  d: number;
  h: number;
  base: number;
  angle: number;
  color: string;
  doors: number;
  counter: string;
  parts?: Record<string, string>;
  topMaterial?: "oak" | "walnut" | "porcelain" | "travertine";
  legMaterial?: "oak" | "walnut" | "metal";
  locked?: boolean;
  decor?: boolean;
};
export type Room = Point & {
  id: string;
  name: string;
  points: Point[];
  height: number;
  floor: string;
  finish?: "tile" | "laminate" | "herringbone" | "stone";
  wall: string;
  items: Item[];
};
// Outside positions are offsets from the midpoint of the chosen view edge.
export type OutsideItem = {
  side: "left" | "right" | "top" | "bottom";
  item: Item;
};
export type Project = {
  name: string;
  rooms: Room[];
  staged?: Item[];
  outside?: OutsideItem[];
};
// All measurements in cm. x right, y down (Three +Z), h up (Three Y).
// Local points & item centers relative to room origin. Item angle in degrees clockwise.
// Item.base = elevation from floor. Wall items' back edge is flush to room boundary.
// sectional: when viewed in plan before rotation, long chaise at LEFT, main depth 0.53*d, chaise width 0.36*w.
