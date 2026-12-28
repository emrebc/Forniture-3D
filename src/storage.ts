import type { Project } from "./types";
import { parseProject } from "./validation";
const prefix = "forma.project.",
  activeKey = "forma.active";
export function load(id: string) {
  const data = localStorage.getItem(prefix + id);
  if (!data) throw Error("Proje bulunamadı.");
  return parseProject(data);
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
  try {
    const id = localStorage.getItem(activeKey);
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
    const raw = localStorage.getItem("forma.view." + id);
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
      "forma.view." + id,
      JSON.stringify({ plan, all, focus }),
    );
  } catch {}
}
