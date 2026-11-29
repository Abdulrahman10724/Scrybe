// Overlays anchored to nodes: focus highlight, hover tooltip and
// "<name> is editing" badges for other users' edit locks.
export default function CanvasNodeBadges({
  viewport,
  selectedNode,
  focusedNodeId,
  selectedNodeBounds,
  hoveredTooltip,
  hoveredBounds,
  remoteEditLocks,
  nodesMap,
}) {
  return (
    <>
      {focusedNodeId &&
      selectedNodeBounds &&
      selectedNode?.id === focusedNodeId ? (
        <div
          className="pointer-events-none absolute z-20 rounded-3xl border-2 border-[color:var(--accent)] shadow-[0_0_0_8px_rgba(99,102,241,0.12)] animate-pulse"
          style={{
            left: `${selectedNodeBounds.x * viewport.scale + viewport.x - 10}px`,
            top: `${selectedNodeBounds.y * viewport.scale + viewport.y - 10}px`,
            width: `${selectedNodeBounds.width * viewport.scale + 20}px`,
            height: `${selectedNodeBounds.height * viewport.scale + 20}px`,
          }}
        />
      ) : null}

      {hoveredTooltip && hoveredBounds && (
        <div
          className="pointer-events-none absolute z-30 rounded-lg border border-[color:var(--border)] bg-[color:var(--bg-surface)] px-3 py-2 text-xs text-[color:var(--text-primary)] shadow-lg"
          style={{
            left: `${hoveredBounds.x * viewport.scale + viewport.x}px`,
            top: `${Math.max(8, hoveredBounds.y * viewport.scale + viewport.y - 36)}px`,
          }}
        >
          {hoveredTooltip}
        </div>
      )}

      {/* Other users' soft edit locks */}
      {Object.entries(remoteEditLocks).map(([nodeId, lock]) => {
        const node = nodesMap[nodeId];
        if (!node) return null;
        return (
          <div
            key={`edit-lock-${nodeId}`}
            className="pointer-events-none absolute z-20 rounded-full bg-[color:var(--warning)] px-2 py-0.5 text-[11px] font-semibold text-white shadow"
            style={{
              left: `${node.x * viewport.scale + viewport.x}px`,
              top: `${node.y * viewport.scale + viewport.y - 24}px`,
            }}
          >
            {lock.name || "Someone"} is editing
          </div>
        );
      })}
    </>
  );
}
