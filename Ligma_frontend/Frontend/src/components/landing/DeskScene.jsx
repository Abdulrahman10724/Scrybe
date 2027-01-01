import { useId, useRef, useState } from "react";

import { INKS, MY_NOTE_ID, toShape } from "@/lib/landing/desk";
import { DeskPaper } from "./DeskPaper";

const SHAPE_TOOLS = new Set(["circle", "rectangle", "arrow"]);
const NEW_NOTE = { kind: "note", width: 176, height: 144, fill: "#C9E59B", tilt: 1, text: "" };

function DeskShape({ shape, size, markerId, ...props }) {
  const x = shape.fx * size.width;
  const y = shape.fy * size.height;
  const common = { stroke: INKS[shape.by], fill: "none", strokeWidth: 3.5, strokeLinecap: "round", strokeLinejoin: "round", pathLength: 1, ...props };
  if (shape.kind === "circle") return <ellipse cx={x} cy={y} rx={shape.dx / 2} ry={shape.dy / 2} {...common} />;
  if (shape.kind === "rectangle") {
    return <rect x={x - shape.dx / 2} y={y - shape.dy / 2} width={shape.dx} height={shape.dy} rx="3" {...common} />;
  }
  return <path d={`M${x - shape.dx / 2} ${y - shape.dy / 2}L${x + shape.dx / 2} ${y + shape.dy / 2}`} markerEnd={`url(#${markerId})`} {...common} />;
}

// Notes and shapes on a piece of mat. With `act` a visitor can write, drag
// and draw on it; without, it is a picture of the mat at one moment.
export function DeskScene({ items, size, tool = "select", act, onToolDone, className = "", children }) {
  const markerId = useId();
  const rootRef = useRef(null);
  const drawStart = useRef(null);
  const [draft, setDraft] = useState(null);
  const [drag, setDrag] = useState(null);
  const isDrawing = SHAPE_TOOLS.has(tool);

  const toPoint = (event) => {
    const box = rootRef.current.getBoundingClientRect();
    return { x: event.clientX - box.left, y: event.clientY - box.top };
  };
  const handleDown = (event) => {
    if (!act || event.target !== event.currentTarget || event.button !== 0) return;
    if (tool === "note") {
      event.preventDefault();
      const point = toPoint(event);
      act({ type: "add", item: { ...NEW_NOTE, fx: point.x / size.width, fy: point.y / size.height } });
      onToolDone();
      // The new note is the last one on the mat; write on it right away.
      requestAnimationFrame(() => [...rootRef.current.querySelectorAll("textarea")].at(-1)?.focus());
    } else if (isDrawing) {
      event.preventDefault();
      event.currentTarget.setPointerCapture(event.pointerId);
      drawStart.current = toPoint(event);
    }
  };
  const handleMove = (event) => {
    if (drawStart.current) setDraft(toShape(tool, drawStart.current, toPoint(event), size));
  };
  const handleUp = (event) => {
    if (!drawStart.current) return;
    const shape = toShape(tool, drawStart.current, toPoint(event), size);
    drawStart.current = null;
    setDraft(null);
    if (shape) {
      act({ type: "add", item: shape });
      onToolDone();
    }
  };
  const moveNote = ({ id, dx, dy, isDone }) => {
    const item = items.find((entry) => entry.id === id);
    const inside = (value) => Math.min(0.97, Math.max(0.03, value));
    const fx = inside(item.fx + dx / size.width);
    const fy = inside(item.fy + dy / size.height);
    setDrag(isDone ? null : { id, fx, fy });
    if (isDone) act({ type: "move", id, fx, fy });
  };

  const shapes = items.filter(({ kind }) => kind !== "note");
  const notes = items.filter(({ kind }) => kind === "note");
  return (
    <div
      ref={rootRef}
      className={`desk-scene ${act ? "is-live" : ""} ${tool !== "select" ? "is-placing" : ""} ${className}`}
      onPointerDown={handleDown}
      onPointerMove={handleMove}
      onPointerUp={handleUp}
      onPointerCancel={handleUp}
    >
      <svg className="desk-shapes" aria-hidden="true">
        <defs>
          <marker id={markerId} viewBox="0 0 12 12" refX="9" refY="6" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
            <path d="M2 2L10 6L2 10" fill="none" stroke="context-stroke" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          </marker>
        </defs>
        {shapes.map((shape) => <DeskShape key={shape.id} shape={shape} size={size} markerId={markerId} />)}
        {draft && <DeskShape shape={{ ...draft, by: "You" }} size={size} markerId={markerId} strokeDasharray="0.02 0.02" />}
      </svg>
      {notes.map((item) => {
        const spot = drag?.id === item.id ? drag : item;
        const isMine = item.id === MY_NOTE_ID;
        const canWrite = act && item.by === "You";
        return (
          <DeskPaper
            key={item.id}
            item={item}
            label={isMine ? "Your note" : "Another note of yours"}
            placeholder={isMine ? "Write anything…" : "Write…"}
            className={`${isMine ? "is-mine" : ""} ${drag?.id === item.id ? "is-lifted" : ""}`}
            style={{ left: spot.fx * size.width - item.width / 2, top: spot.fy * size.height - item.height / 2 }}
            onWrite={canWrite ? (text) => act({ type: "write", id: item.id, text }) : undefined}
            onMove={act ? moveNote : undefined}
            {...(isMine && act ? { "data-note-slot": "", "data-tilt": item.tilt } : {})}
          />
        );
      })}
      {children}
    </div>
  );
}
