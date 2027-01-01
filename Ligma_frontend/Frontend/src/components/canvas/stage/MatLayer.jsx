import { memo, useCallback } from "react";
import { useTheme } from "next-themes";
import { Layer, Shape } from "react-konva";
import { getGridSteps, MAT_COLORS, MAT_STEP } from "../../../lib/canvas/mat";

const ARC_RADII = [240, 360, 480];
const GUIDE_ANGLES = [30, 45, 60];
const GUIDE_LENGTH = 4000;

function drawGrid(context, step, left, top, right, bottom) {
  context.beginPath();
  for (let x = Math.ceil(left / step) * step; x <= right; x += step) {
    context.moveTo(x, top);
    context.lineTo(x, bottom);
  }
  for (let y = Math.ceil(top / step) * step; y <= bottom; y += step) {
    context.moveTo(left, y);
    context.lineTo(right, y);
  }
  context.stroke();
}

// The printed cutting mat: grid, angle guides and edge rulers. One shape,
// redrawn only when the view moves.
function MatLayer({ viewport, dimensions }) {
  const { resolvedTheme } = useTheme();
  const colors = MAT_COLORS[resolvedTheme === "dark" ? "dark" : "light"];
  const { x: offsetX, y: offsetY, scale } = viewport;
  const { width, height } = dimensions;

  const draw = useCallback(
    (context) => {
      const left = -offsetX / scale;
      const top = -offsetY / scale;
      const right = left + width / scale;
      const bottom = top + height / scale;
      const { fine, bold } = getGridSteps(scale);

      context.lineWidth = 1 / scale;
      if (fine) {
        context.strokeStyle = colors.fine;
        drawGrid(context, fine, left, top, right, bottom);
      }
      context.strokeStyle = colors.bold;
      drawGrid(context, bold, left, top, right, bottom);

      // Angle guides and arcs, printed around the mat's own corner.
      const originX = 0;
      const originY = 600;
      context.beginPath();
      for (const angle of GUIDE_ANGLES) {
        const rad = (angle * Math.PI) / 180;
        context.moveTo(originX, originY);
        context.lineTo(originX + Math.cos(rad) * GUIDE_LENGTH, originY - Math.sin(rad) * GUIDE_LENGTH);
      }
      for (const radius of ARC_RADII) {
        context.moveTo(originX, originY - radius);
        context.arc(originX, originY, radius, -Math.PI / 2, 0);
      }
      context.stroke();

      if (width < 640) return;
      // Rulers stay on the screen edges and count in mat squares.
      const px = 1 / scale;
      context.strokeStyle = colors.print;
      context.fillStyle = colors.print;
      context.font = `${11 * px}px "Familjen Grotesk Variable", sans-serif`;
      const step = fine ?? bold;
      context.beginPath();
      for (let x = Math.ceil(left / step) * step; x <= right; x += step) {
        const isBold = x % bold === 0;
        context.moveTo(x, bottom);
        context.lineTo(x, bottom - (isBold ? 13 : 6) * px);
        if (isBold) context.fillText(String(x / MAT_STEP), x + 4 * px, bottom - 5 * px);
      }
      for (let y = Math.ceil(top / step) * step; y <= bottom; y += step) {
        const isBold = y % bold === 0;
        context.moveTo(left, y);
        context.lineTo(left + (isBold ? 13 : 6) * px, y);
        if (isBold) context.fillText(String(y / MAT_STEP), left + 4 * px, y - 4 * px);
      }
      context.stroke();
    },
    [colors, offsetX, offsetY, scale, width, height],
  );

  return (
    <Layer listening={false}>
      <Shape sceneFunc={draw} listening={false} perfectDrawEnabled={false} />
    </Layer>
  );
}

export default memo(MatLayer);
