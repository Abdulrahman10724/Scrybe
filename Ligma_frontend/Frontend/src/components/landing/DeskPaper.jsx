import { fitNoteFontSize } from "@/lib/canvas/note-paper";
import { MAX_NOTE_LENGTH } from "@/lib/landing/desk";

const DRAG_START = 5;

// Follows the pointer on the window, so a quick pull cannot outrun the note.
function followDrag(down, onDrag) {
  let isMoving = false;
  const report = (event, isDone) => onDrag(event.clientX - down.clientX, event.clientY - down.clientY, isDone);
  const move = (event) => {
    if (event.pointerId !== down.pointerId) return;
    if (!isMoving) {
      if (Math.hypot(event.clientX - down.clientX, event.clientY - down.clientY) < DRAG_START) return;
      isMoving = true;
      document.activeElement?.blur();
      window.getSelection()?.removeAllRanges();
    }
    report(event, false);
  };
  const stop = (event) => {
    if (event.pointerId !== down.pointerId) return;
    window.removeEventListener("pointermove", move);
    window.removeEventListener("pointerup", stop);
    window.removeEventListener("pointercancel", stop);
    if (isMoving) report(event, true);
  };
  window.addEventListener("pointermove", move);
  window.addEventListener("pointerup", stop);
  window.addEventListener("pointercancel", stop);
}

// One sticky note of the landing page. It can be written on and dragged; a
// press that hardly moves is a click, so writing still works.
export function DeskPaper({ item, label, placeholder, onWrite, onMove, onBlocked, className = "", style, ...props }) {
  const fontSize = fitNoteFontSize(item.text || placeholder, item.width, item.height) + (item.width > 190 ? 3 : 0);

  const handlePointerDown = (event) => {
    if (event.button !== 0) return;
    onBlocked?.();
    if (onMove) followDrag(event, (dx, dy, isDone) => onMove({ id: item.id, dx, dy, isDone }));
  };

  return (
    <div
      className={`desk-paper ${onMove ? "is-movable" : ""} ${className}`}
      style={{ width: item.width, height: item.height, backgroundColor: item.fill, rotate: `${item.tilt ?? 0}deg`, fontSize, ...style }}
      onPointerDown={handlePointerDown}
      {...props}
    >
      {onWrite ? (
        <textarea
          value={item.text}
          onChange={(event) => onWrite(event.target.value)}
          aria-label={label}
          placeholder={placeholder}
          maxLength={MAX_NOTE_LENGTH}
          spellCheck={false}
        />
      ) : (
        <p>{item.text}</p>
      )}
    </div>
  );
}
