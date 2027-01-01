import { getPersonColor } from "../../../lib/person-color";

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
  getNodeBounds,
}) {
  const toScreen = (x, y) => ({ left: x * viewport.scale + viewport.x, top: y * viewport.scale + viewport.y });

  return (
    <>
      {focusedNodeId && selectedNodeBounds && selectedNode?.id === focusedNodeId && (
        <div
          className="pointer-events-none absolute z-20 rounded-[6px] border-[3px] border-dashed border-[color:var(--note)]"
          style={{
            ...toScreen(selectedNodeBounds.x, selectedNodeBounds.y),
            width: selectedNodeBounds.width * viewport.scale + 24,
            height: selectedNodeBounds.height * viewport.scale + 24,
            margin: -12,
          }}
        />
      )}

      {hoveredTooltip && hoveredBounds && (
        <div
          role="status"
          className="tool-tray pointer-events-none absolute z-30 px-3 py-1.5 text-sm"
          style={{
            left: hoveredBounds.x * viewport.scale + viewport.x,
            top: Math.max(8, hoveredBounds.y * viewport.scale + viewport.y - 44),
          }}
        >
          {hoveredTooltip}
        </div>
      )}

      {/* Other users' soft edit locks */}
      {Object.entries(remoteEditLocks).map(([nodeId, lock]) => {
        const bounds = getNodeBounds(nodesMap[nodeId]);
        if (!bounds) return null;
        return (
          <div
            key={nodeId}
            className="pointer-events-none absolute z-20 -translate-y-full whitespace-nowrap rounded-[3px] px-2 py-0.5 text-sm font-medium text-[#14211E]"
            style={{ ...toScreen(bounds.x, bounds.y), marginTop: -6, backgroundColor: getPersonColor(lock.userId) }}
          >
            {lock.name || "Someone"} is writing
          </div>
        );
      })}
    </>
  );
}
