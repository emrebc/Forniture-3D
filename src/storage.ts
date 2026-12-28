import { sample, uid } from "./catalog";
import type { Project } from "./types";
import { parseProject } from "./validation";
const prefix = "forma.project.",
  activeKey = "forma.active";
export function load(id: string) {
  const data = localStorage.getItem(prefix + id);
  if (!data) throw Error("Proje bulunamadı.");
  return parseProject(data);
}
export function current() {
  try {
    const id = localStorage.getItem(activeKey);
    if (id) return { id, project: load(id) };
  } catch {}
  return { id: uid(), project: sample() };
}
export function save(id: string, p: Project) {
  localStorage.setItem(prefix + id, JSON.stringify(p));
  localStorage.setItem(activeKey, id);
}
export function files() {
  const all: { id: string; name: string; n: number }[] = [];
  try {
    for (const k of Object.keys(localStorage)) {
      if (k.startsWith(prefix))
        try {
          const id = k.slice(prefix.length),
            p = load(id);
          all.push({ id, name: p.name, n: p.rooms.length });
        } catch {}
    }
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
