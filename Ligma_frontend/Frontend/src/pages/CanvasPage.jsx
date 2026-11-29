import { MessageSquare, Loader2, Trash2 } from "lucide-react";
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
    gridLines,
    sortedNodes,
    nodeHandlers,
    draggingNodeId,
    getNodeBounds,
    dragLayerRef,
    commitViewport,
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
    inspectorColors,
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
    gridColor,
    buildPresetData,
    draftRectRef,
    draftPolygonRef,
    draftTextRectRef,
    draftTextLabelRef,
    draftCircleRef,
    draftLineRef,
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
      className="relative w-full h-full overflow-hidden bg-[color:var(--canvas-background)]"
    >
      {/* Loading Overlay */}
      {loading && (
        <div className="absolute inset-0 z-30 flex items-center justify-center bg-[color:var(--bg-primary)]/80 backdrop-blur-sm">
          <div className="flex items-center gap-2 text-[color:var(--text-secondary)]">
            <Loader2 className="w-5 h-5 animate-spin" />
            <span className="text-sm">Loading canvas…</span>
          </div>
        </div>
      )}

      {/* Delete button for selected node */}
      {selectedNodeIds.length > 0 && canEditCanvas && (
        <div className="absolute top-[72px] right-2 md:top-4 md:right-4 z-20">
          <button
            onClick={handleDeleteSelected}
            className="flex items-center gap-2 px-3 py-2 rounded-lg bg-[color:var(--bg-surface)] border border-[color:var(--border)] text-[color:var(--danger)] text-sm font-medium shadow-md hover:bg-[color:var(--danger)]/10 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
            Delete node
          </button>
        </div>
      )}

      {/* Cursor hint when tool is active */}
      {activeTool !== "select" && (
        <div className="absolute top-[64px] md:top-[84px] left-1/2 -translate-x-1/2 z-20 pointer-events-none">
          <span className="bg-[color:var(--accent)] text-white text-xs font-medium px-3 py-1.5 rounded-full shadow-md">
            Drag to draw · tap to place {activeTool}
          </span>
        </div>
      )}

      <ToolStylePanel
        tool={activeTool}
        strokeColor={toolStrokeColor}
        onStrokeColorChange={setToolStrokeColor}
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
        gridLines={gridLines}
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
        arrowDraft={arrowDraft}
        arrowShapeRef={arrowShapeRef}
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
        gridColor={gridColor}
        buildPresetData={buildPresetData}
        draftRectRef={draftRectRef}
        draftPolygonRef={draftPolygonRef}
        draftTextRectRef={draftTextRectRef}
        draftTextLabelRef={draftTextLabelRef}
        draftCircleRef={draftCircleRef}
        draftLineRef={draftLineRef}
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
      />

      <NodeInspectorPanel
        selectedNode={selectedNode}
        selectedNodeBounds={selectedNodeBounds}
        editingNodeId={editingNodeId}
        inspectorMin={inspectorMin}
        selectedNodePermissions={selectedNodePermissions}
        inspectorColors={inspectorColors}
        setInspectorMin={setInspectorMin}
        setSelectedNodeIds={setSelectedNodeIds}
        handleNodeDoubleClick={handleNodeDoubleClick}
        handleInspectorChange={handleInspectorChange}
      />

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
        activeColor={toolFillColor}
        onColorChange={setToolFillColor}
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
      {/* Zoom indicator */}
      <div className="hidden sm:block absolute bottom-6 right-16 z-10 text-xs text-[color:var(--foreground-muted)] bg-[color:var(--surface)] border border-[color:var(--border)] rounded-lg px-2.5 py-1.5 shadow-sm font-mono select-none">
        {Math.round(viewport.scale * 100)}%
      </div>

      {/* Chat drawer toggle button — bottom-right, does not overlap zoom controls */}
      <button
        type="button"
        onClick={() => setIsChatDrawerOpen((v) => !v)}
        title={isChatDrawerOpen ? "Close team chat" : "Open team chat"}
        aria-label={isChatDrawerOpen ? "Close team chat" : "Open team chat"}
        className={[
          "absolute bottom-6 right-4 z-20 w-9 h-9 rounded-xl flex items-center justify-center border shadow-[var(--shadow-sm)] transition-all duration-150",
          isChatDrawerOpen
            ? "bg-[color:var(--primary)] border-[color:var(--primary)] text-[color:var(--primary-foreground)]"
            : "bg-[color:var(--surface)] border-[color:var(--border)] text-[color:var(--foreground-secondary)] hover:border-[color:var(--primary)]/50 hover:text-[color:var(--primary)]",
        ].join(" ")}
      >
        <MessageSquare className="w-4 h-4" />
      </button>

      {/* Empty state */}
      {!loading && nodes.length === 0 && (
        <div className="absolute inset-0 z-10 pointer-events-none flex flex-col items-center justify-center gap-3">
          <p className="text-[color:var(--text-secondary)] text-sm font-medium opacity-60">
            Select a tool and click to place your first node
          </p>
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
