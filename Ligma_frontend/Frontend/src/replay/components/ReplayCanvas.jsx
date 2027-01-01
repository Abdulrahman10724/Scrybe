import { useEffect, useRef, useState } from "react";
import { useSelector } from "react-redux";
import { Layer, Rect, Stage } from "react-konva";

import ArrowNode from "@/components/canvas/nodes/ArrowNode";
import ShapeNode from "@/components/canvas/nodes/ShapeNode";
import StickyNode from "@/components/canvas/nodes/StickyNode";
import TextNode from "@/components/canvas/nodes/TextNode";
import MatLayer from "@/components/canvas/stage/MatLayer";
import { fitView, getInset, getNodeBox, isInView } from "@/lib/history/view";
import { selectReplayNodes } from "../replaySlice";

// The live canvas' own note components, with every way to change them off.
const noop = () => {};
const READ_ONLY_HANDLERS = Object.freeze({
  onDragEnd: noop,
  onDragMove: noop,
  onClick: noop,
  onDoubleClick: noop,
  onTransform: noop,
  onTransformEnd: noop,
  onMouseEnter: noop,
  onMouseLeave: noop,
  onEndpointDragMove: noop,
  onEndpointDragEnd: noop,
});
const READ_ONLY_PERMISSIONS = Object.freeze({
  canView: true,
  canEdit: false,
  canMove: false,
  canResize: false,
  canDelete: false,
  canLock: false,
  isLocked: false,
});
const NODE_COMPONENTS = {
  sticky: StickyNode,
  text: TextNode,
  rectangle: ShapeNode,
  circle: ShapeNode,
  diamond: ShapeNode,
  triangle: ShapeNode,
  arrow: ArrowNode,
  line: ArrowNode,
};

function ReplayNode({ node }) {
  const Node = NODE_COMPONENTS[node.type];
  if (!Node) return null;
  return (
    <Node
      node={node}
      isSelected={false}
      canEdit={false}
      permissions={{ ...READ_ONLY_PERMISSIONS, isLocked: Boolean(node.locked) }}
      {...READ_ONLY_HANDLERS}
    />
  );
}

// Shows which note the current event is about.
function ChangedMark({ node, scale }) {
  const box = getNodeBox(node);
  const gap = 9 / scale;
  return (
    <Rect
      x={box.left - gap}
      y={box.top - gap}
      width={box.right - box.left + gap * 2}
      height={box.bottom - box.top + gap * 2}
      stroke="#FFD84A"
      strokeWidth={2.5 / scale}
      dash={[9 / scale, 6 / scale]}
      cornerRadius={4 / scale}
    />
  );
}

// The canvas as it was after the replay's current event.
export default function ReplayCanvas({ changedNodeId }) {
  const nodes = useSelector(selectReplayNodes);
  const containerRef = useRef(null);
  const [size, setSize] = useState(null);
  const [view, setView] = useState(null);

  useEffect(() => {
    const element = containerRef.current;
    const observer = new ResizeObserver(() => setSize({ width: element.clientWidth, height: element.clientHeight }));
    observer.observe(element);
    return () => observer.disconnect();
  }, []);

  // The view stays still while notes come and go, and moves only when one
  // would be out of sight.
  const fitted = view?.size === size ? view : null;
  if (size && (!fitted || !isInView(nodes, fitted, size, getInset(size)))) {
    const next = fitView(nodes, size, getInset(size));
    if (!fitted || next.x !== fitted.x || next.y !== fitted.y || next.scale !== fitted.scale) setView({ ...next, size });
  }

  const changedNode = nodes.find((node) => node.id === changedNodeId);

  return (
    <div ref={containerRef} className="absolute inset-0 select-none bg-[color:var(--mat)]">
      {size && view && (
        <Stage width={size.width} height={size.height} x={view.x} y={view.y} scaleX={view.scale} scaleY={view.scale} listening={false}>
          <MatLayer viewport={view} dimensions={size} />
          <Layer listening={false}>
            {nodes.map((node) => <ReplayNode key={node.id} node={node} />)}
            {changedNode && <ChangedMark node={changedNode} scale={view.scale} />}
          </Layer>
        </Stage>
      )}
    </div>
  );
}
