import { ItemPhoto } from "./ItemPreview";
import { sizeLabel } from "./measurements";
import { FloorPanel } from "./FloorPanel";
import { daire } from "./daire";
import { logo } from "./assets";
import { useState, useEffect, useRef, useMemo } from "react";
import { createRoot } from "react-dom/client";
import {
  ChevronDown,
  Undo2,
  Redo2,
  Plus,
  CloudCheck,
  CloudOff,
  Download,
  Box,
  LayoutGrid,
  House,
  Armchair,
  DoorOpen,
  Layers3,
  SwatchBook,
  CircleHelp,
  PanelLeftClose,
  FileJson,
  ImageDown,
  FolderOpen,
  Pencil,
  PencilRuler,
  Check,
  Lock,
  ArrowRight,
  Trash2,
  FilePlus2,
  Upload,
  Boxes,
  Grid2X2,
} from "lucide-react";
import type { LucideIcon } from "lucide-react";
import { uid, fmt, sample } from "./catalog";
import type { Project, Room, Kind, Item } from "./types";
import {
  area,
  sharedDoors,
  bounds,
  doorWarning,
  roomError,
  findSpot,
  isWall,
  snapToWall,
  changeItem,
} from "./geometry";
import { nextRoom } from "./planSketch";
import {
  outsideRoom,
  freeSideSpot,
  storeOutside,
  canWait,
  isOutside,
  locationError,
} from "./outside";
import { parseProject, projectLimits } from "./validation";
import {
  hasProject,
  load,
  save,
  files,
  download,
  rememberView,
  recallView,
} from "./storage";
import { Dialog, Icon, Validation } from "./common";
import { Workspace, sized } from "./Workspace";
import type { Draft, MoveIntent, Target, Tool } from "./Workspace";
import { Catalog, Details, Rooms, photo, titles } from "./panels";
import type { Panel } from "./panels";
import RoomEditor from "./RoomEditor";
import WallDetail from "./WallDetail";
import BlankProject from "./BlankProject";
import Welcome from "./Welcome";
import "@fontsource-variable/inter";
import "@fontsource-variable/manrope";
import "./style.css";

