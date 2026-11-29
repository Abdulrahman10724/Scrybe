import { useMemo } from "react";
import { Layer } from "react-konva";
import CanvasNode from "./CanvasNode";
import DraftShapes from "./DraftShapes";
import SelectionLayer from "./SelectionLayer";
import { cullNodes, getVisibleRect } from "../../../lib/canvas/culling";

// Canvas nodes, drawing previews and the selection transformer. Only nodes
// near the viewport are mounted; selected, edited and dragged nodes always
// are (the transformer, the text editor and Konva's drag need them).
export default function NodesLayer({
  activeTool,
  viewport,
  dimensions,
  sortedNodes,
  nodeHandlers,
  selectedNodeIds,
  editingNodeId,
  draggingNodeId,
  workspaceRole,
  currentUserId,
  canEditCanvas,
  getNodeBounds,
  creationDraft,
  arrowDraft,
  arrowShapeRef,
  remoteDraft,
  transformerRef,
  isTouchDevice,
  selectedNode,
  isShiftPressed,
  buildPresetData,
  draftRectRef,
  draftPolygonRef,
  draftTextRectRef,
  draftTextLabelRef,
  draftCircleRef,
  draftLineRef,
}) {
  const visibleNodes = useMemo(
    () =>
      cullNodes(
        sortedNodes,
        getVisibleRect(viewport, dimensions),
        getNodeBounds,
        [...selectedNodeIds, editingNodeId, draggingNodeId].filter(Boolean),
      ),
    [sortedNodes, viewport, dimensions, getNodeBounds, selectedNodeIds, editingNodeId, draggingNodeId],
  );
  const selected = useMemo(() => new Set(selectedNodeIds), [selectedNodeIds]);

  return (
    <Layer>
      {visibleNodes.map((node) => (
        <CanvasNode
          key={node.id}
          nodeId={node.id}
          isSelected={selected.has(node.id)}
          isEditing={node.id === editingNodeId}
          workspaceRole={workspaceRole}
          currentUserId={currentUserId}
          canEditCanvas={canEditCanvas}
          handlers={nodeHandlers}
        />
      ))}

      <DraftShapes
        activeTool={activeTool}
        viewport={viewport}
        creationDraft={creationDraft}
        arrowDraft={arrowDraft}
        arrowShapeRef={arrowShapeRef}
        remoteDraft={remoteDraft}
        buildPresetData={buildPresetData}
        draftRectRef={draftRectRef}
        draftPolygonRef={draftPolygonRef}
        draftTextRectRef={draftTextRectRef}
        draftTextLabelRef={draftTextLabelRef}
        draftCircleRef={draftCircleRef}
        draftLineRef={draftLineRef}
      />

      <SelectionLayer
        transformerRef={transformerRef}
        isTouchDevice={isTouchDevice}
        selectedNode={selectedNode}
        isShiftPressed={isShiftPressed}
      />
    </Layer>
  );
}
