import { memo } from "react";
import { inkOnMat } from "@/lib/canvas/ink";
import { hexToRgba } from "@/lib/presence-zone.utils";

// The coloured area of a zone. It sits behind the notes and takes no clicks;
// PresenceZoneCard draws the label and handles on top.
function PresenceZoneArea({ zone, screenStyle }) {
  const color = inkOnMat(zone.color);
  return (
    <div
      className="absolute rounded-[4px] border-2 border-dashed"
      style={{ ...screenStyle, borderColor: color, backgroundColor: hexToRgba(color, 0.13) }}
    >
      {zone.description && (
        <p className="line-clamp-2 max-w-prose px-3 pt-6 text-sm text-[color:var(--mat-ink)]">{zone.description}</p>
      )}
    </div>
  );
}

export default memo(PresenceZoneArea);
