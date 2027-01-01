import React, { useState } from "react";
import { HexColorPicker } from "react-colorful";
import { Check, Plus } from "lucide-react";
import { inkOnMat, isTransparentFill, luminance, parseHex } from "../../lib/canvas/ink";

const HEX_REGEX = /^#([A-Fa-f0-9]{3}|[A-Fa-f0-9]{6})$/;

const isSameColor = (a, b) => String(a).toLowerCase() === String(b).toLowerCase();

function Swatch({ color, label, isActive, onClick, children }) {
  const rgb = parseHex(color);
  const markColor = rgb && luminance(rgb) < 0.3 ? "#ffffff" : "#14211E";
  return (
    <button
      type="button"
      aria-label={label}
      aria-pressed={isActive}
      onClick={onClick}
      className={`relative grid h-8 w-8 cursor-pointer place-items-center overflow-hidden rounded-[3px] border border-black/25 transition-transform hover:-translate-y-0.5 ${
        isActive ? "ring-2 ring-[color:var(--foreground)] ring-offset-2 ring-offset-[color:var(--surface)]" : ""
      }`}
      style={{ backgroundColor: color }}
    >
      {children}
      {isActive && <Check className="relative h-4 w-4" strokeWidth={3} style={{ color: markColor }} />}
    </button>
  );
}

// A row of colours plus a custom one. With `isInk` the swatches show how the
// colour looks on the mat, where dark inks are drawn lighter.
function ColorSwatchPicker({ label, value, onChange, colors, allowTransparent = false, isInk = false }) {
  const [showMore, setShowMore] = useState(false);
  const [hexInput, setHexInput] = useState(null); // text being typed, if any

  const isTransparent = isTransparentFill(value);
  const hexValue = isTransparent ? "" : value;
  const isCustom = !isTransparent && !colors.some((color) => isSameColor(color, value));
  const isInvalid = Boolean(hexInput) && !HEX_REGEX.test(hexInput);
  const shown = (color) => (isInk ? inkOnMat(color) : color);

  const pick = (color) => {
    setHexInput(null);
    onChange(color);
  };

  return (
    <fieldset>
      <legend className="mb-2 text-sm text-[color:var(--foreground-secondary)]">{label}</legend>
      <div className="flex flex-wrap items-center gap-1.5">
        {allowTransparent && (
          <Swatch color="#FFFFFF" label="No fill" isActive={isTransparent} onClick={() => pick("transparent")}>
            <span aria-hidden="true" className="absolute left-1/2 top-[-20%] h-[140%] w-[2px] rotate-45 bg-[#C0321C]" />
          </Swatch>
        )}
        {colors.map((color) => (
          <Swatch key={color} color={shown(color)} label={color} isActive={isSameColor(value, color)} onClick={() => pick(color)} />
        ))}
        {isCustom && hexValue && <Swatch color={shown(hexValue)} label={`Custom, ${hexValue}`} isActive onClick={() => setShowMore(true)} />}
        <button
          type="button"
          aria-label="Another colour"
          aria-expanded={showMore}
          onClick={() => setShowMore((open) => !open)}
          className="grid h-8 w-8 cursor-pointer place-items-center rounded-[3px] border border-dashed border-[color:var(--border-strong)] text-[color:var(--foreground-secondary)] hover:bg-[color:var(--surface-hover)]"
        >
          <Plus className={`h-4 w-4 transition-transform ${showMore ? "rotate-45" : ""}`} />
        </button>
      </div>

      {showMore && (
        <div className="mt-3 space-y-2 [&_.react-colorful]:!h-36 [&_.react-colorful]:!w-full">
          <HexColorPicker color={hexValue || "#ffffff"} onChange={pick} />
          <input
            type="text"
            aria-label={`${label}, hex code`}
            aria-invalid={isInvalid}
            value={hexInput ?? hexValue}
            onChange={(event) => {
              setHexInput(event.target.value);
              if (HEX_REGEX.test(event.target.value)) onChange(event.target.value);
            }}
            placeholder="#FFD84A"
            className="w-full rounded-[3px] border border-[color:var(--border-strong)] bg-[color:var(--surface-raised)] px-2 py-1.5 text-sm"
          />
          {isInvalid && <p className="text-sm text-[color:var(--danger)]">Use a code like #FFD84A</p>}
        </div>
      )}
    </fieldset>
  );
}

export default React.memo(ColorSwatchPicker);
