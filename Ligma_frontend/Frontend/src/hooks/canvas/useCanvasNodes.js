import { useEffect, useMemo, useCallback } from "react";
import { fetchCanvasNodes, clearCanvas } from "../../redux/canvasSlice";
import { fetchWorkspaceMembers } from "../../redux/memberSlice";
import { useNodePermissions } from "../useNodePermissions";
import { NODE_TEXT_KEYS, DEFAULT_NODE_DATA } from "../../components/canvas/canvasConfig";

export default function useCanvasNodes(ctx) {
  const {
    dispatch,
    workspaceId,
    nodesMap,
    selectedNodeIds,
    canEditWorkspace,
    off,
    on,
    setPresenceUsers,
  } = ctx;


  // Load nodes
  useEffect(() => {
    if (!workspaceId) return;
    const nodesRequest = dispatch(fetchCanvasNodes(workspaceId));
    dispatch(fetchWorkspaceMembers(workspaceId));
    return () => {
      // Leaving the canvas: drop an in-flight node load instead of letting it land.
      nodesRequest.abort();
      dispatch(clearCanvas());
    };
  }, [dispatch, workspaceId]);

  const nodes = useMemo(() => Object.values(nodesMap), [nodesMap]);

  const sortedNodes = useMemo(
    () =>
      [...nodes].sort(
        (a, b) => (a.parentNodeId ? 1 : 0) - (b.parentNodeId ? 1 : 0),
      ),
    [nodes],
  );

  const selectedNodeId = selectedNodeIds[0] || null;

  const selectedNode = selectedNodeId ? nodesMap[selectedNodeId] : null;

  const selectedNodePermissions = useNodePermissions(selectedNode);

  const canEditCanvas = canEditWorkspace;

  const getNodeTextValue = useCallback((node) => {
    if (!node) return "";
    const textKey = NODE_TEXT_KEYS[node.type];
    return node.data?.[textKey] || "";
  }, []);

  useEffect(() => {
    const handlePresence = (payload) => {
      if (payload?.workspaceId !== workspaceId) return;
      setPresenceUsers(payload?.users || []);
    };

    on("workspace:presence", handlePresence);
    return () => {
      off("workspace:presence", handlePresence);
    };
  }, [off, on, workspaceId, setPresenceUsers]);

  const getNodeBounds = useCallback((node) => {
    if (!node) return null;

    const data = node.data || {};
    if (node.type === "circle") {
      const radius = data.radius || DEFAULT_NODE_DATA.circle.radius;
      return {
        x: node.x - radius,
        y: node.y - radius,
        width: radius * 2,
        height: radius * 2,
      };
    }

    if (node.type === "line") {
      const dx = data.dx ?? DEFAULT_NODE_DATA.line.dx;
      const dy = data.dy ?? DEFAULT_NODE_DATA.line.dy;
      return {
        x: node.x + Math.min(0, dx),
        y: node.y + Math.min(0, dy),
        width: Math.max(1, Math.abs(dx)),
        height: Math.max(1, Math.abs(dy)),
      };
    }

    if (node.type === "text") {
      return {
        x: node.x,
        y: node.y,
        width: data.width || DEFAULT_NODE_DATA.text.width,
        height: data.height || DEFAULT_NODE_DATA.text.height,
      };
    }

    if (node.type === "sticky") {
      return {
        x: node.x,
        y: node.y,
        width: data.width || DEFAULT_NODE_DATA.sticky.width,
        height: data.height || DEFAULT_NODE_DATA.sticky.height,
      };
    }

    if (
      node.type === "rectangle" ||
      node.type === "diamond" ||
      node.type === "triangle"
    ) {
      return {
        x: node.x,
        y: node.y,
        width:
          data.width ||
          DEFAULT_NODE_DATA[node.type]?.width ||
          DEFAULT_NODE_DATA.rectangle.width,
        height:
          data.height ||
          DEFAULT_NODE_DATA[node.type]?.height ||
          DEFAULT_NODE_DATA.rectangle.height,
      };
    }

    return null;
  }, []);

  const selectedNodeBounds = useMemo(
    () => getNodeBounds(selectedNode),
    [getNodeBounds, selectedNode],
  );

  return {
    nodes,
    sortedNodes,
    selectedNodeId,
    selectedNode,
    selectedNodePermissions,
    canEditCanvas,
    getNodeTextValue,
    getNodeBounds,
    selectedNodeBounds,
  };
}
