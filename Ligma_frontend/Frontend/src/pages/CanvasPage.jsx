import { MessageSquare } from "lucide-react";
import ToolStylePanel from "../components/canvas/ToolStylePanel";
import CanvasToolbar from "../components/canvas/CanvasToolbar";
import CanvasPresenceLayer from "../components/presence/CanvasPresenceLayer";
import CanvasChatDrawer from "../components/chat/CanvasChatDrawer";
import CanvasStage from "../components/canvas/stage/CanvasStage";
import CanvasNodeBadges from "../components/canvas/overlays/CanvasNodeBadges";
import NodeInspectorPanel from "../components/canvas/overlays/NodeInspectorPanel";
import NodeTextEditor from "../components/canvas/overlays/NodeTextEditor";
import NodePermissionsDialog from "../components/canvas/overlays/NodePermissionsDialog";
import useCanvasState from "../hooks/canvas/useCanvasState";
import useCanvasViewport from "../hooks/canvas/useCanvasViewport";
import useCanvasNodes from "../hooks/canvas/useCanvasNodes";
import useSelectionSync from "../hooks/canvas/useSelectionSync";
import useCanvasSocketSync from "../hooks/canvas/useCanvasSocketSync";
import useCanvasShortcuts from "../hooks/canvas/useCanvasShortcuts";
import useNodeTextEditing from "../hooks/canvas/useNodeTextEditing";
import useCanvasDrawing from "../hooks/canvas/useCanvasDrawing";
import useCanvasTools from "../hooks/canvas/useCanvasTools";
import useNodeDrag from "../hooks/canvas/useNodeDrag";
import useNodeTransform from "../hooks/canvas/useNodeTransform";
import useNodeInspector from "../hooks/canvas/useNodeInspector";
import useNodeRendering from "../hooks/canvas/useNodeRendering";

