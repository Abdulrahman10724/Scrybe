import { useCallback } from "react";
import { computeNodePermissions } from "../useNodePermissions";
import { NODE_TEXT_KEYS } from "../../components/canvas/canvasConfig";
import { isPlaceholderText } from "../../lib/canvas/note-paper";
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
    emit,
    emitWithAck,
    setSelectedNodeIds,
    setEditingValue,
  } = ctx;

  // What the editor starts with: starter text shows as an empty field.
  const getEditableText = useCallback(
    (node) => {
      const text = getNodeTextValue(node);
      return isPlaceholderText(text) ? "" : text;
    },
    [getNodeTextValue],
  );

  // Cancel the live-typing broadcast so a late value can't overwrite the
  // final text on teammates' screens.
  const stopLiveTyping = useCallback(() => {
    clearTimeout(textEmitTimerRef.current);
    textEmitTimerRef.current = null;
    pendingTextValueRef.current = null;
  }, [pendingTextValueRef, textEmitTimerRef]);

  // Close without saving. Teammates may have seen the typing live, so their
  // screens get the stored text back.
  const discardEdit = useCallback(() => {
    stopLiveTyping();
    const node = nodesMap[editingNodeId];
    if (node) {
      emit("canvas:text", { workspaceId, nodeId: node.id, value: getNodeTextValue(node) });
    }
    setEditingNodeId(null);
  }, [editingNodeId, emit, getNodeTextValue, nodesMap, setEditingNodeId, stopLiveTyping, workspaceId]);

  // Resolves to true once the editor is closed, false if the text could not
  // be saved; the editor then stays open with the text still in it.
  const saveText = useCallback(async () => {
    const node = nodesMap[editingNodeId];
    if (!node || !computeNodePermissions(node, workspaceRole, currentUser?.id).canEdit) {
      stopLiveTyping();
      setEditingNodeId(null);
      return true;
    }
    if (editingValue === getEditableText(node)) {
      discardEdit();
      return true;
    }

    stopLiveTyping();
    const textKey = NODE_TEXT_KEYS[node.type];
    const result = await dispatch(
      updateCanvasNode({
        workspaceId,
        nodeId: editingNodeId,
        // The text version we started editing from; the server refuses
        // (409) if someone saved newer text meanwhile.
        payload: {
          data: { ...(node.data || {}), [textKey]: editingValue },
          expectedTextVersion: node.textVersion ?? 0,
        },
      }),
    );

    if (updateCanvasNode.rejected.match(result)) {
      if (!result.meta?.conflict) {
        toast.error(result.payload || "Failed to update node");
        return false;
      }
      // Keep their text: show the latest version instead of overwriting.
      if (result.meta.node) dispatch(upsertNodeLocally(result.meta.node));
      toast.warning("This note was changed by someone else while you were editing. Showing the latest text.");
    }

    setEditingNodeId(null);
    return true;
  }, [
    dispatch,
    discardEdit,
    editingNodeId,
    editingValue,
    getEditableText,
    nodesMap,
    setEditingNodeId,
    stopLiveTyping,
    workspaceId,
    workspaceRole,
    currentUser?.id,
  ]);

  // Blur, Enter and a click on the mat can all ask for the same save: they
  // share one request and its outcome.
  const handleEditorSave = useCallback(() => {
    if (!editingNodeId) return Promise.resolve(true);
    if (!savingTextRef.current) {
      savingTextRef.current = saveText().finally(() => {
        savingTextRef.current = null;
      });
    }
    return savingTextRef.current;
  }, [editingNodeId, saveText, savingTextRef]);

  const openEditor = useCallback(
    (node) => {
      setSelectedNodeIds([node.id]);
      setEditingNodeId(node.id);
      setEditingValue(getEditableText(node));
    },
    [getEditableText, setEditingNodeId, setEditingValue, setSelectedNodeIds],
  );

  // A node made a moment ago: nobody else can be editing it, so the editor
  // opens without waiting for the lock.
  const openNewNodeEditor = useCallback(
    (node) => {
      openEditor(node);
      emit("canvas:editing", { workspaceId, nodeId: node.id });
    },
    [emit, openEditor, workspaceId],
  );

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

      openEditor(node);
    },
    // emitWithAck is recreated every render; it has no state of its own.
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [openEditor, nodesMap, workspaceRole, currentUser?.id, remoteEditLocks, workspaceId],
  );

  const handleEditorKeyDown = useCallback(
    async (event) => {
      if (event.nativeEvent.isComposing) return;

      if (event.key === "Enter" && !event.shiftKey) {
        event.preventDefault();
        await handleEditorSave();
      }

      if (event.key === "Escape") {
        discardEdit();
      }
    },
    [discardEdit, handleEditorSave],
  );

  return {
    handleEditorSave,
    handleNodeDoubleClick,
    handleEditorKeyDown,
    openNewNodeEditor,
  };
}
