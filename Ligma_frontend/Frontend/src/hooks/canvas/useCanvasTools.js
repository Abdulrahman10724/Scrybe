import { useCallback } from "react";
import { snapArrowVector } from "../../components/canvas/canvasConfig";
import { createCanvasNode } from "../../redux/canvasSlice";
import { toast } from "sonner";

export default function useCanvasTools(ctx) {
  const {
    activeTool,
    canEditCanvas,
    getCanvasPoint,
    editingNodeId,
    setSelectedNodeIds,
    setEditingNodeId,
    setArrowDraft,
    arrowDraftRef,
    emit,
    workspaceId,
    setCreationDraft,
    creationDraftRef,
    handleEditorSave,
    emitCursorPosition,
    isShiftPressed,
    localCursorRafRef,
    setLocalCursor,
    arrowShapeRef,
    stageRef,
    draftEmitTimerRef,
    draftRectRef,
    draftPolygonRef,
    draftTextRectRef,
    draftTextLabelRef,
    draftCircleRef,
    draftLineRef,
    commitCreationDraft,
    buildPresetData,
    dispatch,
    setActiveTool,
    lastTouchRef,
    lastPinchRef,
    setViewport,
  } = ctx;

  const handleStagePointerDown = useCallback(
    async (e) => {
      if (!canEditCanvas) {
        return;
      }

      if (e.target !== e.target.getStage()) {
        return;
      }
      if (editingNodeId) {
        await handleEditorSave();
      }
      const point = getCanvasPoint();
      if (!point) return;

      if (activeTool === "arrow") {
        setSelectedNodeIds([]);
        setEditingNodeId(null);
        setCreationDraft(null);
        creationDraftRef.current = null;
        setArrowDraft({ start: point, end: point });
        arrowDraftRef.current = { start: point, end: point };
        return;
      }

      if (activeTool === "select") {
        setSelectedNodeIds([]);
        setEditingNodeId(null);
        return;
      }

      setSelectedNodeIds([]);
      setEditingNodeId(null);
      setArrowDraft(null);
      arrowDraftRef.current = null;
      emit("canvas:draft", { workspaceId, draft: null });
      setCreationDraft({ tool: activeTool, start: point, current: point });
      creationDraftRef.current = {
        tool: activeTool,
        start: point,
        current: point,
      };
    },
    [activeTool, canEditCanvas, getCanvasPoint, arrowDraftRef, creationDraftRef, setArrowDraft, setCreationDraft, setEditingNodeId, setSelectedNodeIds],
  );

  const handleStagePointerMove = useCallback(() => {
    const point = getCanvasPoint();
    if (!point) return;

    emitCursorPosition(point);

    if (!localCursorRafRef.current) {
      localCursorRafRef.current = requestAnimationFrame(() => {
        localCursorRafRef.current = null;
        setLocalCursor(point);
      });
    }

    const arrowState = arrowDraftRef.current;
    if (arrowState && activeTool === "arrow") {
      const rawDx = point.x - arrowState.start.x;
      const rawDy = point.y - arrowState.start.y;
      const { dx: snappedDx, dy: snappedDy } = snapArrowVector(rawDx, rawDy, isShiftPressed);

      arrowDraftRef.current = {
        start: arrowState.start,
        end: { x: arrowState.start.x + snappedDx, y: arrowState.start.y + snappedDy },
      };
      arrowShapeRef.current?.setAttrs({ points: [0, 0, snappedDx, snappedDy] });
      stageRef.current?.batchDraw();

      if (!draftEmitTimerRef.current) {
        draftEmitTimerRef.current = setTimeout(() => {
          emit("canvas:draft", {
            workspaceId,
            draft: { type: "arrow", start: arrowState.start, end: point },
          });
          draftEmitTimerRef.current = null;
        }, 50);
      }
    }

    const draftState = creationDraftRef.current;
    if (draftState) {
      creationDraftRef.current = { ...draftState, current: point };

      const { tool, start } = draftState;
      const width = Math.max(24, Math.abs(point.x - start.x));
      const height = Math.max(24, Math.abs(point.y - start.y));
      const left = Math.min(start.x, point.x);
      const top = Math.min(start.y, point.y);

      if (tool === "sticky" || tool === "rectangle") {
        draftRectRef.current?.setAttrs({ x: left, y: top, width, height });
      } else if (tool === "diamond" || tool === "triangle") {
        const points =
          tool === "diamond"
            ? [width / 2, 0, width, height / 2, width / 2, height, 0, height / 2]
            : [width / 2, 0, width, height, 0, height];
        draftPolygonRef.current?.setAttrs({ x: left, y: top, points });
      } else if (tool === "text") {
        const boxW = Math.max(width, 180);
        const boxH = Math.max(height, 48);
        draftTextRectRef.current?.setAttrs({ x: left, y: top, width: boxW, height: boxH });
        draftTextLabelRef.current?.setAttrs({
          x: left + 12, y: top + 10, width: boxW - 24, height: boxH - 20,
        });
      } else if (tool === "circle") {
        const radius = Math.max(width, height) / 2;
        draftCircleRef.current?.setAttrs({
          x: left + width / 2, y: top + height / 2, radius,
        });
      } else if (tool === "line") {
        draftLineRef.current?.setAttrs({
          points: [0, 0, point.x - start.x, point.y - start.y],
        });
      }

      stageRef.current?.batchDraw();

      if (!draftEmitTimerRef.current) {
        draftEmitTimerRef.current = setTimeout(() => {
          emit("canvas:draft", { workspaceId, draft: { ...draftState, current: point } });
          draftEmitTimerRef.current = null;
        }, 50);
      }
    }
  }, [activeTool, emitCursorPosition, getCanvasPoint, isShiftPressed, emit, workspaceId, arrowDraftRef, arrowShapeRef, creationDraftRef, draftCircleRef, draftEmitTimerRef, draftLineRef, draftPolygonRef, draftRectRef, draftTextLabelRef, draftTextRectRef, localCursorRafRef, setLocalCursor, stageRef]);

    const handleStagePointerUp = useCallback(async () => {
    if (!canEditCanvas) return;

    const arrowState = arrowDraftRef.current;
    if (arrowState && activeTool === "arrow") {
      const dx = arrowState.end.x - arrowState.start.x;
      const dy = arrowState.end.y - arrowState.start.y;
      if (Math.abs(dx) + Math.abs(dy) < 6) {
        setArrowDraft(null);
        arrowDraftRef.current = null;
        return;
      }

      const payload = {
        type: "arrow",
        x: Math.round(arrowState.start.x),
        y: Math.round(arrowState.start.y),
        data: buildPresetData("arrow", { dx: Math.round(dx), dy: Math.round(dy) }),
      };

      const result = await dispatch(createCanvasNode({ workspaceId, payload }));
      if (createCanvasNode.rejected.match(result)) {
        toast.error(result.payload || "Failed to create node");
      }

      setArrowDraft(null);
      arrowDraftRef.current = null;
      setActiveTool("select");
      return;
    }

    const draft = creationDraftRef.current;
    if (draft) {
      setCreationDraft(null);
      creationDraftRef.current = null;
      emit("canvas:draft", { workspaceId, draft: null });
      await commitCreationDraft(draft);
      setActiveTool("select");
    }
  }, [activeTool, buildPresetData, canEditCanvas, commitCreationDraft, dispatch, workspaceId, emit, arrowDraftRef, creationDraftRef, setActiveTool, setArrowDraft, setCreationDraft]);


  // Touch ke baad browser fake mouse events bhi bhejta hai, unhe ignore karo (double node na bane)
  const isEmulatedMouse = () => Date.now() - lastTouchRef.current < 800;

  const handleTouchStart = useCallback(
    (e) => {
      lastTouchRef.current = Date.now();
      if (e.evt.touches.length >= 2) {
        // 2 ungli = pinch zoom: koi bhi draw cancel
        setCreationDraft(null);
        creationDraftRef.current = null;
        setArrowDraft(null);
        arrowDraftRef.current = null;
        stageRef.current?.stopDrag();
        lastPinchRef.current = null;
        return;
      }
      handleStagePointerDown(e);
    },
    [handleStagePointerDown, arrowDraftRef, creationDraftRef, lastPinchRef, lastTouchRef, setArrowDraft, setCreationDraft, stageRef],
  );

  const handleTouchMove = useCallback(
    (e) => {
      lastTouchRef.current = Date.now();
      const touches = e.evt.touches;

      if (touches.length === 2) {
        e.evt.preventDefault();
        const rect = stageRef.current.container().getBoundingClientRect();
        const p1 = {
          x: touches[0].clientX - rect.left,
          y: touches[0].clientY - rect.top,
        };
        const p2 = {
          x: touches[1].clientX - rect.left,
          y: touches[1].clientY - rect.top,
        };
        const center = { x: (p1.x + p2.x) / 2, y: (p1.y + p2.y) / 2 };
        const dist = Math.hypot(p1.x - p2.x, p1.y - p2.y);
        const last = lastPinchRef.current;
        lastPinchRef.current = { center, dist };
        if (!last || !last.dist) return;

        setViewport((v) => {
          const scale = Math.max(
            0.1,
            Math.min(5, v.scale * (dist / last.dist)),
          );
          const pointTo = {
            x: (last.center.x - v.x) / v.scale,
            y: (last.center.y - v.y) / v.scale,
          };
          return {
            scale,
            x: center.x - pointTo.x * scale,
            y: center.y - pointTo.y * scale,
          };
        });
        return;
      }
      handleStagePointerMove();
    },
    [handleStagePointerMove, lastPinchRef, lastTouchRef, setViewport, stageRef],
  );

  const handleTouchEnd = useCallback(
    (e) => {
      lastTouchRef.current = Date.now();
      lastPinchRef.current = null;
      if (e.evt.touches.length === 0) handleStagePointerUp();
    },
    [handleStagePointerUp, lastPinchRef, lastTouchRef],
  );

  // Stage click → place node (if tool !== select)
  const handleStageClick = useCallback(
    (e) => {
      // Only fire on direct stage click (not on child shapes)
      if (e.target !== e.target.getStage()) {
        return;
      }

      if (activeTool === "arrow") {
        return;
      }

      if (activeTool === "select") {
        setSelectedNodeIds([]);
        setEditingNodeId(null);
        return;
      }
    },
    [activeTool, setEditingNodeId, setSelectedNodeIds],
  );

  return {
    handleStagePointerDown,
    handleStagePointerMove,
    handleStagePointerUp,
    isEmulatedMouse,
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
    handleStageClick,
  };
}
