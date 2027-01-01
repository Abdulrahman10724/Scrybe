import React, { useState } from "react";
import { Palette, X } from "lucide-react";
import ColorSwatchPicker from "./ColorSwatchPicker";
import { INK_COLORS, PAPER_COLORS } from "./canvasColors";

const STROKE_WIDTHS = [
  { value: 1, label: "Thin" },
  { value: 2, label: "Medium" },
  { value: 4, label: "Thick" },
];

const EDGE_OPTIONS = [
  { value: "sharp", label: "Sharp" },
  { value: "round", label: "Round" },
];

const FILLED_SHAPES = new Set(["rectangle", "circle", "diamond", "triangle"]);
const DRAWN_TOOLS = new Set([...FILLED_SHAPES, "arrow", "line"]);

// A few choices side by side, one of them on.
function ChoiceRow({ label, options, value, onChange, renderOption }) {
  return (
    <fieldset>
      <legend className="mb-2 text-sm text-[color:var(--foreground-secondary)]">{label}</legend>
      <div className="flex gap-1.5">
        {options.map((option) => (
          <button
            key={option.value}
            type="button"
            aria-label={option.label}
            aria-pressed={value === option.value}
            onClick={() => onChange(option.value)}
            className={`flex h-9 flex-1 cursor-pointer items-center justify-center rounded-[3px] border text-sm transition-colors ${
              value === option.value
                ? "border-[color:var(--primary)] bg-[color:var(--primary-soft)] text-[color:var(--foreground)]"
                : "border-[color:var(--border)] text-[color:var(--foreground-secondary)] hover:bg-[color:var(--surface-hover)]"
            }`}
          >
            {renderOption ? renderOption(option) : option.label}
          </button>
        ))}
      </div>
    </fieldset>
  );
}

function ToolStylePanel({
  tool,
  strokeColor,
  onStrokeColorChange,
  noteColor,
  onNoteColorChange,
  fillColor,
  onFillColorChange,
  strokeWidth,
  onStrokeWidthChange,
  edges,
  onEdgesChange,
  opacity,
  onOpacityChange,
}) {
  const [mobileOpen, setMobileOpen] = useState(false);
  // A zone gets its name and colour after it is drawn.
  if (!tool || tool === "select" || tool === "zone") return null;

  return (
    <>
      <button
        type="button"
        onClick={() => setMobileOpen((open) => !open)}
        aria-expanded={mobileOpen}
        className="tool-tray absolute bottom-[76px] left-2 z-20 flex h-11 items-center gap-2 px-3 text-sm lg:hidden"
      >
        {mobileOpen ? <X className="h-4 w-4" /> : <Palette className="h-4 w-4" />}
        {mobileOpen ? "Close" : "Colours"}
      </button>

      <div
        className={`paper-sheet sheet-in absolute bottom-[128px] left-2 z-20 max-h-[45%] w-[18.5rem] space-y-5 overflow-y-auto p-4 lg:bottom-auto lg:left-auto lg:right-4 lg:top-4 lg:block lg:max-h-[calc(100%-7rem)] ${
          mobileOpen ? "block" : "hidden"
        }`}
      >
        {tool === "sticky" && (
          <ColorSwatchPicker label="Paper" value={noteColor} onChange={onNoteColorChange} colors={PAPER_COLORS} />
        )}

        {tool !== "sticky" && (
          <ColorSwatchPicker
            label={tool === "text" ? "Text colour" : "Line colour"}
            value={strokeColor}
            onChange={onStrokeColorChange}
            colors={INK_COLORS}
            isInk
          />
        )}

        {FILLED_SHAPES.has(tool) && (
          <ColorSwatchPicker label="Fill" value={fillColor} onChange={onFillColorChange} colors={PAPER_COLORS} allowTransparent />
        )}

        {DRAWN_TOOLS.has(tool) && (
          <ChoiceRow
            label="Line thickness"
            options={STROKE_WIDTHS}
            value={strokeWidth}
            onChange={onStrokeWidthChange}
            renderOption={({ value }) => <span className="w-6 rounded-full bg-current" style={{ height: value }} />}
          />
        )}

        {tool === "rectangle" && (
          <ChoiceRow label="Corners" options={EDGE_OPTIONS} value={edges} onChange={onEdgesChange} />
        )}

        {DRAWN_TOOLS.has(tool) && (
          <label className="block text-sm text-[color:var(--foreground-secondary)]">
            <span className="mb-2 flex justify-between">
              Opacity <span>{Math.round(opacity * 100)}%</span>
            </span>
            <input
              type="range"
              min={0.1}
              max={1}
              step={0.1}
              value={opacity}
              onChange={(event) => onOpacityChange(Number(event.target.value))}
              className="w-full cursor-pointer accent-[color:var(--primary)]"
            />
          </label>
        )}
      </div>
    </>
  );
}

export default React.memo(ToolStylePanel);
