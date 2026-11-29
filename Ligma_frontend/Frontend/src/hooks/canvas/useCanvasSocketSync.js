import { useEffect } from "react";
import { applyNodeUpdatesLocally, upsertNodeLocally, removeNodeLocally } from "../../redux/canvasSlice";
import { createFrameBatcher, mergeNodeUpdates } from "../../lib/realtime/frame-batcher";
import { NODE_TEXT_KEYS } from "../../components/canvas/canvasConfig";

export default function useCanvasSocketSync(ctx) {
  const {
    currentUser,
    dispatch,
    off,
    on,
    workspaceId,
    emitWithAck,
    latestNodesRef,
    editingNodeIdRef,
    setEditingValue,
    setRemoteDraft,
    setRemoteCursors,
    setRemoteEditLocks,
    editingNodeId,
    emit,
  } = ctx;

  useEffect(() => {
    // Remote drag/resize/data/text updates are applied in one store update
    // per animation frame; remote cursors in one state update per frame.
    const nodeUpdates = createFrameBatcher((updates) => {
      dispatch(applyNodeUpdatesLocally(mergeNodeUpdates(updates)));
    });
    const cursorUpdates = createFrameBatcher((cursors) => {
      setRemoteCursors((previous) => {
        const next = { ...previous };
        for (const cursor of cursors) next[cursor.userId] = cursor;
        return next;
      });
    });

    const handleNodeCreated = (payload) => {
      if (
        payload?.workspaceId !== workspaceId ||
        payload?.actorId === currentUser?.id
      )
        return;
      if (payload?.node) {
        nodeUpdates.flush();
        dispatch(upsertNodeLocally(payload.node));
      }
    };

    const handleNodeUpdated = (payload) => {
      if (
        payload?.workspaceId !== workspaceId ||
        payload?.actorId === currentUser?.id
      )
        return;
      if (payload?.node) {
        nodeUpdates.flush();
        dispatch(upsertNodeLocally(payload.node));
      }
    };

    const handleNodeLocked = (payload) => {
      if (
        payload?.workspaceId !== workspaceId ||
        payload?.actorId === currentUser?.id
      )
        return;
      if (payload?.node) {
        nodeUpdates.flush();
        dispatch(upsertNodeLocally(payload.node));
      }
    };

    const handleNodeUnlocked = (payload) => {
      if (
        payload?.workspaceId !== workspaceId ||
        payload?.actorId === currentUser?.id
      )
        return;
      if (payload?.node) {
        nodeUpdates.flush();
        dispatch(upsertNodeLocally(payload.node));
      }
    };

    const handleNodePermissionsUpdated = (payload) => {
      if (
        payload?.workspaceId !== workspaceId ||
        payload?.actorId === currentUser?.id
      )
        return;
      if (payload?.node) {
        nodeUpdates.flush();
        dispatch(upsertNodeLocally(payload.node));
      }
    };

    const handleNodeDeleted = (payload) => {
      if (
        payload?.workspaceId !== workspaceId ||
        payload?.actorId === currentUser?.id
      )
        return;
      if (payload?.nodeId) {
        nodeUpdates.flush();
        dispatch(removeNodeLocally(payload.nodeId));
      }
    };

    const handleNodeDrag = (payload) => {
      if (
        payload?.workspaceId !== workspaceId ||
        payload?.actorId === currentUser?.id
      )
        return;
      if (
        payload?.nodeId &&
        typeof payload?.x === "number" &&
        typeof payload?.y === "number"
      ) {
        nodeUpdates.push({ nodeId: payload.nodeId, x: payload.x, y: payload.y });
      }
    };

    const handleNodeText = (payload) => {
      if (
        payload?.workspaceId !== workspaceId ||
        payload?.actorId === currentUser?.id
      )
        return;
      if (payload?.nodeId && typeof payload?.value === "string") {
        const node = latestNodesRef.current[payload.nodeId];
        if (!node) return;
        const textKey = NODE_TEXT_KEYS[node.type];
        nodeUpdates.push({ nodeId: payload.nodeId, patch: { [textKey]: payload.value } });

        // Collaborative live-sync: if we are ALSO currently editing this exact
        // node, mirror the incoming keystroke into our own textarea so both
        // editors see each other's changes in real time instead of only
        // after save (Google-Docs-style live preview).
        if (editingNodeIdRef.current === payload.nodeId) {
          setEditingValue(payload.value);
        }
      }
    };
    const handleNodeResize = (payload) => {
      if (
        payload?.workspaceId !== workspaceId ||
        payload?.actorId === currentUser?.id
      )
        return;
      if (payload?.nodeId) {
        nodeUpdates.push({ nodeId: payload.nodeId, x: payload.x, y: payload.y, patch: payload.data || {} });
      }
    };

    const handleRemoteDraft = (payload) => {
      if (
        payload?.workspaceId !== workspaceId ||
        payload?.actorId === currentUser?.id
      )
        return;
      setRemoteDraft(payload?.draft || null);
    };
    const handleNodeData = (payload) => {
      if (
        payload?.workspaceId !== workspaceId ||
        payload?.actorId === currentUser?.id
      )
        return;
      if (payload?.nodeId && payload?.patch) {
        nodeUpdates.push({ nodeId: payload.nodeId, patch: payload.patch });
      }
    };

    const handleCursor = (payload) => {
      if (
        payload?.workspaceId !== workspaceId ||
        payload?.userId === currentUser?.id
      )
        return;
      if (typeof payload?.x !== "number" || typeof payload?.y !== "number")
        return;

      cursorUpdates.push(payload);
    };

    on("canvas:node-created", handleNodeCreated);
    on("canvas:node-updated", handleNodeUpdated);
    on("canvas:node-locked", handleNodeLocked);
    on("canvas:node-unlocked", handleNodeUnlocked);
    on("canvas:node-permissions-updated", handleNodePermissionsUpdated);
    on("canvas:node-deleted", handleNodeDeleted);
    on("canvas:drag", handleNodeDrag);
    on("canvas:resize", handleNodeResize);
    on("canvas:text", handleNodeText);
    on("canvas:draft", handleRemoteDraft);
    on("canvas:data", handleNodeData);
    on("workspace:cursor", handleCursor);

    // Soft edit locks of other users.
    const handleEditing = (payload) => {
      if (payload?.workspaceId !== workspaceId || payload.userId === currentUser?.id) return;
      setRemoteEditLocks((locks) => ({
        ...locks,
        [payload.nodeId]: { userId: payload.userId, name: payload.name, seenAt: Date.now() },
      }));
    };
    const handleEditingStopped = (payload) => {
      if (payload?.workspaceId !== workspaceId) return;
      setRemoteEditLocks((locks) => {
        if (!locks[payload.nodeId]) return locks;
        const next = { ...locks };
        delete next[payload.nodeId];
        return next;
      });
    };
    const replaceLocks = (locks = []) => {
      const next = {};
      for (const lock of locks) {
        if (lock.userId !== currentUser?.id) next[lock.nodeId] = { userId: lock.userId, name: lock.name, seenAt: Date.now() };
      }
      setRemoteEditLocks(next);
    };
    const handleEditingState = (payload) => {
      if (payload?.workspaceId === workspaceId) replaceLocks(payload.locks);
    };
    on("canvas:editing", handleEditing);
    on("canvas:editing-stopped", handleEditingStopped);
    on("canvas:editing-state", handleEditingState);
    emitWithAck("canvas:editing-list", { workspaceId }).then((response) => {
      if (response?.locks) replaceLocks(response.locks);
    });

    return () => {
      off("canvas:editing", handleEditing);
      off("canvas:editing-stopped", handleEditingStopped);
      off("canvas:editing-state", handleEditingState);
      off("canvas:node-created", handleNodeCreated);
      off("canvas:node-updated", handleNodeUpdated);
      off("canvas:node-locked", handleNodeLocked);
      off("canvas:node-unlocked", handleNodeUnlocked);
      off("canvas:node-permissions-updated", handleNodePermissionsUpdated);
      off("canvas:node-deleted", handleNodeDeleted);
      off("canvas:drag", handleNodeDrag);
      off("canvas:resize", handleNodeResize);
      off("canvas:text", handleNodeText);
      off("canvas:draft", handleRemoteDraft);
      off("canvas:data", handleNodeData);
      off("workspace:cursor", handleCursor);
      nodeUpdates.cancel();
      cursorUpdates.cancel();
    };
    // emitWithAck is recreated every render; the listeners only need it once.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [currentUser?.id, dispatch, off, on, workspaceId]);


  // A holder that vanished without releasing (crash, lost network) stops
  // heartbeating; drop its lock locally 35s after we last heard from it.
  useEffect(() => {
    const timer = setInterval(() => {
      setRemoteEditLocks((locks) => {
        const cutoff = Date.now() - 35000;
        const stale = Object.keys(locks).filter((nodeId) => locks[nodeId].seenAt < cutoff);
        if (!stale.length) return locks;
        const next = { ...locks };
        stale.forEach((nodeId) => delete next[nodeId]);
        return next;
      });
    }, 5000);
    return () => clearInterval(timer);
  }, [setRemoteEditLocks]);


  // While our editor is open: hold the lock (heartbeat every 10s), release
  // it when the editor closes.
  useEffect(() => {
    if (!editingNodeId) return undefined;
    const nodeId = editingNodeId;
    const heartbeat = setInterval(() => emit("canvas:editing", { workspaceId, nodeId }), 10000);
    return () => {
      clearInterval(heartbeat);
      emit("canvas:editing-stop", { workspaceId, nodeId });
    };
    // emit is recreated every render; only the node and workspace matter here.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [editingNodeId, workspaceId]);
}
