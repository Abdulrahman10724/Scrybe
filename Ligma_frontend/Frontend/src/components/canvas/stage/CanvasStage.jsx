import MatLayer from "./MatLayer";
import NodesLayer from "./NodesLayer";
import RemoteCursorsLayer from "./RemoteCursorsLayer";
import { Layer, Stage } from "react-konva";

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
  sortedNodes,
  nodeHandlers,
  selectedNodeIds,
  editingNodeId,
  draggingNodeId,
  workspaceRole,
  currentUser,
  canEditCanvas,
  getNodeBounds,
  dragLayerRef,
  creationDraft,
  remoteDraft,
  transformerRef,
  isTouchDevice,
  selectedNode,
  isShiftPressed,
  remoteCursors,
  commitViewport,
  isEmulatedMouse,
  handleStagePointerDown,
  handleStagePointerMove,
  handleStagePointerUp,
  handlePointerLeave,
  ghostPoint,
  buildPresetData,
  draftShapeRef,
  draftTextLabelRef,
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
      onMouseLeave={handlePointerLeave}
      onTouchStart={handleTouchStart}
      onTouchMove={handleTouchMove}
      onTouchEnd={handleTouchEnd}
      onClick={handleStageClick}
      onTap={handleStageClick}
      onDragMove={(e) => {
        if (e.target !== e.target.getStage()) {
          return;
        }
        // Konva already moved the stage; React state follows once per frame.
        commitViewport({ x: e.target.x(), y: e.target.y() });
      }}
      onDragEnd={(e) => {
        if (e.target !== e.target.getStage()) {
          return;
        }
        commitViewport({ x: e.target.x(), y: e.target.y() }, { immediate: true });
      }}
      style={{ cursor: activeTool === "select" ? "grab" : "crosshair", touchAction: "none" }}
    >
      <MatLayer viewport={viewport} dimensions={dimensions} />

      {/* Nodes layer */}
      <NodesLayer
        activeTool={activeTool}
        viewport={viewport}
        dimensions={dimensions}
        sortedNodes={sortedNodes}
        nodeHandlers={nodeHandlers}
        selectedNodeIds={selectedNodeIds}
        editingNodeId={editingNodeId}
        draggingNodeId={draggingNodeId}
        workspaceRole={workspaceRole}
        currentUserId={currentUser?.id}
        canEditCanvas={canEditCanvas}
        getNodeBounds={getNodeBounds}
        creationDraft={creationDraft}
        remoteDraft={remoteDraft}
        transformerRef={transformerRef}
        isTouchDevice={isTouchDevice}
        selectedNode={selectedNode}
        isShiftPressed={isShiftPressed}
        buildPresetData={buildPresetData}
        ghostPoint={ghostPoint}
        draftShapeRef={draftShapeRef}
        draftTextLabelRef={draftTextLabelRef}
      />

      {/* The node being dragged is moved here for the duration of the drag. */}
      <Layer ref={dragLayerRef} />

      {/* Remote cursors */}
      <RemoteCursorsLayer
        remoteCursors={remoteCursors}
        scale={viewport.scale}
      />
    </Stage>
  );
}
