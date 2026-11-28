import { useCallback, useEffect, useMemo } from "react";
import { buildGridLines, getCanvasGridColor } from "../../components/canvas/canvasConfig";

export default function useCanvasViewport(ctx) {
  const {
    emit,
    workspaceId,
    cursorEmitRef,
    setIsDarkMode,
    containerRef,
    setDimensions,
    dimensions,
    viewport,
    stageRef,
    setViewport,
  } = ctx;

  const emitCursorPosition = useCallback(
    (point) => {
      if (!workspaceId || !emit || !point) {
        return;
      }

      const now = Date.now();
      if (now - cursorEmitRef.current < 120) {
        return;
      }

      cursorEmitRef.current = now;
      emit("workspace:cursor", {
        workspaceId,
        x: Math.round(point.x),
        y: Math.round(point.y),
      });
    },
    [emit, workspaceId, cursorEmitRef],
  );


  // Detect dark mode
  useEffect(() => {
    const mql = window.matchMedia("(prefers-color-scheme: dark)");
    setIsDarkMode(
      mql.matches || document.documentElement.classList.contains("dark"),
    );
    const handler = (e) => setIsDarkMode(e.matches);
    mql.addEventListener("change", handler);
    return () => mql.removeEventListener("change", handler);
  }, [setIsDarkMode]);


  // Fit stage to container
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;
    const ro = new ResizeObserver(() => {
      setDimensions({ width: el.clientWidth, height: el.clientHeight });
    });
    ro.observe(el);
    setDimensions({ width: el.clientWidth, height: el.clientHeight });
    return () => ro.disconnect();
  }, [containerRef, setDimensions]);

  const gridLines = useMemo(
    () =>
      buildGridLines(
        dimensions.width,
        dimensions.height,
        viewport.scale,
        viewport.x,
        viewport.y,
      ),
    [
      dimensions.width,
      dimensions.height,
      viewport.scale,
      viewport.x,
      viewport.y,
    ],
  );

  // Re-compute from CSS property on each render (reactive to isDarkMode state changes)
  const gridColor = getCanvasGridColor();

  const getCanvasPoint = useCallback(() => {
    const stage = stageRef.current;
    const pointer = stage?.getPointerPosition();
    if (!stage || !pointer) return null;

    return {
      x: (pointer.x - viewport.x) / viewport.scale,
      y: (pointer.y - viewport.y) / viewport.scale,
    };
  }, [viewport, stageRef]);


  // Wheel zoom
  const handleWheel = useCallback(
    (e) => {
      e.evt.preventDefault();
      const stage = stageRef.current;
      if (!stage) return;

      const oldScale = viewport.scale;
      const pointer = stage.getPointerPosition();

      const mousePointTo = {
        x: (pointer.x - viewport.x) / oldScale,
        y: (pointer.y - viewport.y) / oldScale,
      };

      const direction = e.evt.deltaY > 0 ? -1 : 1;
      const factor = 1.06;
      const newScale = Math.max(
        0.1,
        Math.min(5, direction > 0 ? oldScale * factor : oldScale / factor),
      );

      setViewport({
        scale: newScale,
        x: pointer.x - mousePointTo.x * newScale,
        y: pointer.y - mousePointTo.y * newScale,
      });
    },
    [viewport, setViewport, stageRef],
  );

  return {
    emitCursorPosition,
    gridLines,
    gridColor,
    getCanvasPoint,
    handleWheel,
  };
}
