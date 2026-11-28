import GridLayer from "./GridLayer";
import NodesLayer from "./NodesLayer";
import RemoteCursorsLayer from "./RemoteCursorsLayer";
import { Stage } from "react-konva";

// The Konva stage: pan/zoom/pointer handlers and the canvas layers.
export default function CanvasStage({
  activeTool,
  stageRef,
  dimensions,
  viewport,
  handleWheel,
  handleTouchStart,
  handleTouchMove,
  handleTouchEnd,
  handleStageClick,
  gridLines,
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
  remoteCursors,
  setViewport,
  isEmulatedMouse,
  handleStagePointerDown,
  handleStagePointerMove,
  handleStagePointerUp,
  gridColor,
  buildPresetData,
  draftRectRef,
  draftPolygonRef,
  draftTextRectRef,
  draftTextLabelRef,
  draftCircleRef,
  draftLineRef,
}) {
  return (
    <Stage
      ref={stageRef}
      width={dimensions.width}
      height={dimensions.height}
      x={viewport.x}
      y={viewport.y}
      scaleX={viewport.scale}
      scaleY={viewport.scale}
      draggable={activeTool === "select"}
      onWheel={handleWheel}
      onMouseDown={(e) => {
        if (isEmulatedMouse()) return;
        handleStagePointerDown(e);
      }}
      onMouseMove={() => {
        if (isEmulatedMouse()) return;
        handleStagePointerMove();
      }}
      onMouseUp={() => {
        if (isEmulatedMouse()) return;
        handleStagePointerUp();
      }}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onClick={handleStageClick}
      onTap={handleStageClick}
      onDragMove={(e) => {
        if (e.target !== e.target.getStage()) {
          return;
        }
        setViewport((v) => ({ ...v, x: e.target.x(), y: e.target.y() }));
      }}
      onDragEnd={(e) => {
        if (e.target !== e.target.getStage()) {
          return;
        }
        setViewport((v) => ({ ...v, x: e.target.x(), y: e.target.y() }));
      }}
      style={{ cursor: activeTool === "select" ? "grab" : "crosshair", touchAction: "none" }}
    >
      {/* Grid layer */}
      <GridLayer
        viewport={viewport}
        gridLines={gridLines}
        gridColor={gridColor}
      />

      {/* Nodes layer */}
      <NodesLayer
        activeTool={activeTool}
        viewport={viewport}
        sortedNodes={sortedNodes}
        renderNode={renderNode}
        creationDraft={creationDraft}
        arrowDraft={arrowDraft}
        arrowShapeRef={arrowShapeRef}
        remoteDraft={remoteDraft}
        transformerRef={transformerRef}
        isTouchDevice={isTouchDevice}
        selectedNode={selectedNode}
        isShiftPressed={isShiftPressed}
        buildPresetData={buildPresetData}
        draftRectRef={draftRectRef}
        draftPolygonRef={draftPolygonRef}
        draftTextRectRef={draftTextRectRef}
        draftTextLabelRef={draftTextLabelRef}
        draftCircleRef={draftCircleRef}
        draftLineRef={draftLineRef}
      />

      {/* Remote cursors */}
      <RemoteCursorsLayer
        remoteCursors={remoteCursors}
      />
    </Stage>
  );
}
