import { useCallback } from "react";
import { computeNodePermissions } from "../useNodePermissions";
import { updateCanvasNode, updateNodePositionLocally } from "../../redux/canvasSlice";
import { toast } from "sonner";
import { dropFromDragLayer, liftToDragLayer } from "../../lib/canvas/drag-layer";
import { useEmitThrottle } from "../useEmitThrottle";

export default function useNodeDrag(ctx) {
  const {
    dispatch,
    nodesMap,
    workspaceId,
    workspaceRole,
    currentUser,
    dragInFlightRef,
    dragPendingRef,
    activeTool,
    emit,
    getNodeBounds,
    nodes,
    draggingNodeRef,
    stageRef,
    pendingNodeUpdatesRef,
    scheduleNodeUpdate,
    lastNodeClickRef,
    editingNodeId,
    setSelectedNodeIds,
    handleEditorSave,
    setDraggingNodeId,
    dragLayerRef,
  } = ctx;

  // Drag broadcasts: ~30 Hz per node while moving, then the final position.
  const dragEmits = useEmitThrottle(emit, "canvas:drag");

  const sendDragUpdate = useCallback(
    async (nodeId, x, y, parentNodeId) => {
      const node = nodesMap[nodeId];
      if (
        !computeNodePermissions(node, workspaceRole, currentUser?.id).canMove
      ) {
        return;
      }

      if (dragInFlightRef.current[nodeId]) {
        // isi node ke liye ek request pehle se chal rahi hai — sirf latest value yaad rakho
        dragPendingRef.current[nodeId] = { x, y, parentNodeId };
        return;
      }

      dragInFlightRef.current[nodeId] = true;

      const payload = { x: Math.round(x), y: Math.round(y) };
      if (parentNodeId !== undefined) {
        payload.parentNodeId = parentNodeId;
      }

      const result = await dispatch(
        updateCanvasNode({ workspaceId, nodeId, payload }),
      );

      if (updateCanvasNode.rejected.match(result)) {
        toast.error(result.payload || "Failed to update node");
      }

      dragInFlightRef.current[nodeId] = false;
      // remember latest value if  node drag is started
      const pending = dragPendingRef.current[nodeId];
      if (pending) {
        dragPendingRef.current[nodeId] = null;
        dispatch(
          updateNodePositionLocally({ nodeId, x: pending.x, y: pending.y }),
        );

        sendDragUpdate(nodeId, pending.x, pending.y, pending.parentNodeId);
      }
    },
    [dispatch, nodesMap, workspaceId, workspaceRole, currentUser?.id, dragInFlightRef, dragPendingRef],
  );

  const handleNodeDragEnd = useCallback(
    (nodeId, x, y) => {
      const stage = stageRef.current;
      dropFromDragLayer(stage?.findOne(`#node-${nodeId}`));
      setDraggingNodeId(null);

      const node = nodesMap[nodeId];
      if (
        !computeNodePermissions(node, workspaceRole, currentUser?.id).canMove
      ) {
        return;
      }

      draggingNodeRef.current = false;
      if (stage) {
        stage.container().style.cursor =
          activeTool === "select" ? "grab" : "crosshair";
      }

      const deltaX = x - node.x;
      const deltaY = y - node.y;

      delete pendingNodeUpdatesRef.current[nodeId];
      dispatch(updateNodePositionLocally({ nodeId, x, y }));
      dragEmits.final(nodeId, {
        workspaceId,
        nodeId,
        x: Math.round(x),
        y: Math.round(y),
      });

      // Text nodes can be nested inside sticky/rectangle/circle containers.
      let parentNodeId = node.parentNodeId || null;
      if (node.type === "text") {
        const dropTarget = nodes.find((n) => {
          if (n.id === nodeId) return false;
          if (!["sticky", "rectangle", "circle"].includes(n.type)) return false;
          const bounds = getNodeBounds(n);
          if (!bounds) return false;
          return (
            x >= bounds.x &&
            x <= bounds.x + bounds.width &&
            y >= bounds.y &&
            y <= bounds.y + bounds.height
          );
        });
        parentNodeId = dropTarget?.id || null;
      }

      sendDragUpdate(nodeId, x, y, parentNodeId);

      // Carry any children (nested text nodes) along with a dragged container.
      if (node.type !== "text") {
        const children = nodes.filter((n) => n.parentNodeId === nodeId);
        children.forEach((child) => {
          const childNextX = child.x + deltaX;
          const childNextY = child.y + deltaY;
          dispatch(
            updateNodePositionLocally({
              nodeId: child.id,
              x: childNextX,
              y: childNextY,
            }),
          );
          sendDragUpdate(child.id, childNextX, childNextY, child.parentNodeId);
        });
      }
    },
    [
      activeTool,
      dragEmits,
      dispatch,
      getNodeBounds,
      nodes,
      nodesMap,
      sendDragUpdate,
      workspaceId,
      workspaceRole,
      currentUser?.id, draggingNodeRef, pendingNodeUpdatesRef, stageRef, setDraggingNodeId],
  );

  const handleNodeDragMove = useCallback(
    (nodeId, x, y) => {
      const node = nodesMap[nodeId];
      if (
        !computeNodePermissions(node, workspaceRole, currentUser?.id).canMove
      ) {
        return;
      }

      // A node drag is in progress — force the "move" cursor and stop the
      // hover handlers of other nodes (e.g. drop-target sticky) from
      // overwriting it mid-drag.
      const stage = stageRef.current;
      if (!draggingNodeRef.current) {
        // First move of this drag: keep the node mounted and redraw it on
        // its own layer until the drag ends.
        setDraggingNodeId(nodeId);
        liftToDragLayer(stage?.findOne(`#node-${nodeId}`), dragLayerRef.current);
      }
      draggingNodeRef.current = true;
      if (stage && stage.container().style.cursor !== "move") {
        stage.container().style.cursor = "move";
      }

      const deltaX = x - node.x;
      const deltaY = y - node.y;

      scheduleNodeUpdate(nodeId, { x, y });

      if (node.type !== "text") {
        const children = nodes.filter((n) => n.parentNodeId === nodeId);
        children.forEach((child) => {
          scheduleNodeUpdate(child.id, {
            x: child.x + deltaX,
            y: child.y + deltaY,
          });
        });
      }

      dragEmits.push(nodeId, {
        workspaceId,
        nodeId,
        x: Math.round(x),
        y: Math.round(y),
      });
    },
    [
      nodes,
      nodesMap,
      workspaceId,
      workspaceRole,
      currentUser?.id, dragEmits, draggingNodeRef, stageRef, setDraggingNodeId, dragLayerRef, scheduleNodeUpdate],
  );

  const handleNodeClick = useCallback(
    async (nodeId, isAdditiveSelection) => {
      // The second click of a double-click must not undo the first.
      const now = Date.now();
      const last = lastNodeClickRef.current;
      if (last.id === nodeId && now - last.t < 400) return;
      lastNodeClickRef.current = { id: nodeId, t: now };

      if (editingNodeId && editingNodeId !== nodeId && !(await handleEditorSave())) return;

      setSelectedNodeIds((previous) => {
        if (isAdditiveSelection) {
          return previous.includes(nodeId)
            ? previous.filter((id) => id !== nodeId)
            : [...previous, nodeId];
        }
        return previous.length === 1 && previous[0] === nodeId ? [] : [nodeId];
      });
    },
    [editingNodeId, handleEditorSave, lastNodeClickRef, setSelectedNodeIds],
  );

  return {
    handleNodeDragEnd,
    handleNodeDragMove,
    handleNodeClick,
  };
}
