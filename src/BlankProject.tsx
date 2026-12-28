import { useState } from "react";
import { nextRoom } from "./planSketch";
import type { Project, Room } from "./types";
import { parseProject } from "./validation";
import RoomEditor from "./RoomEditor";

export default function BlankProject({
  close,
  create,
}: {
  close: () => void;
  create: (p: Project) => void;
}) {
  const [room] = useState(() => nextRoom([]));
  const [name, rename] = useState("");
  function submit(rooms: Room[]) {
    try {
      const project = parseProject(
        JSON.stringify({ name: name.trim() || "Yeni evim", rooms }),
      );
      create(project);
      return null;
    } catch (e) {
      return (e as Error).message;
    }
  }
  return (
    <RoomEditor
      room={room}
      onClose={close}
      onSave={submit}
      setup={{ name, rename }}
    />
  );
}
