import type { Project } from "./types";
import { parseProject } from "./validation";
const namespace = "forniture-3d.",
  legacy = "forma.";

// Read existing plans in place. New saves take precedence over older copies.
function read(key: string) {
  return (
    localStorage.getItem(namespace + key) ?? localStorage.getItem(legacy + key)
  );
}
export function hasProject(id: string) {
  return read("project." + id) !== null;
}
export function load(id: string) {
  const data = read("project." + id);
  if (!data) throw Error("Proje bulunamadı.");
  return parseProject(data);
}
export function save(id: string, p: Project) {
  localStorage.setItem(namespace + "project." + id, JSON.stringify(p));
  localStorage.setItem(namespace + "active", id);
}
export function files() {
  const all: { id: string; name: string; n: number }[] = [];
  try {
    const ids = new Set<string>();
    for (const key of Object.keys(localStorage)) {
      for (const prefix of [namespace + "project.", legacy + "project."]) {
        if (key.startsWith(prefix)) ids.add(key.slice(prefix.length));
      }
    }
    for (const id of ids) {
      try {
        const p = load(id);
        all.push({ id, name: p.name, n: p.rooms.length });
      } catch {}
    }
  } catch {}
  try {
    const id = read("active");
    all.sort((a, b) => Number(b.id === id) - Number(a.id === id));
  } catch {}
  return all;
}
export function download(filename: string, url: string) {
  const a = document.createElement("a");
  a.download = filename;
  a.href = url;
  a.click();
  if (url.startsWith("blob:")) setTimeout(() => URL.revokeObjectURL(url), 2000);
}

export function recallView(id: string, project: Project, fresh = false) {
  const fallback = {
    plan: fresh,
    all: fresh && project.rooms.length > 1,
    focus: project.rooms[0].id,
  };
  try {
    const raw = read("view." + id);
    if (raw && !fresh) {
      const { plan, all, focus } = JSON.parse(raw);
      if (
        typeof plan === "boolean" &&
        typeof all === "boolean" &&
        project.rooms.some((r) => r.id === focus)
      )
        return { plan, all, focus: focus as string };
    }
  } catch {}
  return fallback;
}
export function rememberView(
  id: string,
  plan: boolean,
  all: boolean,
  focus: string,
) {
  try {
    localStorage.setItem(
      namespace + "view." + id,
      JSON.stringify({ plan, all, focus }),
    );
  } catch {}
}
