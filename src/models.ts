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
  dining,
  fridge,
  nightstand,
  roundTable,
  shelf,
  side,
  tv,
} from "./models/tables";

import {
  officeChair,
  ovalDining,
  vanity,
  workstation,
} from "./models/furnished";

/** Models are pivoted at the center of the base. +Z is forward, +Y up. */
export function makeModel(item: Item, decor = false) {
  const b = new Builder();
  const c = item.color;
  switch (item.kind) {
    case "sofa":
    case "sectional":
    case "loveseat":
      sofa(b, item);
      break;
    case "armchair":
      armchair(b, c);
      break;
    case "bed":
      bed(b, item);
      break;
    case "pouf":
      pouf(b, c);
      break;
    case "coffee":
      coffee(b, c);
      break;
    case "side":
      side(b, c);
      break;
    case "tv":
      tv(b, c);
      break;
    case "chair":
      chair(b, c);
      break;
    case "desk":
      desk(b, c);
      break;
    case "dining":
      dining(b, c);
      break;
    case "ovalDining":
      ovalDining(b, c);
      break;
    case "vanity":
      vanity(b, c);
      break;
    case "workstation":
      workstation(b, c);
      break;
    case "officeChair":
      officeChair(b, c);
      break;
    case "roundTable":
      roundTable(b, c);
      break;
    case "nightstand":
      nightstand(b, c);
      break;
    case "shelf":
      shelf(b, c);
      break;
    case "cabinet":
    case "wardrobe":
    case "kitchen":
    case "sinkUnit":
    case "hobUnit":
      cabinetry(b, item);
      break;
    case "fridge":
      fridge(b, c);
      break;
    case "plant":
      plant(b, c);
      break;
    case "lamp":
      lamp(b, c);
      break;
    case "art":
      art(b, c);
      break;
    case "window":
    case "curtain":
      windowModel(b, item);
      break;
    case "door":
      door(b, c);
      break;
    case "rug":
      rug(b, item);
      break;
    case "beam":
    case "column":
      b.box([0, 0, 0], [item.w, item.h, item.d], c);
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
    bouquet(arrangement, [wide ? 23 : 0, 0, 0]);
    if (wide) bookStack(arrangement, [-20, 0, 4]);
    const extras = arrangement.finish();
    extras.position.y = item.h;
    extras.scale.setScalar(decorScale(item));
    model.add(extras);
  }
  return model;
}
