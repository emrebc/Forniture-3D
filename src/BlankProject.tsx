import { useState } from "react";
import { blankRoom } from "./catalog";
import type { Project, Room } from "./types";
import { bounds } from "./geometry";
import { NewProject } from "./panels";
import RoomEditor from "./RoomEditor";

export default function BlankProject({
  close,
  create,
}: {
  close: () => void;
  create: (p: Project) => void;
}) {
  const [room] = useState<Room>(() => ({ ...blankRoom("Salon"), points: [] }));
  const [batch, setBatch] = useState(false);
  const [firstName, setFirst] = useState(room.name);
  const [name, rename] = useState("");
  const submit = (r: Room) => {
    // Make the upper-left extent of the very first sketch the local origin.
    const { minX, minY } = bounds(r.points);
    const points = r.points.map((p) => ({ x: p.x - minX, y: p.y - minY }));
    create({ name: name.trim() || "Yeni evim", rooms: [{ ...r, points }] });
    return null;
  };
  return (
    <>
      <RoomEditor
        room={room}
        onClose={close}
        onSave={submit}
        setup={{
          name,
          rename,
          openBatch: (s) => {
            setFirst(s);
            setBatch(true);
          },
        }}
      />
      {batch && (
        <NewProject
          close={() => setBatch(false)}
          create={create}
          initialName={name}
          firstName={firstName}
        />
      )}
    </>
  );
}
