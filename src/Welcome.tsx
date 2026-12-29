import { useLayoutEffect, useRef, useState } from "react";
import {
  ArrowRight,
  Box,
  LayoutGrid,
  FolderOpen,
  Rotate3D,
  Upload,
} from "lucide-react";
import { logo } from "./assets";
import { sample, uid } from "./catalog";
import { Dialog } from "./common";
import { files, load } from "./storage";
import { parseProject, projectLimits } from "./validation";
import type { Project } from "./types";
import { Studio, home } from "./studio";
import "./welcome.css";

function Demo() {
  const canvas = useRef<HTMLCanvasElement>(null),
    surface = useRef<HTMLCanvasElement>(null);
  const [supported, setSupported] = useState(true);
  useLayoutEffect(() => {
    const el = surface.current!,
      studio = new Studio(canvas.current!, el);
    // A transient scene, with no project state or furniture controls.
    const room = sample().rooms[0],
      view = { ...home, az: 32, elev: 33 };
    let frame = 0;
    const paint = () => {
      frame = 0;
      studio.draw({
        rooms: [room],
        plan: !studio.gl,
        all: false,
        focus: room.id,
        showWalls: true,
        measures: false,
        view,
        ruler: [],
        compactPreview: true,
      });
    };
    setSupported(!!studio.gl);
    studio.resize();
    paint();
    const resize = new ResizeObserver(() => studio.resize());
    resize.observe(el.parentElement!);
    let start:
      | { id: number; x: number; y: number; az: number; elev: number }
      | undefined;
    const rotate = (az: number, elev: number) => {
      if (!studio.gl) return;
      view.az = az % 360;
      view.elev = Math.max(13, Math.min(82, elev));
      el.setAttribute(
        "aria-valuenow",
        String((Math.round(view.az) + 360) % 360),
      );
      if (!frame) frame = requestAnimationFrame(paint);
    };
    const down = (e: PointerEvent) => {
      if (!e.isPrimary || e.button !== 0) return;
      el.setPointerCapture(e.pointerId);
      start = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        az: view.az,
        elev: view.elev,
      };
    };
    const drag = (e: PointerEvent) => {
      if (start?.id === e.pointerId)
        rotate(
          start.az + (start.x - e.clientX) * 0.56,
          start.elev + (e.clientY - start.y) * 0.31,
        );
    };
    const reset = () => rotate(32, 33);
    const key = (e: KeyboardEvent) => {
      if (e.key === "Home") return reset();
      if (!e.key.startsWith("Arrow")) return;
      e.preventDefault();
      rotate(
        view.az +
          (e.key === "ArrowLeft" ? -15 : e.key === "ArrowRight" ? 15 : 0),
        view.elev + (e.key === "ArrowUp" ? 7 : e.key === "ArrowDown" ? -7 : 0),
      );
    };
    const release = () => {
      start = undefined;
    };
    el.addEventListener("pointerdown", down);
    el.addEventListener("pointermove", drag);
    el.addEventListener("lostpointercapture", release);
    el.addEventListener("dblclick", reset);
    el.addEventListener("keydown", key);
    return () => {
      cancelAnimationFrame(frame);
      resize.disconnect();
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", drag);
      el.removeEventListener("lostpointercapture", release);
      el.removeEventListener("dblclick", reset);
      el.removeEventListener("keydown", key);
      studio.dispose();
    };
  }, []);
  return (
    <figure className="welcome-demo">
      <div className="demo-stage">
        <canvas ref={canvas} aria-hidden="true" />
        <canvas
          ref={surface}
          role={supported ? "slider" : "img"}
          aria-label={supported ? "Örnek salonu döndür" : "Örnek salon planı"}
          aria-valuemin={0}
          aria-valuemax={359}
          aria-valuenow={32}
          tabIndex={supported ? 0 : -1}
        />
      </div>
      <figcaption>
        {supported ? (
          <>
            <Rotate3D /> Döndürmek için sürükle
          </>
        ) : (
          "3B önizleme için WebGL 2 gerekir."
        )}
      </figcaption>
    </figure>
  );
}

interface WelcomeProps {
  apartment: () => void;
  start: () => void;
  open: (project: Project, id: string, fresh?: boolean) => void;
}
export default function Welcome({ start, open, apartment }: WelcomeProps) {
  const [library, show] = useState(false),
    [message, error] = useState("");
  const picker = useRef<HTMLInputElement>(null);
  const projects = library ? files() : [];
  const close = () => {
    show(false);
    error("");
  };
  const read = async (file: File) => {
    try {
      if (file.size > projectLimits.bytes)
        throw new Error("Proje dosyası 5 MB sınırını aşıyor.");
      const imported = parseProject(await file.text());
      open(imported, uid(), imported.rooms.length > 1);
    } catch (e) {
      error((e as Error).message);
    }
  };
  return (
    <div className="welcome">
      <header className="intro-header">
        <div className="brand">
          <img src={logo} alt="" />
          <span>Forniture 3D</span>
        </div>
        <button className="outline intro-open" onClick={() => show(true)}>
          <FolderOpen />
          Proje aç
        </button>
      </header>
      <div className="welcome-content">
        <section className="welcome-intro">
          <h1>
            Forniture 3D’ye
            <br />
            hoş geldin<span>.</span>
          </h1>
          <p>
            Odalarını gerçek ölçüleriyle çiz, eşyalarını yerleştir ve evini üç
            boyutta keşfet.
          </p>
          <button className="primary intro-create" onClick={start}>
            Projeni oluştur
            <ArrowRight />
          </button>
        </section>
        <Demo />
      </div>
      {library && (
        <Dialog title="Proje aç" close={close}>
          {projects.length > 0 && (
            <>
              <p className="description">Bu tarayıcıdaki projeler</p>
              <div className="saved-list">
                {projects.map((project, i) => (
                  <button
                    className="room-row"
                    key={project.id}
                    onClick={() => {
                      try {
                        open(load(project.id), project.id);
                      } catch (e) {
                        error((e as Error).message);
                      }
                    }}
                  >
                    <FolderOpen />
                    <div>
                      <strong>{project.name}</strong>
                      <small>
                        {project.n} oda
                        {projects.some(
                          (p, j) => j !== i && p.name === project.name,
                        ) && " · " + project.id.slice(-4)}
                      </small>
                    </div>
                    <ArrowRight />
                  </button>
                ))}
              </div>
            </>
          )}
          <input
            hidden
            type="file"
            ref={picker}
            accept=".json,application/json"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) void read(f);
              e.target.value = "";
            }}
          />
          <button
            className="outline wide"
            onClick={() => picker.current?.click()}
          >
            <Upload />
            Dosyadan aç
          </button>
          <button
            className="outline wide"
            onClick={() => open(sample(), uid())}
          >
            <Box />
            Örnek evi aç
          </button>
          <button className="outline wide" onClick={apartment}>
            <LayoutGrid />
            110 m² · 3+1 daire
          </button>
          {message && (
            <p role="alert" className="error">
              {message}
            </p>
          )}
        </Dialog>
      )}
    </div>
  );
}
