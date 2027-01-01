import { useCallback, useEffect } from "react";
import { snapArrowVector } from "../../components/canvas/canvasConfig";
import { getDraftAttrs, getDraftGeometry } from "../../lib/canvas/draft-geometry";

// What teammates receive while something is being drawn. The server only
// relays node types, so a zone travels as a rectangle.
const toRemoteDraft = ({ tool, start, current }) => ({
  tool: tool === "zone" ? "rectangle" : tool,
  start,
  current,
});

export default function useCanvasTools(ctx) {
  const {
    activeTool,
    canEditCanvas,
    getCanvasPoint,
    editingNodeId,
    setSelectedNodeIds,
    emit,
    workspaceId,
    creationDraft,
    setCreationDraft,
    creationDraftRef,
    handleEditorSave,
    emitCursorPosition,
    isShiftPressed,
    localCursorRafRef,
    setLocalCursor,
    setIsPointerOnStage,
    stageRef,
    draftEmitTimerRef,
    draftShapeRef,
    draftTextLabelRef,
    commitCreationDraft,
    setActiveTool,
    lastTouchRef,
    lastPinchRef,
    setViewport,
  } = ctx;

  // Stop sharing the draft; a late timer must not show it again.
  const clearSharedDraft = useCallback(() => {
    clearTimeout(draftEmitTimerRef.current);
    draftEmitTimerRef.current = null;
    emit("canvas:draft", { workspaceId, draft: null });
  }, [draftEmitTimerRef, emit, workspaceId]);

  const cancelDraft = useCallback(() => {
    if (!creationDraftRef.current) return;
    creationDraftRef.current = null;
    setCreationDraft(null);
    clearSharedDraft();
  }, [clearSharedDraft, creationDraftRef, setCreationDraft]);

  const handleStagePointerDown = useCallback(
    async (e) => {
      if (!canEditCanvas || e.target !== e.target.getStage()) return;

      // The first press outside an open editor only saves and closes it.
      if (editingNodeId) {
        if (await handleEditorSave()) setSelectedNodeIds([]);
        return;
      }

      setSelectedNodeIds([]);
      const point = getCanvasPoint();
      if (activeTool === "select" || !point) return;

      const draft = { tool: activeTool, start: point, current: point };
      creationDraftRef.current = draft;
      setCreationDraft(draft);
    },
    [activeTool, canEditCanvas, editingNodeId, getCanvasPoint, handleEditorSave, creationDraftRef, setCreationDraft, setSelectedNodeIds],
  );

  const handleStagePointerMove = useCallback(() => {
    const point = getCanvasPoint();
    if (!point) return;

    emitCursorPosition(point);

    if (!localCursorRafRef.current) {
      localCursorRafRef.current = requestAnimationFrame(() => {
        localCursorRafRef.current = null;
        setLocalCursor(point);
        setIsPointerOnStage(true);
      });
    }

    const draft = creationDraftRef.current;
    if (!draft) return;

    const { tool, start } = draft;
    let current = point;
    if (tool === "arrow") {
      const { dx, dy } = snapArrowVector(point.x - start.x, point.y - start.y, isShiftPressed);
      current = { x: start.x + dx, y: start.y + dy };
    }
    creationDraftRef.current = { tool, start, current };

    const geometry = getDraftGeometry(tool, start, current);
    draftShapeRef.current?.setAttrs(getDraftAttrs(tool, geometry));
    draftTextLabelRef.current?.setAttrs({ x: geometry.x + 8, y: geometry.y + 8 });
    stageRef.current?.batchDraw();

    if (!draftEmitTimerRef.current) {
      draftEmitTimerRef.current = setTimeout(() => {
        draftEmitTimerRef.current = null;
        if (creationDraftRef.current) {
          emit("canvas:draft", { workspaceId, draft: toRemoteDraft(creationDraftRef.current) });
        }
      }, 50);
    }
  }, [emitCursorPosition, getCanvasPoint, isShiftPressed, emit, workspaceId, creationDraftRef, draftEmitTimerRef, draftShapeRef, draftTextLabelRef, localCursorRafRef, setIsPointerOnStage, setLocalCursor, stageRef]);

  const handlePointerLeave = useCallback(() => {
    if (localCursorRafRef.current) {
      cancelAnimationFrame(localCursorRafRef.current);
      localCursorRafRef.current = null;
    }
    setIsPointerOnStage(false);
  }, [localCursorRafRef, setIsPointerOnStage]);

  const handleStagePointerUp = useCallback(async () => {
    const draft = creationDraftRef.current;
    if (!draft) return;

    creationDraftRef.current = null;
    clearSharedDraft();
    setActiveTool("select");

    // A zone stays on screen as drawn until it has been named.
    if (draft.tool === "zone") {
      setCreationDraft({ ...draft, isPlaced: true });
      return;
    }
    // The drawn shape stays until the saved one replaces it.
    setCreationDraft(draft);
    await commitCreationDraft(draft);
    setCreationDraft(null);
  }, [clearSharedDraft, commitCreationDraft, creationDraftRef, setActiveTool, setCreationDraft]);

  // Releasing outside the stage (over the toolbar, say) ends the drawing too;
  // Escape cancels it.
  const isDrawing = Boolean(creationDraft) && !creationDraft.isPlaced;
  useEffect(() => {
    if (!isDrawing) return undefined;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") cancelDraft();
    };
    window.addEventListener("mouseup", handleStagePointerUp);
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.removeEventListener("mouseup", handleStagePointerUp);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [cancelDraft, handleStagePointerUp, isDrawing]);

  // Touch ke baad browser fake mouse events bhi bhejta hai, unhe ignore karo (double node na bane)
  const isEmulatedMouse = () => Date.now() - lastTouchRef.current < 800;

  const handleTouchStart = useCallback(
    (e) => {
      lastTouchRef.current = Date.now();
      if (e.evt.touches.length >= 2) {
        // 2 ungli = pinch zoom: koi bhi draw cancel
        cancelDraft();
        stageRef.current?.stopDrag();
        lastPinchRef.current = null;
        return;
      }
      handleStagePointerDown(e);
    },
    [cancelDraft, handleStagePointerDown, lastPinchRef, lastTouchRef, stageRef],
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

  // A click on the empty mat clears the selection. While text is being
  // edited, handleStagePointerDown does it once the text is saved.
  const handleStageClick = useCallback(
    (e) => {
      if (e.target !== e.target.getStage()) return;
      if (activeTool === "select" && !editingNodeId) setSelectedNodeIds([]);
    },
    [activeTool, editingNodeId, setSelectedNodeIds],
  );

  return {
    handleStagePointerDown,
    handleStagePointerMove,
    handleStagePointerUp,
    handlePointerLeave,
    isEmulatedMouse,
    handleTouchStart,
    handleTouchMove,
    handleTouchEnd,
    handleStageClick,
  };
}
