import { useEffect } from "react";
import { deleteCanvasNode, createCanvasNode } from "../../redux/canvasSlice";
import { toast } from "sonner";

export default function useCanvasShortcuts(ctx) {
  const {
    canEditCanvas,
    dispatch,
    editingNodeId,
    nodes,
    nodesMap,
    selectedNodeId,
    selectedNodeIds,
    workspaceId,
    setSelectedNodeIds,
    clipboardNodeRef,
    activeTool,
    setActiveTool,
    latestNodesRef,
    editingNodeIdRef,
  } = ctx;

  useEffect(() => {
    const handleShortcuts = async (event) => {
      const target = event.target;
      const isTextEditingTarget =
        target instanceof HTMLTextAreaElement ||
        target instanceof HTMLInputElement ||
        target?.isContentEditable ||
        Boolean(editingNodeId);

      if (isTextEditingTarget) {
        return;
      }

      const isMeta = event.ctrlKey || event.metaKey;
      const key = event.key.toLowerCase();

      if (key === "escape") {
        event.preventDefault();
        setSelectedNodeIds([]);
        setActiveTool("select");
        return;
      }

      if (!canEditCanvas) {
        return;
      }

      if (key === "delete" || key === "backspace") {
        if (!selectedNodeIds.length) return;
        event.preventDefault();
        const ids = [...selectedNodeIds];
        for (const nodeId of ids) {
          const result = await dispatch(
            deleteCanvasNode({ workspaceId, nodeId }),
          );
          if (deleteCanvasNode.rejected.match(result)) {
            toast.error(result.payload || "Failed to delete node");
            break;
          }
        }
        setSelectedNodeIds([]);
        return;
      }

      if (isMeta && key === "a") {
        event.preventDefault();
        setSelectedNodeIds(nodes.map((node) => node.id));
        return;
      }

      if (isMeta && key === "c") {
        if (!selectedNodeId) return;
        event.preventDefault();
        clipboardNodeRef.current = nodesMap[selectedNodeId] || null;
        return;
      }

      const createDuplicate = async () => {
        const source = clipboardNodeRef.current;
        if (!source) return;

        const payload = {
          type: source.type,
          x: Math.round((source.x || 0) + 24),
          y: Math.round((source.y || 0) + 24),
          data: { ...(source.data || {}) },
        };

        const result = await dispatch(
          createCanvasNode({ workspaceId, payload }),
        );
        if (createCanvasNode.rejected.match(result)) {
          toast.error(result.payload || "Failed to duplicate node");
        }
      };

      if (isMeta && key === "v") {
        event.preventDefault();
        await createDuplicate();
        return;
      }

      if (isMeta && key === "d") {
        if (!selectedNodeId) return;
        event.preventDefault();
        clipboardNodeRef.current = nodesMap[selectedNodeId] || null;
        await createDuplicate();
      }
    };

    window.addEventListener("keydown", handleShortcuts);
    return () => window.removeEventListener("keydown", handleShortcuts);
  }, [
    canEditCanvas,
    dispatch,
    editingNodeId,
    nodes,
    nodesMap,
    selectedNodeId,
    selectedNodeIds,
    workspaceId, clipboardNodeRef, setActiveTool, setSelectedNodeIds]);

  useEffect(() => {
    if (!canEditCanvas && activeTool !== "select") {
      setActiveTool("select");
    }
  }, [activeTool, canEditCanvas, setActiveTool]);

  useEffect(() => {
    latestNodesRef.current = nodesMap;
  }, [nodesMap, latestNodesRef]);

  useEffect(() => {
    editingNodeIdRef.current = editingNodeId;
  }, [editingNodeId, editingNodeIdRef]);
}
