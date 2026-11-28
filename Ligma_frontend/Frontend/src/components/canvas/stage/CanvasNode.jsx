import { memo, useCallback, useMemo } from "react";
import { useSelector } from "react-redux";
import { selectCanvasNodeById } from "../../../redux/canvasSlice";
import { computeNodePermissions } from "../../../hooks/useNodePermissions";
import StickyNode from "../nodes/StickyNode";
import TextNode from "../nodes/TextNode";
import ShapeNode from "../nodes/ShapeNode";
import ArrowNode from "../nodes/ArrowNode";

// One canvas node. It reads its own entity through a per-node selector and
// is memoised (all props are primitives or stable), so a change to one node
// re-renders that node only. `handlers` comes from useStableHandlers.
function CanvasNode({ nodeId, isSelected, isEditing, workspaceRole, currentUserId, canEditCanvas, handlers }) {
  const node = useSelector((state) => selectCanvasNodeById(state, nodeId));
  const permissions = useMemo(
    () => (node ? computeNodePermissions(node, workspaceRole, currentUserId) : null),
    [node, workspaceRole, currentUserId],
  );
  const canEdit = Boolean(permissions?.canEdit);
  const onMouseEnter = useCallback(() => handlers.onNodeMouseEnter(nodeId, canEdit), [handlers, nodeId, canEdit]);
  const onMouseLeave = useCallback(() => handlers.onNodeMouseLeave(nodeId), [handlers, nodeId]);

  if (!node) return null;

  const commonProps = {
    node,
    isSelected,
    permissions,
    isEditing,
    onDragEnd: handlers.onDragEnd,
    onClick: handlers.onClick,
    onMouseEnter,
    onMouseLeave,
    onDragMove: handlers.onDragMove,
    onTransform: handlers.onTransform,
    onTransformEnd: handlers.onTransformEnd,
    onDoubleClick: handlers.onDoubleClick,
  };

  switch (node.type) {
    case "sticky":
      return <StickyNode {...commonProps} />;
    case "text":
      return <TextNode {...commonProps} />;
    case "rectangle":
    case "circle":
    case "diamond":
    case "triangle":
      return <ShapeNode {...commonProps} />;
    case "arrow":
    case "line":
      return (
        <ArrowNode
          {...commonProps}
          canEdit={canEditCanvas}
          onEndpointDragMove={handlers.onEndpointDragMove}
          onEndpointDragEnd={handlers.onEndpointDragEnd}
        />
      );
    default:
      return null;
  }
}

export default memo(CanvasNode);
