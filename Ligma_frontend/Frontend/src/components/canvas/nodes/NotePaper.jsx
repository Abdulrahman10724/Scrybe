import { forwardRef, useCallback } from "react";
import { Shape } from "react-konva";
import { drawNotePaper, getPaperFill } from "../../../lib/canvas/note-paper";

// The sheet of a sticky note, drawn in one shape (shadow included). Its
// bounds are the sheet only, so the resize box ignores the shadow.
const NotePaper = forwardRef(function NotePaper({ width, height, fill, ...rest }, ref) {
  const paperFill = getPaperFill(fill);
  const draw = useCallback(
    (context, shape) => {
      drawNotePaper(context, shape.width(), shape.height(), paperFill, shape.getAttr("lift") || 0);
      if (shape.hasStroke()) {
        context.beginPath();
        context.rect(0, 0, shape.width(), shape.height());
        context.closePath();
        context.strokeShape(shape);
      }
    },
    [paperFill],
  );
  const hit = useCallback((context, shape) => {
    context.beginPath();
    context.rect(0, 0, shape.width(), shape.height());
    context.closePath();
    context.fillShape(shape);
  }, []);

  return (
    <Shape ref={ref} width={width} height={height} sceneFunc={draw} hitFunc={hit} fill={paperFill} perfectDrawEnabled={false} {...rest} />
  );
});

export default NotePaper;
