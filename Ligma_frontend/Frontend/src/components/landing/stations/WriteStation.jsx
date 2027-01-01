import { useLayoutEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { motion } from "motion/react";

import { loadRegisterPage } from "@/routes/lazyPages";
import { DeskScene } from "../DeskScene";
import { PersonCursor } from "../PersonCursor";
import { ToolTray } from "../ToolTray";

const TOOL_HINTS = {
  note: "Click the mat to lay a note down",
  rectangle: "Drag on the mat to draw a rectangle",
  circle: "Drag on the mat to draw a circle",
  arrow: "Drag on the mat to draw an arrow",
};
const LINES = [["Write", "a", "note."], ["It", "knows", "where"], ["to", "go."]];

// Each word is a piece of paper that can be picked up and put elsewhere.
function PaperWord({ word, index, canDrag }) {
  const isNote = word === "note.";
  return (
    <motion.span
      className={`paper-word ${isNote ? "is-note" : ""}`}
      style={{ "--i": index }}
      drag={canDrag}
      dragMomentum={false}
      whileDrag={{ scale: 1.06, rotate: -3, zIndex: 5 }}
    >
      <span>{isNote ? "note" : word}</span>
    </motion.span>
  );
}

export function WriteStation({ desk, act, canDragWords, layout, onSceneSize }) {
  const sceneBox = useRef(null);
  const [size, setSize] = useState({ width: 0, height: 0 });
  const [tool, setTool] = useState("select");

  useLayoutEffect(() => {
    const box = sceneBox.current;
    const measure = () => {
      const next = { width: box.clientWidth, height: box.clientHeight };
      setSize(next);
      onSceneSize(next);
    };
    measure();
    const observer = new ResizeObserver(measure);
    observer.observe(box);
    return () => observer.disconnect();
  }, [onSceneSize]);

  const pickTool = (id, event) => {
    // From the keyboard there is no place to click, so the note lies down by itself.
    if (id === "note" && event.detail === 0) {
      act({ type: "add", item: { kind: "note", width: 176, height: 144, fill: "#C9E59B", tilt: 1, text: "", fx: 0.6, fy: 0.78 } });
      requestAnimationFrame(() => [...sceneBox.current.querySelectorAll("textarea")].at(-1)?.focus());
      return;
    }
    setTool(id);
  };

  let wordIndex = 0;
  return (
    <>
      <div className="write-copy">
        <h1 aria-label="Write a note. It knows where to go.">
          {LINES.map((words) => (
            <span key={words[0]} className="paper-line" aria-hidden="true">
              {words.map((word) => <PaperWord key={word} word={word} index={wordIndex++} canDrag={canDragWords} />)}
            </span>
          ))}
        </h1>
        <p className="lead">
          Scrybe is a shared mat for your team. What you write on it turns into tasks, decisions and open questions by itself.
        </p>
        <div className="flex flex-wrap items-center gap-x-5 gap-y-3">
          <Link to="/register" className="big-tab" onPointerEnter={loadRegisterPage} onFocus={loadRegisterPage}>Start free</Link>
          <p className="text-[15px]">Or write on the yellow note and scroll</p>
        </div>
      </div>

      <div className="write-mat" ref={sceneBox}>
        {size.width > 0 && (
          <DeskScene items={desk.items} size={size} tool={tool} act={act} onToolDone={() => setTool("select")} className="is-arriving">
            <PersonCursor name="Ayesha" className="arrive-ayesha" />
          </DeskScene>
        )}
      </div>

      <div className="write-tools">
        <p role="status" className="tool-hint">{TOOL_HINTS[tool] || ""}</p>
        <ToolTray tool={tool} onPick={pickTool} onReset={() => { setTool("select"); act({ type: "reset", layout }); }} />
      </div>
    </>
  );
}
