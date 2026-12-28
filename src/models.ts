import { modelColors } from "./modelParts";
import { seating } from "./models/seating";
import { diningSet } from "./models/dining";
import { extraModel } from "./models/extras";
import { decorScale } from "./decor";
import { Box3, Vector3 } from "three";
import type { Item } from "./types";
import { Builder } from "./models/builder";
import { armchair, bed, pouf, sofa } from "./models/lounge";
import {
  art,
  bookStack,
  bouquet,
  door,
  lamp,
  plant,
  rug,
  windowModel,
} from "./models/decor";
import {
  cabinetry,
  chair,
  coffee,
  desk,
  fridge,
  nightstand,
  roundTable,
  shelf,
  side,
  tv,
} from "./models/tables";

import { officeChair, vanity, workstation } from "./models/furnished";

/** Models are pivoted at the center of the base. +Z is forward, +Y up. */
export function makeModel(item: Item, decor = false) {
  const b = new Builder();
  const c = item.color;
  switch (item.kind) {
    case "sofa":
    case "cornerRight":
    case "sectional":
    case "loveseat":
      sofa(b, item);
      break;
    case "chester":
    case "moduleSofa":
    case "tuxSofa":
    case "wingChair":
    case "swivelChair":
    case "barrelChair":
    case "recliner":
      seating(b, item);
      break;
    case "armchair":
      armchair(b, item);
      break;
    case "bed":
      bed(b, item);
      break;
    case "pouf":
      pouf(b, item);
      break;
    case "coffee":
      coffee(b, item);
      break;
    case "side":
      side(b, item);
      break;
    case "tv":
      tv(b, item);
      break;
    case "chair":
      chair(b, item);
      break;
    case "desk":
      desk(b, item);
      break;
    case "dining":
    case "ovalDining":
    case "roundDining":
    case "squareDining":
    case "eggDining":
    case "softDining":
      diningSet(b, item);
      break;
    case "vanity":
      vanity(b, item);
      break;
    case "workstation":
      workstation(b, item);
      break;
    case "officeChair":
      officeChair(b, item);
      break;
    case "roundTable":
      roundTable(b, item);
      break;
    case "nightstand":
      nightstand(b, item);
      break;
    case "shelf":
      shelf(b, item);
      break;
    case "cabinet":
    case "wardrobe":
    case "kitchen":
    case "sinkUnit":
    case "hobUnit":
      cabinetry(b, item);
      break;
    case "fridge":
      fridge(b, item);
      break;
    case "plant":
      plant(b, item);
      break;
    case "lamp":
      lamp(b, item);
      break;
    case "art":
      art(b, item);
      break;
    case "window":
    case "curtain":
      windowModel(b, item);
      break;
    case "door":
      door(b, item);
      break;
    case "rug":
      rug(b, item);
      break;
    case "beam":
    case "column":
      b.box([0, 0, 0], [item.w, item.h, item.d], c);
      break;
    case "roundCoffee":
    case "nesting":
    case "console":
    case "bench":
    case "stoolBar":
    case "bunk":
    case "singleBed":
    case "upholsteredBed":
    case "dresser":
    case "mediaWall":
    case "island":
    case "shoe":
    case "wallShelf":
    case "floorMirror":
    case "roundRug":
    case "runner":
    case "ficus":
    case "arcLamp":
    case "balcony":
      extraModel(b, item);
      break;
    default: {
      const unhandled: never = item.kind;
      throw Error("Unknown model: " + unhandled);
    }
  }
  // Normalize the baked mesh, not its parent, to preserve the editor's
  // rotation and position controls. Every displayed size is a real bound.
  const model = b.finish();
  const bounds = new Box3().setFromObject(model);
  const size = bounds.getSize(new Vector3());
  const center = bounds.getCenter(new Vector3());
  for (const part of model.children) {
    if ("geometry" in part) {
      const geo = part.geometry as import("three").BufferGeometry;
      geo
        .translate(-center.x, -bounds.min.y, -center.z)
        .scale(item.w / size.x, item.h / size.y, item.d / size.z);
      if (item.kind === "cornerRight") {
        // Mirroring the chaise also reverses triangle winding.
        geo.scale(-1, 1, 1);
        const index = geo.getIndex()!;
        for (let k = 0; k < index.count; k += 3) {
          const second = index.getX(k + 1);
          index.setX(k + 1, index.getX(k + 2));
          index.setX(k + 2, second);
        }
      }
    }
  }
  if (
    decor &&
    (item.kind === "coffee" ||
      item.kind === "side" ||
      item.kind === "nightstand")
  ) {
    const arrangement = new Builder();
    const wide = item.kind === "coffee";
    const colors = modelColors({ ...item, decor: true });
    bouquet(arrangement, [wide ? 23 : 0, 0, 0], colors);
    if (wide) bookStack(arrangement, [-20, 0, 4], colors);
    const extras = arrangement.finish();
    extras.position.y = item.h;
    extras.scale.setScalar(decorScale(item));
    model.add(extras);
  }
  return model;
}
