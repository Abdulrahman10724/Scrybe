import { useCallback, useEffect } from "react";
import { computeNodePermissions } from "../useNodePermissions";
import StickyNode from "../../components/canvas/nodes/StickyNode";
import TextNode from "../../components/canvas/nodes/TextNode";
import ShapeNode from "../../components/canvas/nodes/ShapeNode";
import ArrowNode from "../../components/canvas/nodes/ArrowNode";

export default function useNodeRendering(ctx) {
  const {
    setHoveredNodeId,
    stageRef,
    draggingNodeRef,
    activeTool,
    workspaceRole,
    currentUser,
    selectedNodeIds,
    editingNodeId,
    handleNodeDragEnd,
    handleNodeClick,
    handleNodeDragMove,
    handleNodeTransform,
    handleNodeTransformEnd,
    handleNodeDoubleClick,
    canEditCanvas,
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

  const renderNode = (node) => {
    const permissions = computeNodePermissions(
      node,
      workspaceRole,
      currentUser?.id,
    );
    const commonProps = {
      node,
      isSelected: selectedNodeIds.includes(node.id),
      permissions,
      isEditing: node.id === editingNodeId,
      onDragEnd: handleNodeDragEnd,
      onClick: handleNodeClick,
      onMouseEnter: () => handleNodeMouseEnter(node.id, permissions.canEdit),
      onMouseLeave: () => handleNodeMouseLeave(node.id),
    };
    switch (node.type) {
      case "sticky":
        return (
          <StickyNode
            key={node.id}
            {...commonProps}
            onDragMove={handleNodeDragMove}
            onTransform={handleNodeTransform}
            onTransformEnd={handleNodeTransformEnd}
            onDoubleClick={handleNodeDoubleClick}
          />
        );
      case "text":
        return (
          <TextNode
            key={node.id}
            {...commonProps}
            onDragMove={handleNodeDragMove}
            onTransform={handleNodeTransform}
            onTransformEnd={handleNodeTransformEnd}
            onDoubleClick={handleNodeDoubleClick}
          />
        );
      case "rectangle":
      case "circle":
      case "diamond":
      case "triangle":
        return (
          <ShapeNode
            key={node.id}
            {...commonProps}
            onDragMove={handleNodeDragMove}
            onTransform={handleNodeTransform}
            onTransformEnd={handleNodeTransformEnd}
            onDoubleClick={handleNodeDoubleClick}
          />
        );
      case "arrow":
        return (
          <ArrowNode
            key={node.id}
            {...commonProps}
            onDragMove={handleNodeDragMove}
            onTransform={handleNodeTransform}
            onTransformEnd={handleNodeTransformEnd}
            onDoubleClick={handleNodeDoubleClick}
            canEdit={canEditCanvas}
            onEndpointDragMove={handleArrowEndpointDragMove}
            onEndpointDragEnd={handleArrowEndpointDragEnd}
          />
        );
      case "line":
        return (
          <ArrowNode
            key={node.id}
            {...commonProps}
            onDragMove={handleNodeDragMove}
            onTransform={handleNodeTransform}
            onTransformEnd={handleNodeTransformEnd}
            onDoubleClick={handleNodeDoubleClick}
            canEdit={canEditCanvas}
            onEndpointDragMove={handleArrowEndpointDragMove}
            onEndpointDragEnd={handleArrowEndpointDragEnd}
          />
        );
      default:
        return null;
    }
  };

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
    renderNode,
    hoveredBounds,
    hoveredTooltip,
  };
}