// The canvas page. State lives in useCanvasState; each hook below owns one
// concern (viewport, socket sync, drawing tools, drag, transform, text
// editing, inspector, shortcuts) and adds what it exposes to `canvas`.
// Hooks run in the same order the original single component declared them,
// so effects still mount, update and clean up in the same order.
export default function CanvasPage() {
  let canvas = useCanvasState();
  canvas = { ...canvas, ...useCanvasViewport(canvas) };
  canvas = { ...canvas, ...useCanvasNodes(canvas) };
  useSelectionSync(canvas);
  useCanvasSocketSync(canvas);
  useCanvasShortcuts(canvas);
  canvas = { ...canvas, ...useNodeTextEditing(canvas) };
  canvas = { ...canvas, ...useCanvasDrawing(canvas) };
  canvas = { ...canvas, ...useCanvasTools(canvas) };
  canvas = { ...canvas, ...useNodeDrag(canvas) };
  canvas = { ...canvas, ...useNodeTransform(canvas) };
  canvas = { ...canvas, ...useNodeInspector(canvas) };
  canvas = { ...canvas, ...useNodeRendering(canvas) };

  const {
    containerRef,
    loading,
    selectedNodeIds,
    canEditCanvas,
    handleDeleteSelected,
    activeTool,
    toolStrokeColor,
    setToolStrokeColor,
    toolNoteColor,
    setToolNoteColor,
    toolFillColor,
    setToolFillColor,
    toolStrokeWidth,
    setToolStrokeWidth,
    toolEdges,
    setToolEdges,
    toolOpacity,
    setToolOpacity,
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
    draggingNodeId,
    getNodeBounds,
    dragLayerRef,
    commitViewport,
    creationDraft,
    setCreationDraft,
    remoteDraft,
    transformerRef,
    isTouchDevice,
    selectedNode,
    isShiftPressed,
    remoteCursors,
    setViewport,
    members,
    presenceUsers,
    localCursor,
    currentUser,
    workspaceRole,
    zones,
    zonesSaving,
    createZone,
    updateZone,
    removeZone,
    focusedNodeId,
    selectedNodeBounds,
    editingNodeId,
    inspectorMin,
    selectedNodePermissions,
    hoveredTooltip,
    hoveredBounds,
    remoteEditLocks,
    setActiveTool,
    isLead,
    handleToggleSelectedNodeLock,
    isPermissionsOpen,
    setIsPermissionsOpen,
    savingPermissions,
    handleSavePermissions,
    isChatDrawerOpen,
    nodes,
    workspaceId,
    isEmulatedMouse,
    handleStagePointerDown,
    handleStagePointerMove,
    handleStagePointerUp,
    buildPresetData,
    handlePointerLeave,
    isPointerOnStage,
    draftShapeRef,
    draftTextLabelRef,
    setInspectorMin,
    setSelectedNodeIds,
    handleNodeDoubleClick,
    handleInspectorChange,
    nodesMap,
    editingValue,
    handleEditorSave,
    handleEditorKeyDown,
    setEditingValue,
    textEmitTimerRef,
    emit,
    pendingTextValueRef,
    draftAllowedUserIds,
    toggleDraftPermission,
    setIsChatDrawerOpen,
  } = canvas;

  return (
    <div
      ref={containerRef}
      className="relative isolate h-full w-full overflow-hidden bg-[color:var(--canvas-background)]"
    >
      {loading && (
        <p role="status" className="tool-tray absolute left-1/2 top-4 z-30 -translate-x-1/2 px-4 py-2 text-sm">
          Loading the desk…
        </p>
      )}

      {activeTool !== "select" && (
        <p className="tool-tray pointer-events-none absolute left-1/2 top-4 z-20 -translate-x-1/2 whitespace-nowrap px-4 py-2 text-sm max-sm:top-16">
          {isTouchDevice ? "Tap to place, drag to size" : "Click to place, drag to size. Esc to stop."}
        </p>
      )}

      <ToolStylePanel
        tool={activeTool}
        strokeColor={toolStrokeColor}
        onStrokeColorChange={setToolStrokeColor}
        noteColor={toolNoteColor}
        onNoteColorChange={setToolNoteColor}
        fillColor={toolFillColor}
        onFillColorChange={setToolFillColor}
        strokeWidth={toolStrokeWidth}
        onStrokeWidthChange={setToolStrokeWidth}
        edges={toolEdges}
        onEdgesChange={setToolEdges}
        opacity={toolOpacity}
        onOpacityChange={setToolOpacity}
      />

      {/* Konva Stage */}
      <CanvasStage
        activeTool={activeTool}
        stageRef={stageRef}
        dimensions={dimensions}
        viewport={viewport}
        handleWheel={handleWheel}
        handleTouchStart={handleTouchStart}
        handleTouchMove={handleTouchMove}
        handleTouchEnd={handleTouchEnd}
        handleStageClick={handleStageClick}
        sortedNodes={sortedNodes}
        nodeHandlers={nodeHandlers}
        selectedNodeIds={selectedNodeIds}
        editingNodeId={editingNodeId}
        draggingNodeId={draggingNodeId}
        workspaceRole={workspaceRole}
        currentUser={currentUser}
        canEditCanvas={canEditCanvas}
        getNodeBounds={getNodeBounds}
        dragLayerRef={dragLayerRef}
        creationDraft={creationDraft}
        remoteDraft={remoteDraft}
        transformerRef={transformerRef}
        isTouchDevice={isTouchDevice}
        selectedNode={selectedNode}
        isShiftPressed={isShiftPressed}
        remoteCursors={remoteCursors}
        commitViewport={commitViewport}
        isEmulatedMouse={isEmulatedMouse}
        handleStagePointerDown={handleStagePointerDown}
        handleStagePointerMove={handleStagePointerMove}
        handleStagePointerUp={handleStagePointerUp}
        buildPresetData={buildPresetData}
        handlePointerLeave={handlePointerLeave}
        ghostPoint={isPointerOnStage ? localCursor : null}
        draftShapeRef={draftShapeRef}
        draftTextLabelRef={draftTextLabelRef}
      />

      <CanvasPresenceLayer
        viewport={viewport}
        dimensions={dimensions}
        onViewportChange={setViewport}
        members={members}
        presenceUsers={presenceUsers}
        remoteCursors={remoteCursors}
        localCursor={localCursor}
        currentUser={currentUser}
        currentUserRole={workspaceRole}
        canManage={canEditCanvas}
        zones={zones}
        saving={zonesSaving}
        createZone={createZone}
        updateZone={updateZone}
        removeZone={removeZone}
        drawnZone={creationDraft?.isPlaced ? creationDraft : null}
        onDrawnZoneDone={() => setCreationDraft(null)}
      />

      <CanvasNodeBadges
        viewport={viewport}
        selectedNode={selectedNode}
        focusedNodeId={focusedNodeId}
        selectedNodeBounds={selectedNodeBounds}
        hoveredTooltip={hoveredTooltip}
        hoveredBounds={hoveredBounds}
        remoteEditLocks={remoteEditLocks}
        nodesMap={nodesMap}
        getNodeBounds={getNodeBounds}
      />

      {activeTool === "select" && (
        <NodeInspectorPanel
          selectedNode={selectedNode}
          selectedCount={selectedNodeIds.length}
          editingNodeId={editingNodeId}
          inspectorMin={inspectorMin}
          canDelete={canEditCanvas}
          selectedNodePermissions={selectedNodePermissions}
          setInspectorMin={setInspectorMin}
          setSelectedNodeIds={setSelectedNodeIds}
          handleNodeDoubleClick={handleNodeDoubleClick}
          handleInspectorChange={handleInspectorChange}
          onDelete={handleDeleteSelected}
        />
      )}

      <NodeTextEditor
        viewport={viewport}
        isTouchDevice={isTouchDevice}
        selectedNodeBounds={selectedNodeBounds}
        editingNodeId={editingNodeId}
        workspaceId={workspaceId}
        nodesMap={nodesMap}
        editingValue={editingValue}
        handleEditorSave={handleEditorSave}
        handleEditorKeyDown={handleEditorKeyDown}
        setEditingValue={setEditingValue}
        textEmitTimerRef={textEmitTimerRef}
        emit={emit}
        pendingTextValueRef={pendingTextValueRef}
      />

      {/* Toolbar */}
      <CanvasToolbar
        activeTool={activeTool}
        onToolChange={setActiveTool}
        canEdit={canEditCanvas}
        selectedNode={selectedNode}
        isLead={isLead}
        onToggleLock={handleToggleSelectedNodeLock}
        onOpenPermissions={() => setIsPermissionsOpen(true)}
      />

      <NodePermissionsDialog
        members={members}
        isPermissionsOpen={isPermissionsOpen}
        setIsPermissionsOpen={setIsPermissionsOpen}
        savingPermissions={savingPermissions}
        handleSavePermissions={handleSavePermissions}
        draftAllowedUserIds={draftAllowedUserIds}
        toggleDraftPermission={toggleDraftPermission}
      />

      <p aria-label="Zoom" className="tool-tray absolute bottom-5 right-[76px] z-10 hidden h-9 items-center px-3 text-sm tabular-nums lg:flex">
        {Math.round(viewport.scale * 100)}%
      </p>

      <button
        type="button"
        onClick={() => setIsChatDrawerOpen((v) => !v)}
        title="Team chat"
        aria-label={isChatDrawerOpen ? "Close team chat" : "Open team chat"}
        aria-expanded={isChatDrawerOpen}
        className="paper-sheet absolute right-2 top-3 z-20 grid h-11 w-11 cursor-pointer place-items-center hover:bg-[color:var(--surface-hover)] lg:bottom-4 lg:right-4 lg:top-auto"
      >
        <MessageSquare className="h-5 w-5" />
      </button>

      {!loading && nodes.length === 0 && zones.length === 0 && activeTool === "select" && (
        <div className="pointer-events-none absolute inset-0 z-10 grid place-items-center p-6 text-center text-[color:var(--mat-ink)]">
          <div>
            <p className="text-2xl font-semibold">This desk is empty</p>
            <p className="mt-2 text-base">
              {canEditCanvas ? "Pick a tool below and put down the first note." : "Notes will show up here as your team adds them."}
            </p>
          </div>
        </div>
      )}
      {/* CanvasChatDrawer — presentational open/close, reuses existing chat components */}
      <CanvasChatDrawer
        workspaceId={workspaceId}
        open={isChatDrawerOpen}
        onClose={() => setIsChatDrawerOpen(false)}
        currentUser={currentUser}
      />
    </div>
  );
}
