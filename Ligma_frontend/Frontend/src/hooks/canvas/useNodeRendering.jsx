import { useCallback, useEffect } from "react";
import { computeNodePermissions } from "../useNodePermissions";
import { useStableHandlers } from "../useStableHandlers";

const NODE_HANDLER_NAMES = [
  "onDragEnd",
  "onDragMove",
  "onClick",
  "onDoubleClick",
  "onTransform",
  "onTransformEnd",
  "onEndpointDragMove",
  "onEndpointDragEnd",
  "onNodeMouseEnter",
  "onNodeMouseLeave",
];

export default function useNodeRendering(ctx) {
  const {
    setHoveredNodeId,
    stageRef,
    draggingNodeRef,
    activeTool,
    workspaceRole,
    currentUser,
    handleNodeDragEnd,
    handleNodeClick,
    handleNodeDragMove,
    handleNodeTransform,
    handleNodeTransformEnd,
    handleNodeDoubleClick,
    handleArrowEndpointDragMove,
    handleArrowEndpointDragEnd,
    localCursorRafRef,
    updateRafRef,
    dimensions,
    getNodeBounds,
    nodesMap,
    searchParams,
    setSearchParams,
    setSelectedNodeIds,
    setFocusedNodeId,
    setViewport,
    hoveredNodeId,
  } = ctx;


  //  const handlePermissionsChange = useCallback(
  //   async (userId, checked) => {
  //     if (!selectedNode?.id || !isLead) return;

  //     const currentUserIds = Array.isArray(selectedNode.allowedUserIds) ? selectedNode.allowedUserIds : [];
  //     const nextUserIds = checked
  //       ? Array.from(new Set([...currentUserIds, userId]))
  //       : currentUserIds.filter((id) => id !== userId);

  //     const result = await dispatch(
  //       updateCanvasNodePermissions({
  //         workspaceId,
  //         nodeId: selectedNode.id,
  //         payload: { allowedUserIds: nextUserIds },
  //       })
  //     );

  //     if (updateCanvasNodePermissions.rejected.match(result)) {
  //       toast.error(result.payload || "Failed to update permissions");
  //     }
  //   },
  //   [dispatch, isLead, selectedNode, workspaceId]
  // );
  const handleNodeMouseEnter = useCallback((nodeId, canEdit) => {
    setHoveredNodeId(nodeId);
    const stage = stageRef.current;
    if (stage && !draggingNodeRef.current) {
      stage.container().style.cursor = canEdit ? "move" : "not-allowed";
    }
  }, [draggingNodeRef, setHoveredNodeId, stageRef]);

  const handleNodeMouseLeave = useCallback(
    (nodeId) => {
      setHoveredNodeId((current) => (current === nodeId ? null : current));
      const stage = stageRef.current;
      if (stage && !draggingNodeRef.current) {
        stage.container().style.cursor =
          activeTool === "select" ? "grab" : "crosshair";
      }
    },
    [activeTool, draggingNodeRef, setHoveredNodeId, stageRef],
  );

  // Stable identities for the memoised CanvasNode components; each call
  // goes to the latest handler.
  const nodeHandlers = useStableHandlers(
    {
      onDragEnd: handleNodeDragEnd,
      onDragMove: handleNodeDragMove,
      onClick: handleNodeClick,
      onDoubleClick: handleNodeDoubleClick,
      onTransform: handleNodeTransform,
      onTransformEnd: handleNodeTransformEnd,
      onEndpointDragMove: handleArrowEndpointDragMove,
      onEndpointDragEnd: handleArrowEndpointDragEnd,
      onNodeMouseEnter: handleNodeMouseEnter,
      onNodeMouseLeave: handleNodeMouseLeave,
    },
    NODE_HANDLER_NAMES,
  );

  useEffect(
    () => () => {
      if (localCursorRafRef.current)
        cancelAnimationFrame(localCursorRafRef.current);
      if (updateRafRef.current) cancelAnimationFrame(updateRafRef.current);
    },
    [localCursorRafRef, updateRafRef],
  );

  useEffect(() => {
    const targetNodeId = searchParams.get("node");
    if (!targetNodeId) return;

    const targetNode = nodesMap[targetNodeId];
    if (!targetNode) return;

    const bounds = getNodeBounds(targetNode);
    if (!bounds) return;

    setSelectedNodeIds([targetNodeId]);
    setFocusedNodeId(targetNodeId);
    setViewport((current) => ({
      ...current,
      x: dimensions.width / 2 - (bounds.x + bounds.width / 2) * current.scale,
      y: dimensions.height / 2 - (bounds.y + bounds.height / 2) * current.scale,
    }));

    const timer = setTimeout(() => setFocusedNodeId(null), 1800);
    const nextParams = new URLSearchParams(searchParams);
    nextParams.delete("node");
    setSearchParams(nextParams, { replace: true });
    return () => clearTimeout(timer);
  }, [
    dimensions.height,
    dimensions.width,
    getNodeBounds,
    nodesMap,
    searchParams,
    setSearchParams, setFocusedNodeId, setSelectedNodeIds, setViewport]);

  const hoveredNode = hoveredNodeId ? nodesMap[hoveredNodeId] : null;

  const hoveredPermissions = hoveredNode
    ? computeNodePermissions(hoveredNode, workspaceRole, currentUser?.id)
    : null;

  const hoveredBounds = hoveredNode ? getNodeBounds(hoveredNode) : null;

  const hoveredTooltip =
    hoveredNode &&
    hoveredBounds &&
    (!hoveredPermissions?.canEdit || hoveredPermissions?.isLocked)
      ? hoveredPermissions.isLocked
        ? "Locked node"
        : "You don't have permission to edit this node."
      : null;

  return {
    nodeHandlers,
    hoveredBounds,
    hoveredTooltip,
  };
}
