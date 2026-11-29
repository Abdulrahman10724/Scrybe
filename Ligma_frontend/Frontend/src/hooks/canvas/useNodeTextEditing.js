import { useCallback, useEffect } from "react";
import { computeNodePermissions } from "../useNodePermissions";
import { NODE_TEXT_KEYS } from "../../components/canvas/canvasConfig";
import { updateCanvasNode, upsertNodeLocally } from "../../redux/canvasSlice";
import { toast } from "sonner";

export default function useNodeTextEditing(ctx) {
  const {
    dispatch,
    editingNodeId,
    editingValue,
    nodesMap,
    workspaceId,
    workspaceRole,
    currentUser,
    savingTextRef,
    textEmitTimerRef,
    pendingTextValueRef,
    setEditingNodeId,
    getNodeTextValue,
    remoteEditLocks,
    emitWithAck,
    setSelectedNodeIds,
    setEditingValue,
    selectedNode,
    prevEditingNodeIdRef,
  } = ctx;

  const handleEditorSave = useCallback(async () => {
    if (!editingNodeId || savingTextRef.current) return;
    savingTextRef.current = true;

    // Cancel any in-flight live-typing broadcast so a stale value can't
    // overwrite the just-committed correct text on remote clients
    if (textEmitTimerRef.current) {
      clearTimeout(textEmitTimerRef.current);
      textEmitTimerRef.current = null;
    }
    pendingTextValueRef.current = null;

    const node = nodesMap[editingNodeId];
    if (!node) {
      savingTextRef.current = false;
      return;
    }

    if (!computeNodePermissions(node, workspaceRole, currentUser?.id).canEdit) {
      savingTextRef.current = false;
      setEditingNodeId(null);
      return;
    }

    const textKey = NODE_TEXT_KEYS[node.type];
    const nextData = { ...(node.data || {}), [textKey]: editingValue };

    const result = await dispatch(
      updateCanvasNode({
        workspaceId,
        nodeId: editingNodeId,
        // The text version we started editing from; the server refuses
        // (409) if someone saved newer text meanwhile.
        payload: { data: nextData, expectedTextVersion: node.textVersion ?? 0 },
      }),
    );

    savingTextRef.current = false;

    if (updateCanvasNode.rejected.match(result)) {
      if (result.meta?.conflict) {
        // Keep their text: show the latest version instead of overwriting.
        if (result.meta.node) dispatch(upsertNodeLocally(result.meta.node));
        toast.warning("This note was changed by someone else while you were editing. Showing the latest text.");
        setEditingNodeId(null);
        return;
      }
      toast.error(result.payload || "Failed to update node");
      return;
    }

    setEditingNodeId(null);
  }, [
    dispatch,
    editingNodeId,
    editingValue,
    nodesMap,
    workspaceId,
    workspaceRole,
    currentUser?.id, pendingTextValueRef, savingTextRef, setEditingNodeId, textEmitTimerRef]);

  const handleNodeDoubleClick = useCallback(
    async (nodeId) => {
      const node = nodesMap[nodeId];
      if (!node) return;
      if (!computeNodePermissions(node, workspaceRole, currentUser?.id).canEdit)
        return;

      // Someone else is editing this node's text: their editor wins.
      const heldBy = remoteEditLocks[nodeId];
      if (heldBy) {
        toast.info(`${heldBy.name || "Someone"} is editing this note.`);
        return;
      }
      const lock = await emitWithAck("canvas:editing", { workspaceId, nodeId });
      if (lock && lock.ok === false && lock.reason === "locked") {
        toast.info(`${lock.holder?.name || "Someone"} is editing this note.`);
        return;
      }
      // No ack (offline): edit anyway; the textVersion check protects saves.

      setSelectedNodeIds([nodeId]);
      setEditingNodeId(nodeId);
      setEditingValue(getNodeTextValue(node));
    },
    // emitWithAck is recreated every render; it has no state of its own.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [getNodeTextValue, nodesMap, workspaceRole, currentUser?.id, remoteEditLocks, workspaceId],
  );

  useEffect(() => {
    const previous = prevEditingNodeIdRef.current;
    if (previous && previous !== editingNodeId) {
      // selection changed away from the node that was being edited — flush it
      handleEditorSave();
    }
    prevEditingNodeIdRef.current = editingNodeId;
  }, [selectedNode?.id]); // eslint-disable-line react-hooks/exhaustive-deps

  const handleEditorKeyDown = useCallback(
    async (event) => {
      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        await handleEditorSave();
      }

      if (event.key === "Escape") {
        setEditingNodeId(null);
      }
    },
    [handleEditorSave, setEditingNodeId],
  );

  return {
    handleEditorSave,
    handleNodeDoubleClick,
    handleEditorKeyDown,
  };
}
