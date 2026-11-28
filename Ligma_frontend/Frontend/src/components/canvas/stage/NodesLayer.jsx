import DraftShapes from "./DraftShapes";
import SelectionLayer from "./SelectionLayer";
import { Layer } from "react-konva";

// Canvas nodes, drawing previews and the selection transformer.
export default function NodesLayer({
  activeTool,
  viewport,
  sortedNodes,
  renderNode,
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
  return (
    <Layer>
      {sortedNodes.map(renderNode)}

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