type Modal = "wall" | "new" | "rename" | "remove" | "help" | null;
type MenuName = "staging" | "rooms" | "project" | "export" | null;
const nav: [Panel, LucideIcon][] = [
  ["Odalar", House],
  ["Mobilya", Armchair],
  ["Yapı", DoorOpen],
  ["Eşya listesi", Layers3],
  ["Yüzeyler", SwatchBook],
];
const small = () => matchMedia("(max-width: 820px)").matches;
type Session = {
  id: string;
  project: Project;
  fresh: boolean;
  overview?: "2d" | "3d";
};
function uniqueName(p: Project) {
  const existing = files().map((f) => f.name);
  const title = p.name.slice(0, 74);
  let name = p.name;
  for (let j = 2; existing.includes(name); j++) name = title + " (" + j + ")";
  return { ...p, name };
}
function initialApartment(): Session | undefined {
  const params = new URLSearchParams(location.search);
  if (
    params.get("plan") !== "110" &&
    !document.querySelector('meta[name="forniture-3d-daire"]')
  )
    return;
  const overview = params.get("view") === "2d" ? "2d" : "3d";
  const id = "daire-110";
  try {
    if (hasProject(id)) return { id, project: load(id), fresh: true, overview };
  } catch {
    // Never overwrite an unreadable local copy.
    return { id: uid(), project: daire(), fresh: true, overview };
  }
  return { id, project: daire(), fresh: true, overview };
}
function Forniture3D() {
  const [session, launch] = useState<Session | undefined>(initialApartment);
  const [creating, create] = useState(false);
  function enter(project: Project, id: string, fresh = false) {
    launch({ id, project, fresh });
    create(false);
  }
  if (session) return <App initial={session} leave={() => launch(undefined)} />;
  if (creating)
    return (
      <BlankProject
        close={() => create(false)}
        create={(p) => enter(uniqueName(p), uid(), true)}
      />
    );
  return (
    <Welcome
      start={() => create(true)}
      open={enter}
      apartment={() => enter(uniqueName(daire()), uid(), true)}
    />
  );
}
function App({ initial, leave }: { initial: Session; leave: () => void }) {
  const [file, setFile] = useState<{ id: string; project: Project }>(initial),
    { id, project: p } = file;
  const [stored, setStored] = useState(true),
    [past, setPast] = useState<Project[]>([]),
    [future, setFuture] = useState<Project[]>([]);
  const [initialView] = useState(() => recallView(id, p, initial.fresh));
  const [focus, setFocus] = useState(initialView.focus),
    [all, setAll] = useState(initialView.all),
    [plan, setPlan] = useState(
      initial.overview ? initial.overview === "2d" : initialView.plan,
    ),
    [tab, panel] = useState<Panel>(initial.fresh ? "Odalar" : "Mobilya"),
    [open, show] = useState(!small());
  const [radius, setRadius] = useState(true);
  const [invalid, report] = useState<string[]>([]);
  const [sel, select] = useState<string>(),
    [draft, setDraft] = useState<Draft>(),
    [preview, setPreview] = useState<Target>(),
    [tool, setTool] = useState<Tool>("select");
  const [wallView, frameWall] = useState<{ az: number; room: Room }>();
  const [modal, dialog] = useState<Modal>(null),
    [menu, choose] = useState<MenuName>(null),
    [edit, editor] = useState<Room>();
  const [toast, say] = useState(""),
    timer = useRef(0),
    exp = useRef<(() => string) | null>(null),
    input = useRef<HTMLInputElement>(null);
  const room = p.rooms.find((r) => r.id === focus) || p.rooms[0];
  const outside = useMemo(
    () => outsideRoom(all ? p.rooms : [room], p.outside),
    [p, room, all],
  );
  const waiting = outside.items.find((i) => i.id === sel);
  const item = waiting ?? room.items.find((i) => i.id === sel);
  const linked = tab === "Eşya listesi" ? sharedDoors(room, p.rooms) : [];
  const target =
    draft || (item ? { r: waiting ? outside : room, i: item } : undefined);
  const live =
    preview && preview.i.id === target?.i.id && !invalid.length
      ? preview
      : undefined;
  const error = invalid.length
    ? "Ölçü alanlarını kontrol edin."
    : draft
      ? locationError(draft.i, draft.r, p.rooms)
      : null;
  const fresh =
    !!draft &&
    !outside.items.some((i) => i.id === draft.i.id) &&
    !p.rooms.some((r) => r.items.some((i) => i.id === draft.i.id));
  function fail(s: string) {
    say(s);
    clearTimeout(timer.current);
    timer.current = window.setTimeout(() => say(""), 3600);
  }
  useEffect(() => {
    try {
      save(id, p);
      setStored(true);
    } catch {
      setStored(false);
      fail("Yerel kayıt yapılamadı. Dosyanızı dışa aktarın.");
    }
  }, [p, id]);
  useEffect(
    () => rememberView(id, plan, all, room.id),
    [id, plan, all, room.id],
  );
  useEffect(() => {
    const close = (e: Event) => {
      if (!(e.target as Element).closest(".menu-root")) choose(null);
    };
    document.addEventListener("pointerdown", close);
    return () => document.removeEventListener("pointerdown", close);
  }, []);
  function cancel() {
    select(undefined);
    setDraft(undefined);
    choose(null);
  }
  function switchRoom(r?: Room) {
    cancel();
    setAll(!r);
    if (r) setFocus(r.id);
    setTool("select");
    say("");
    if (small()) show(false);
  }
  function toggleMenu(value: MenuName) {
    choose(menu === value ? null : value);
  }
  function go(t: Panel) {
    say("");
    if (t === tab && !open && draft) {
      show(true);
      return;
    }
    if (t === tab && open && !target) {
      show(false);
      return;
    }
    cancel();
    panel(t);
    show(true);
    setTool("select");
  }
  function project(next: Project, otherId = uid(), newFile = false) {
    say("");
    if (!stored) exportFile();
    setFile({ id: otherId, project: next });
    setPast([]);
    setFuture([]);
    const last = recallView(otherId, next, newFile);
    setFocus(last.focus);
    setPlan(last.plan);
    setAll(last.all);
    cancel();
    dialog(null);
    setTool("select");
    panel(newFile ? "Odalar" : "Mobilya");
    show(!small());
  }
  function commit(next: Project) {
    try {
      parseProject(JSON.stringify(next));
    } catch (e) {
      fail((e as Error).message);
      return false;
    }
    say("");
    setPast([...past.slice(-59), p]);
    setFuture([]);
    setFile({ id, project: next });
    return true;
  }
  function history(redo = false) {
    const src = redo ? future : past;
    if (!src.length) return;
    const prev = src[src.length - 1];
    setFile({ id, project: prev });
    if (redo) {
      setPast([...past, p]);
      setFuture(future.slice(0, -1));
    } else {
      setFuture([...future, p]);
      setPast(past.slice(0, -1));
    }
    cancel();
    setTool("select");
  }
  function replace(r: Room) {
    const err = roomError(r, p.rooms);
    if (err) {
      fail(err);
      return false;
    }
    if (commit({ ...p, rooms: p.rooms.map((a) => (a.id === r.id ? r : a)) })) {
      setFocus(r.id);
      return true;
    }
    return false;
  }
  function saveDrawing(rooms: Room[], selected: Room) {
    try {
      parseProject(JSON.stringify({ ...p, rooms }));
    } catch (e) {
      return (e as Error).message;
    }
    if (!commit({ ...p, rooms }))
      return "Plan kaydedilemedi. Ölçüleri kontrol edin.";
    editor(undefined);
    switchRoom(selected);
    if (rooms.length > 1 && (rooms.length !== p.rooms.length || all)) {
      setAll(true);
      setPlan(true);
    }
    return null;
  }
  function addRoom() {
    choose(null);
    editor(nextRoom(p.rooms));
  }
  // In the whole-house view, focus is remembered for navigation only.
  const roomActions = all
    ? undefined
    : {
        room,
        edit: () => {
          choose(null);
          editor(room);
        },
        detail: () => dialog("wall"),
      };
  function pick(r?: Room, i?: Item) {
    cancel();
    say("");
    if (r && !isOutside(r)) setFocus(r.id);
    select(i?.id);
    if (i) show(true);
    else if (small()) show(false);
  }
  function move(r: Room, i: Item, intent: MoveIntent = "edit") {
    if (invalid.length) {
      fail("Ölçü alanlarını kontrol edin.");
      return;
    }
    const err = locationError(i, r, p.rooms);
    const aside = isOutside(r);
    // A blocked drop stays on the canvas. Further drags only correct the
    // draft, so cancelling restores the original item (or the staging tray).
    if (
      err ||
      (draft &&
        intent !== "confirm" &&
        intent !== "external" &&
        !(aside && intent === "drag"))
    ) {
      say("");
      choose(null);
      setDraft({ i, r, dropped: intent !== "edit" || draft?.dropped });
      setTool("select");
      if (intent === "external" && small()) show(false);
      return;
    }
    const others = p.outside?.filter((o) => o.item.id !== i.id);
    const result = {
      ...p,
      outside: aside ? [...(others ?? []), storeOutside(i, outside)] : others,
      staged: p.staged?.filter((a) => a.id !== i.id),
      rooms: p.rooms.map((a) => {
        const idx = a.items.findIndex((b) => b.id === i.id);
        if (a.id === r.id)
          return {
            ...a,
            items:
              idx === -1
                ? [...a.items, i]
                : a.items.map((b) => (b.id === i.id ? i : b)),
          };
        return idx === -1
          ? a
          : { ...a, items: a.items.filter((b) => b.id !== i.id) };
      }),
    };
    if (commit(result)) {
      const warning = !aside && doorWarning(i, r);
      if (warning) fail(warning);
      setDraft(undefined);
      if (!aside) setFocus(r.id);
      select(i.id);
      setTool("select");
      if (intent === "confirm" || intent === "external") {
        choose(null);
        show(!small());
      } else if (!small()) show(true);
    }
  }
  function park(i: Item) {
    if (i.locked) return;
    if (invalid.length) return fail("Ölçü alanlarını kontrol edin.");
    if (
      commit({
        ...p,
        outside: p.outside?.filter((o) => o.item.id !== i.id),
        rooms: p.rooms.map((r) =>
          r.items.some((a) => a.id === i.id)
            ? { ...r, items: r.items.filter((a) => a.id !== i.id) }
            : r,
        ),
        staged: [i, ...(p.staged ?? []).filter((a) => a.id !== i.id)],
      })
    ) {
      cancel();
      setTool("select");
      choose("staging");
      if (small()) show(false);
    }
  }
  function restore(i: Item, destination = room) {
    const b = bounds(destination.points);
    const item = { ...i, x: b.minX + b.w / 2, y: b.minY + b.d / 2 };
    cancel();
    say("");
    setTool("select");
    setDraft({
      i: findSpot(item, destination, p.rooms) || snapToWall(item, destination),
      r: destination,
    });
    show(true);
  }
  function start(kind: Kind, copy?: Item) {
    say("");
    const b = bounds(room.points);
    const i = copy
      ? { ...copy, id: uid(), locked: false }
      : { ...sized(kind, room), x: b.minX + b.w / 2, y: b.minY + b.d / 2 };
    const valid = findSpot(i, room, p.rooms);
    select(undefined);
    setDraft({ r: room, i: valid || snapToWall(i, room) });
    setTool("select");
    show(true);
  }
  function change(patch: Partial<Item>) {
    if (!target) return;
    const { r, i } = target;
    const next = changeItem(i, patch, r);
    if (draft || locationError(next, r, p.rooms))
      setDraft({ ...draft, r, i: next });
    else move(r, next);
  }
  function spot() {
    if (!target) return;
    if (isOutside(target.r)) {
      setDraft({
        r: outside,
        i: freeSideSpot(target.i, outside),
        dropped: true,
      });
      return;
    }
    const i = findSpot(target.i, target.r, p.rooms);
    if (!i) return fail("Uygun yer bulunamadı. Ölçüyü veya açıyı değiştirin.");
    setDraft({ r: target.r, i });
  }
  function apply() {
    if (draft && !error) move(draft.r, draft.i, "confirm");
  }
  function remove() {
    if (waiting) {
      if (
        !waiting.locked &&
        commit({
          ...p,
          outside: p.outside?.filter((o) => o.item.id !== waiting.id),
        })
      )
        cancel();
      return;
    }
    if (
      item &&
      !item.locked &&
      replace({ ...room, items: room.items.filter((i) => i.id !== sel) })
    )
      cancel();
  }
  function changePlan(val: boolean) {
    setPlan(val);
    setTool("select");
  }
  function exportFile(image = false) {
    choose(null);
    if (image) {
      const url = exp.current?.();
      if (url) download(p.name + ".png", url);
    } else
      download(
        p.name + ".forniture-3d.json",
        URL.createObjectURL(
          new Blob([JSON.stringify(p, null, 2)], { type: "application/json" }),
        ),
      );
  }
  async function importFile(f: File) {
    try {
      if (f.size > projectLimits.bytes)
        throw Error("Dosya 5 MB sınırını aşıyor.");
      const imported = parseProject(await f.text());
      project(imported, uid(), imported.rooms.length > 1);
    } catch (e) {
      fail((e as Error).message);
    }
  }
  useEffect(() => {
    function hot(e: KeyboardEvent) {
      if (
        e.defaultPrevented ||
        modal ||
        edit ||
        /INPUT|SELECT|TEXTAREA/.test((e.target as HTMLElement).tagName)
      )
        return;
      const k = e.key.toLowerCase();
      if (preview && k !== "escape") return;
      if (k === "escape") {
        if (menu) choose(null);
        else {
          cancel();
          setTool("select");
          if (small()) show(false);
        }
        return;
      }
      if (e.ctrlKey || e.metaKey) {
        if (k === "z" || k === "y") {
          e.preventDefault();
          history(k === "y" || e.shiftKey);
        }
        if (k === "s") {
          e.preventDefault();
          exportFile();
        }
        if (k === "d" && item && !error) {
          e.preventDefault();
          start(item.kind, item);
        }
        return;
      }
      if (!e.altKey && ["v", "h", "m", "o"].includes(k)) {
        if (k === "o") setPlan(false);
        setTool(
          k === "v"
            ? "select"
            : k === "m"
              ? "measure"
              : k === "o"
                ? "orbit"
                : "pan",
        );
      }
      if (
        k === "enter" &&
        draft &&
        document.activeElement?.tagName !== "BUTTON"
      )
        apply();
      if (!target || target.i.locked || invalid.length) return;
      if (e.key === "Delete" || e.key === "Backspace") {
        e.preventDefault();
        draft ? cancel() : remove();
        return;
      }
      if (k === "r" && !isWall(target.i.kind))
        change({ angle: target.i.angle + (e.shiftKey ? -45 : 45) });
      if (k.startsWith("arrow")) {
        e.preventDefault();
        const delta = e.shiftKey ? 10 : 1;
        const { r, i } = target;
        const next = snapToWall(
          {
            ...i,
            x:
              i.x +
              (k === "arrowright" ? delta : k === "arrowleft" ? -delta : 0),
            y: i.y + (k === "arrowdown" ? delta : k === "arrowup" ? -delta : 0),
          },
          r,
        );
        move(r, next);
      }
    }
    document.addEventListener("keydown", hot);
    return () => document.removeEventListener("keydown", hot);
  });
  const list = menu === "project" ? files() : [];
  const back = () => {
    cancel();
    if (small()) show(false);
  };
  return (
    <div className="app">
      <header className="top">
        <div className="leftbar">
          <button
            className="brand"
            title="Karşılama sayfası"
            aria-label="Karşılama sayfası"
            onClick={() => {
              if (!stored) exportFile();
              leave();
            }}
          >
            <img src={logo} alt="" />
            <span>Forniture 3D</span>
          </button>
          <i />
          <div className="menu-root">
            <button
              className="filebutton"
              aria-label={"Proje menüsü · " + p.name}
              onClick={() => toggleMenu("project")}
            >
              <span>{p.name}</span>
              <ChevronDown />
            </button>
            {menu === "project" && (
              <div className="popup projects">
                <button
                  onClick={() => {
                    dialog("rename");
                    choose(null);
                  }}
                >
                  <Pencil />
                  Yeniden adlandır
                </button>
                <button
                  onClick={() => {
                    dialog("new");
                    choose(null);
                  }}
                >
                  <FilePlus2 />
                  Yeni proje
                </button>
                <button
                  onClick={() => {
                    input.current?.click();
                    choose(null);
                  }}
                >
                  <Upload />
                  Dosyadan aç
                </button>
                <button onClick={() => project(sample())}>
                  <Box />
                  Örnek evi aç
                </button>
                <button
                  onClick={() => project(uniqueName(daire()), uid(), true)}
                >
                  <LayoutGrid />
                  110 m² · 3+1 daire
                </button>
                <hr />
                <small>Bu tarayıcıdaki projeler</small>
                {list
                  .sort((a, b) => Number(b.id === id) - Number(a.id === id))
                  .map((a) => (
                    <button
                      key={a.id}
                      onClick={() => project(load(a.id), a.id)}
                    >
                      <FolderOpen />
                      <span>{a.name}</span>
                      <small>
                        {a.n} oda
                        {list.filter((b) => b.name === a.name).length > 1
                          ? " · " + a.id.slice(-4)
                          : ""}
                      </small>
                      {id === a.id && <Check />}
                    </button>
                  ))}
              </div>
            )}
          </div>
          <button
            className={"save-status " + (stored ? "" : "danger")}
            title={stored ? "Bu tarayıcıya kaydedildi" : "Kaydetme başarısız"}
            aria-label="Kayıt durumu"
            onClick={() =>
              fail(
                stored
                  ? "Bu tarayıcıya otomatik kaydedildi."
                  : "JSON dosyası olarak dışa aktarın.",
              )
            }
          >
            {stored ? <CloudCheck /> : <CloudOff />}
          </button>
        </div>
        <div className="modes">
          <button aria-pressed={plan} onClick={() => changePlan(true)}>
            <Grid2X2 />
            2B<span>Plan</span>
          </button>
          <button aria-pressed={!plan} onClick={() => changePlan(false)}>
            <Box />
            3B<span>Görünüm</span>
          </button>
        </div>
        <div className="rightbar">
          <Icon
            label="Geri al (⌘Z)"
            icon={Undo2}
            disabled={!past.length}
            action={() => history()}
          />
          <Icon
            label="Yinele (⇧⌘Z)"
            icon={Redo2}
            disabled={!future.length}
            action={() => history(true)}
          />
          <i />
          <button
            className="outline new"
            aria-label="Yeni proje"
            onClick={() => dialog("new")}
          >
            <Plus />
            <span>Yeni proje</span>
          </button>
          <div className="menu-root">
            <button
              className="primary export"
              aria-label="Dışa aktar"
              onClick={() => toggleMenu("export")}
            >
              <Download />
              <span>Dışa aktar</span>
            </button>
            {menu === "export" && (
              <div className="popup exports">
                <button onClick={() => exportFile()}>
                  <FileJson />
                  Proje dosyası (.json)
                </button>
                <button onClick={() => exportFile(true)}>
                  <ImageDown />
                  Görsel (.png)
                </button>
                <button
                  onClick={() => {
                    input.current?.click();
                    choose(null);
                  }}
                >
                  <FolderOpen />
                  Dosyadan aç
                </button>
                {draft && (
                  <p className="description">
                    Proje dosyası yalnızca onaylanan yerleşimleri içerir.
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      </header>
      <input
        type="file"
        hidden
        accept=".json"
        ref={input}
        onChange={(e) => {
          const file = e.target.files?.[0];
          if (file) void importFile(file);
          e.target.value = "";
        }}
      />
      <main>
        <nav>
          {nav.map(([name, Glyph]) => (
            <button
              key={name}
              aria-pressed={name === tab && open}
              onClick={() => go(name)}
            >
              <Glyph />
              <span>{name}</span>
            </button>
          ))}
          <button className="help" onClick={() => dialog("help")}>
            <CircleHelp />
            <span>Yardım</span>
          </button>
        </nav>
        {open && (
          <button
            className="shade"
            aria-label="Paneli gizle"
            onClick={() => {
              const errorField = document.querySelector<HTMLInputElement>(
                'aside input[aria-invalid="true"]',
              );
              if (errorField) {
                errorField.focus();
                return;
              }
              show(false);
            }}
          />
        )}
        <aside hidden={!open}>
          <div
            className="shelf"
            hidden={!!target || !(tab === "Mobilya" || tab === "Yapı")}
          >
            <Catalog
              key={tab === "Yapı" ? "build" : "furniture"}
              build={tab === "Yapı"}
              start={start}
              close={() => show(false)}
              selected={roomActions}
              chooseRoom={() => go("Odalar")}
            />
          </div>
          {target ? (
            <Validation.Provider value={report}>
              <Details
                radius={radius}
                setRadius={setRadius}
                key={target.i.id}
                target={live ?? target}
                model={target.i}
                destinations={all && p.rooms.length > 1 ? p.rooms : undefined}
                sideAction={
                  !target.i.locked && canWait(target.i)
                    ? (destination) => {
                        if (isOutside(target.r)) restore(target.i, destination);
                        else
                          move(
                            outside,
                            freeSideSpot(target.i, outside),
                            "external",
                          );
                      }
                    : undefined
                }
                park={target.i.locked ? undefined : () => park(target.i)}
                isNew={fresh}
                draft={!!draft}
                change={change}
                apply={apply}
                close={back}
                remove={remove}
                duplicate={() => start(target.i.kind, target.i)}
                error={live ? locationError(live.i, live.r, p.rooms) : error}
                spot={spot}
                mobile={() => show(false)}
              />
            </Validation.Provider>
          ) : tab === "Mobilya" || tab === "Yapı" ? null : (
            <>
              <div className="heading">
                <h2>{titles[tab]}</h2>
                <Icon
                  label="Paneli kapat"
                  action={() => show(false)}
                  icon={PanelLeftClose}
                />
              </div>
              {tab === "Odalar" ? (
                <Rooms
                  project={p}
                  selected={roomActions}
                  pick={switchRoom}
                  add={addRoom}
                  remove={() => dialog("remove")}
                  update={replace}
                  layout={() => {
                    cancel();
                    setPlan(true);
                    setAll(true);
                    setTool("rooms");
                    if (small()) show(false);
                  }}
                />
              ) : (
                <div className="scroll other-panel">
                  {tab === "Yüzeyler" ? (
                    <FloorPanel
                      rooms={p.rooms}
                      room={all ? undefined : room}
                      choose={(r) => {
                        switchRoom(r);
                        show(true);
                      }}
                      update={(rooms) => commit({ ...p, rooms })}
                    />
                  ) : (
                    <>
                      <h3>{room.name}</h3>
                      {room.items.map((i) => (
                        <button
                          key={i.id}
                          className="room-row"
                          onClick={() => pick(room, i)}
                        >
                          <ItemPhoto item={i} />
                          <div>
                            <strong>{i.name}</strong>
                            <small>{sizeLabel(i, true)}</small>
                          </div>
                          {i.locked ? <Lock /> : <ArrowRight />}
                        </button>
                      ))}
                      {linked.map(({ door, owner }) => (
                        <button
                          key={door.id}
                          className="room-row"
                          onClick={() => pick(owner, door)}
                        >
                          <img src={photo("door")} alt="" />
                          <div>
                            <strong>Ortak kapı · {owner.name}</strong>
                            <small>{owner.name} odasında düzenle</small>
                          </div>
                          <ArrowRight />
                        </button>
                      ))}
                      {outside.items.length > 0 && (
                        <>
                          <h3 className="subtitle">
                            Plan dışında · {outside.items.length}
                          </h3>
                          {outside.items.map((i) => (
                            <button
                              key={i.id}
                              className="room-row"
                              onClick={() => pick(outside, i)}
                            >
                              <ItemPhoto item={i} />
                              <div>
                                <strong>{i.name}</strong>
                                <small>{sizeLabel(i, true)}</small>
                              </div>
                              {i.locked ? <Lock /> : <ArrowRight />}
                            </button>
                          ))}
                        </>
                      )}
                      {!room.items.length &&
                        !linked.length &&
                        !outside.items.length && (
                          <div className="empty">
                            <Boxes />
                            Bu oda boş.
                            <button
                              className="outline"
                              onClick={() => go("Mobilya")}
                            >
                              Mobilya ekle
                            </button>
                          </div>
                        )}
                    </>
                  )}
                </div>
              )}
            </>
          )}
        </aside>
        <Workspace
          outside={outside}
          radius={radius}
          park={park}
          tray={{
            items: p.staged ?? [],
            open: menu === "staging",
            toggle: (v) => choose(v ? "staging" : null),
            restore,
            add: (kind) => park(sized(kind, room)),
            remove: (i) => {
              if (
                commit({
                  ...p,
                  staged: p.staged?.filter((a) => a.id !== i.id),
                }) &&
                draft?.i.id === i.id
              )
                cancel();
            },
          }}
          rooms={p.rooms}
          wallView={wallView}
          room={room}
          all={all}
          plan={plan}
          sel={sel}
          draft={draft}
          tool={tool}
          setTool={setTool}
          changePlan={changePlan}
          pick={pick}
          move={move}
          moveRoom={replace}
          onOpen={switchRoom}
          fail={fail}
          exportRef={exp}
          reopen={() => show(true)}
          invalid={!!invalid.length}
          onComplete={apply}
          onCancel={back}
          onPreview={setPreview}
        >
          <div className="menu-root room-choice">
            <button
              className="float room-button"
              onClick={() => toggleMenu("rooms")}
              aria-label="Oda seç"
            >
              {all ? <House /> : <LayoutGrid />}
              <strong>{all ? "Tüm ev" : room.name}</strong>
              <span>
                {fmt(
                  (all
                    ? p.rooms.reduce((a, r) => a + area(r.points), 0)
                    : area(room.points)) / 1e4,
                )}{" "}
                m²
              </span>
              <ChevronDown />
            </button>
            {menu === "rooms" && (
              <div className="popup">
                <button onClick={() => switchRoom()}>
                  <House />
                  Tüm ev{all && <Check />}
                </button>
                {p.rooms.map((r) => (
                  <button key={r.id} onClick={() => switchRoom(r)}>
                    <LayoutGrid />
                    <span>{r.name}</span>
                    <small>{fmt(area(r.points) / 1e4)} m²</small>
                    {r.id === room.id && !all && <Check />}
                  </button>
                ))}
                <hr />
                {roomActions && (
                  <button onClick={roomActions.edit}>
                    <PencilRuler />
                    Odayı düzenle
                  </button>
                )}
                <button
                  disabled={p.rooms.length >= projectLimits.rooms}
                  onClick={addRoom}
                >
                  <Plus />
                  Oda ekle
                </button>
              </div>
            )}
          </div>
          {toast && (
            <button role="status" className="toast" onClick={() => say("")}>
              {toast}
            </button>
          )}
        </Workspace>
      </main>
      {edit && (
        <RoomEditor
          room={edit}
          neighbors={p.rooms}
          onClose={() => editor(undefined)}
          onSave={saveDrawing}
        />
      )}
      {modal === "wall" && (
        <WallDetail
          room={room}
          rooms={p.rooms}
          onSave={(next, az) => {
            const error = roomError(next, p.rooms);
            if (error) return error;
            if (!replace(next))
              return "Duvar detayı kaydedilemedi. Ölçüleri kontrol edin.";
            switchRoom(next);
            frameWall({ az, room: next });
            return null;
          }}
          onClose={() => dialog(null)}
        />
      )}
      {modal === "new" && (
        <BlankProject
          close={() => dialog(null)}
          create={(next) => project(uniqueName(next), uid(), true)}
        />
      )}
      {modal === "rename" && (
        <Dialog title="Proje adı" close={() => dialog(null)}>
          <form
            onSubmit={(e) => {
              e.preventDefault();
              const name = String(
                new FormData(e.currentTarget).get("name"),
              ).trim();
              if (name && commit({ ...p, name })) dialog(null);
            }}
          >
            <input
              name="name"
              aria-label="Proje adı"
              className="plain"
              defaultValue={p.name}
              required
              maxLength={80}
              autoFocus
            />
            <button className="primary wide">
              <Check />
              Kaydet
            </button>
          </form>
        </Dialog>
      )}
      {modal === "remove" && (
        <Dialog title="Odayı sil" close={() => dialog(null)}>
          <p>
            {room.name} ve içindeki {room.items.length} eşya silinsin mi?
          </p>
          <div className="dialog-actions row">
            <button className="outline" onClick={() => dialog(null)}>
              Vazgeç
            </button>
            <button
              className="primary"
              onClick={() => {
                const rooms = p.rooms.filter((r) => r.id !== room.id);
                commit({ ...p, rooms });
                switchRoom(rooms[0]);
                dialog(null);
              }}
            >
              <Trash2 />
              Odayı sil
            </button>
          </div>
        </Dialog>
      )}
      {modal === "help" && (
        <Dialog title="Forniture 3D ile ilk adımlar" close={() => dialog(null)}>
          <div className="how">
            <p>
              <b>1. Planınızı çizin</b>İlk köşeyi seçip duvarları çizin. Odayı
              kapatın, “Kapı ekle” ile duvarı seçin ve “Oda ekle” ile aynı
              planda devam edin. Yanlış çizgiyi seçip çöp kutusuna basın. Seçim
              yoksa son çizgi silinir. Kapıyı değiştirmek veya silmek için
              açılma yayına dokunun ya da “Kapıyı düzenle” listesini açın.
              Mevcut bir odayı değiştirmek için Odalar listesinden odayı seçip
              “Odayı düzenle”ye basın. Kiriş eklemek için “Kiriş ve duvar
              detayı”nı açın. Planda bir duvar seçip tavandan sarkan kiriş,
              girinti veya çıkıntı ekleyin.
            </p>
            <p>
              <b>2. Eşyaları yerleştirin</b>Bir karta tıklayıp ölçüleri girin ve
              Yerleştir’i seçin. Fareyle kartı doğrudan odaya
              sürükleyebilirsiniz. Telefonda karta dokunup “Planda taşı”yı
              seçin. Eşyayı sürükleyin ve onay işaretine dokunun. Seçili eşyanın
              kenarından tek ölçüyü, köşedeki kareden iki ölçüyü değiştirin.
              Döndürmek için fareyi karenin hemen dışına götürüp kavisli ok
              göründüğünde sürükleyin. Shift ile 15° adımlarla döndürün. Kırmızı
              taban bir çakışmayı veya taşmayı gösterir. Tekrar sürükleyip
              yeşile döndüğünde onaylayın. Halı üstüne mobilya koyabilirsiniz.
              Mıknatıs açıkken yakın kenarlar ve uçlar 1 mm aralıkla hizalanır.
              Serbest taşımak için mıknatısı kapatın veya Alt (Option) tuşunu
              basılı tutun. Masa takımlarında tabla ölçüsünü veya sandalyelerle
              toplam ölçüyü girebilirsiniz. Yuvarlak masada tablanın yarıçapını
              ya da çapını girin. Sandalyeler de orantılı olarak büyür.
            </p>
            <p>
              <b>3. Deneyin ve saklayın</b>“Renk ve doku” sekmesinden bir parça
              seçin. Eşyayı görünür tutmak için planın tamamen dışına sürükleyin
              veya “Kenara al”a basın. Oda değiştirdiğinizde de planın yanında
              bekler. Geri sürükleyin veya “Odaya al”ı seçip yerini onaylayın.
              Eşyayı sağ alttaki kutuda saklamak için “Çalışma alanına al”ı
              kullanın.
            </p>
            <p>
              <b>4. Görüş açısını değiştirin</b>Boş alanda sürükleyin veya alt
              köşedeki okları kullanın. İki parmakla yakınlaştırın. Pusula tam
              üstten görünümü açar. Oda menüsünden tüm eve geçin. Planda bir
              odaya çift dokunarak onu tek başına açabilirsiniz.
            </p>
            <p>
              <b>Kısayollar</b>V seçer, H kaydırır, O döndürür, M mesafe ölçer.
              Seçilen eşyayı R ile çevirin. Ok tuşları 1 cm, Shift ile 10 cm
              taşır. Delete siler. Esc çıkış yapar.
            </p>
            <p>
              Projeniz bu tarayıcıya kaydedilir. Başka bir cihaza taşımak için
              JSON dosyasını dışa aktarın.
            </p>
          </div>
          <button className="primary wide" onClick={() => dialog(null)}>
            Anladım
          </button>
        </Dialog>
      )}
    </div>
  );
}
createRoot(document.getElementById("root")!).render(<Forniture3D />);
