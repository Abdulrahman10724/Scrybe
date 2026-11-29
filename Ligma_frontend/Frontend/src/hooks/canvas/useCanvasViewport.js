import { useCallback, useEffect, useLayoutEffect, useMemo, useRef } from "react";
import { buildGridLines, getCanvasGridColor } from "../../components/canvas/canvasConfig";
import { useEmitThrottle } from "../useEmitThrottle";

export default function useCanvasViewport(ctx) {
  const {
    emit,
    workspaceId,
    setIsDarkMode,
    containerRef,
    setDimensions,
    dimensions,
    viewport,
    stageRef,
    setViewport,
  } = ctx;

  // Wheel zoom and stage panning write the viewport to a ref and commit it to
  // React state at most once per animation frame, instead of re-rendering
  // the page on every wheel/mousemove event. Konva has already moved the
  // stage by then, so the frame shown is never behind the pointer.
  const viewportRef = useRef(viewport);
  const viewportRafRef = useRef(null);
  useLayoutEffect(() => {
    // Other code (zoom buttons, focus on a node) sets the state directly.
    if (!viewportRafRef.current) viewportRef.current = viewport;
  }, [viewport]);

  const commitViewport = useCallback(
    (patch, { immediate = false } = {}) => {
      viewportRef.current = { ...viewportRef.current, ...patch };
      if (immediate) {
        if (viewportRafRef.current) cancelAnimationFrame(viewportRafRef.current);
        viewportRafRef.current = null;
        setViewport(viewportRef.current);
        return;
      }
      if (viewportRafRef.current) return;
      viewportRafRef.current = requestAnimationFrame(() => {
        viewportRafRef.current = null;
        setViewport(viewportRef.current);
      });
    },
    [setViewport],
  );

  useEffect(
    () => () => {
      if (viewportRafRef.current) cancelAnimationFrame(viewportRafRef.current);
    },
    [],
  );

  // Own cursor: ~30 Hz, latest position wins.
  const cursorEmits = useEmitThrottle(emit, "workspace:cursor");

  const emitCursorPosition = useCallback(
    (point) => {
      if (!workspaceId || !emit || !point) {
        return;
      }

      cursorEmits.push("cursor", {
        workspaceId,
        x: Math.round(point.x),
        y: Math.round(point.y),
      });
    },
    [emit, workspaceId, cursorEmits],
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

    const current = viewportRef.current;
    return {
      x: (pointer.x - current.x) / current.scale,
      y: (pointer.y - current.y) / current.scale,
    };
  }, [stageRef]);


  // Wheel zoom
  const handleWheel = useCallback(
    (e) => {
      e.evt.preventDefault();
      const stage = stageRef.current;
      if (!stage) return;

      const current = viewportRef.current;
      const oldScale = current.scale;
      const pointer = stage.getPointerPosition();

      const mousePointTo = {
        x: (pointer.x - current.x) / oldScale,
        y: (pointer.y - current.y) / oldScale,
      };

      const direction = e.evt.deltaY > 0 ? -1 : 1;
      const factor = 1.06;
      const newScale = Math.max(
        0.1,
        Math.min(5, direction > 0 ? oldScale * factor : oldScale / factor),
      );

      commitViewport({
        scale: newScale,
        x: pointer.x - mousePointTo.x * newScale,
        y: pointer.y - mousePointTo.y * newScale,
      });
    },
    [commitViewport, stageRef],
  );

  return {
    emitCursorPosition,
    commitViewport,
    gridLines,
    gridColor,
    getCanvasPoint,
    handleWheel,
  };
}
