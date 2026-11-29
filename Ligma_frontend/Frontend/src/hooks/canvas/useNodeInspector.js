import { useCallback, useEffect } from "react";
import { updateNodeDataLocally, updateCanvasNode, deleteCanvasNode, unlockCanvasNode, lockCanvasNode, updateCanvasNodePermissions } from "../../redux/canvasSlice";
import { toast } from "sonner";
import { COLOR_FIELDS } from "../../components/canvas/canvasConfig";
import { computeNodePermissions } from "../useNodePermissions";
import { fetchWorkspaceMembers } from "../../redux/memberSlice";

export default function useNodeInspector(ctx) {
  const {
    dispatch,
    selectedNode,
    selectedNodePermissions,
    workspaceId,
    emit,
    colorEmitTimersRef,
    colorTimersRef,
    latestNodesRef,
    nodesMap,
    selectedNodeIds,
    workspaceRole,
    currentUser,
    setSelectedNodeIds,
    isLead,
    isPermissionsOpen,
    setDraftAllowedUserIds,
    draftAllowedUserIds,
    setSavingPermissions,
    setIsPermissionsOpen,
  } = ctx;

  const handleInspectorChange = useCallback(
    (field, value) => {
      if (!selectedNode) return;
      if (!selectedNodePermissions.canEdit) return;

      const nodeId = selectedNode.id;

      // Instant UI update (local)
      dispatch(
        updateNodeDataLocally({
          nodeId,
          patch: { [field]: value },
        }),
      );

      // Throttled live broadcast (leading + trailing) so no value gets dropped
      if (!colorEmitTimersRef.current[nodeId]) {
        emit("canvas:data", { workspaceId, nodeId, patch: { [field]: value } });
        colorEmitTimersRef.current[nodeId] = {
          timer: setTimeout(() => {
            const pending = colorEmitTimersRef.current[nodeId]?.pending;
            delete colorEmitTimersRef.current[nodeId];
            if (pending) {
              emit("canvas:data", { workspaceId, nodeId, patch: pending });
            }
          }, 60),
          pending: null,
        };
      } else {
        colorEmitTimersRef.current[nodeId].pending = { [field]: value };
      }
      const timerKey = nodeId;

      // Cancel previous debounce timer (unchanged — this still persists to DB)
      if (colorTimersRef.current[timerKey]) {
        clearTimeout(colorTimersRef.current[timerKey]);
      }

      // Wait until user stops moving color picker, then persist + broadcast final state
      colorTimersRef.current[timerKey] = setTimeout(async () => {
        const latestNode = latestNodesRef.current[nodeId];

        if (!latestNode) return;

        const result = await dispatch(
          updateCanvasNode({
            workspaceId,
            nodeId,
            payload: {
              data: latestNode.data,
            },
          }),
        );

        if (updateCanvasNode.rejected.match(result)) {
          toast.error(result.payload || "Failed to update node");
        } else {
          emit("node:data:commit", {
            workspaceId,
            nodeId,
            data: latestNode.data,
          });
        }

        delete colorTimersRef.current[timerKey];
      }, 800);
    },
    [
      dispatch,
      selectedNode,
      selectedNodePermissions.canEdit,
      workspaceId,
      emit, colorEmitTimersRef, colorTimersRef, latestNodesRef],
  );

  const inspectorColors = selectedNode
    ? COLOR_FIELDS[selectedNode.type] || []
    : [];

  // const overlayStyle = selectedNodeBounds
  //   ? {
  //     left: `${selectedNodeBounds.x * viewport.scale + viewport.x}px`,
  //     top: `${selectedNodeBounds.y * viewport.scale + viewport.y}px`,
  //     width: `${selectedNodeBounds.width * viewport.scale}px`,
  //     height: `${selectedNodeBounds.height * viewport.scale}px`,
  //   }
  //   : null;

  const handleDeleteSelected = useCallback(async () => {
    if (!selectedNodeIds.length) return;
    for (const nodeId of selectedNodeIds) {
      const node = nodesMap[nodeId];
      const permissions = computeNodePermissions(
        node,
        workspaceRole,
        currentUser?.id,
      );
      if (!permissions.canDelete) {
        toast.error("You don't have permission to delete this node");
        return;
      }
      const result = await dispatch(deleteCanvasNode({ workspaceId, nodeId }));
      if (deleteCanvasNode.rejected.match(result)) {
        toast.error(result.payload || "Failed to delete node");
        return;
      }
    }

    setSelectedNodeIds([]);
  }, [
    dispatch,
    nodesMap,
    selectedNodeIds,
    workspaceId,
    workspaceRole,
    currentUser?.id, setSelectedNodeIds]);

  const handleToggleSelectedNodeLock = useCallback(async () => {
    if (!selectedNode?.id || !isLead) return;

    const thunk = selectedNode.locked ? unlockCanvasNode : lockCanvasNode;
    const result = await dispatch(
      thunk({ workspaceId, nodeId: selectedNode.id }),
    );
    if (thunk.rejected.match(result)) {
      toast.error(result.payload || "Failed to update lock state");
    }
  }, [dispatch, isLead, selectedNode, workspaceId]);


  // Fetch members once when the dialog is opened
  useEffect(() => {
    if (isPermissionsOpen && workspaceId) {
      dispatch(fetchWorkspaceMembers({ workspaceId, force: true }));
    }
  }, [isPermissionsOpen, workspaceId, dispatch]);


  // Seed the draft selection from the currently-selected node whenever the dialog opens
  useEffect(() => {
    if (isPermissionsOpen && selectedNode) {
      setDraftAllowedUserIds(selectedNode.allowedUserIds || []);
    }
  }, [isPermissionsOpen, selectedNode, setDraftAllowedUserIds]);

  const toggleDraftPermission = useCallback((userId) => {
    setDraftAllowedUserIds((prev) =>
      prev.includes(userId)
        ? prev.filter((id) => id !== userId)
        : [...prev, userId],
    );
  }, [setDraftAllowedUserIds]);

  const handleSavePermissions = useCallback(async () => {
    if (!selectedNode?.id || !isLead) return;
    setSavingPermissions(true);

    const result = await dispatch(
      updateCanvasNodePermissions({
        workspaceId,
        nodeId: selectedNode.id,
        payload: { allowedUserIds: draftAllowedUserIds },
      }),
    );

    setSavingPermissions(false);

    if (updateCanvasNodePermissions.rejected.match(result)) {
      toast.error(result.payload || "Failed to update permissions");
      return;
    }

    toast.success("Permissions updated");
    setIsPermissionsOpen(false);
  }, [dispatch, draftAllowedUserIds, isLead, selectedNode, workspaceId, setIsPermissionsOpen, setSavingPermissions]);

  return {
    handleInspectorChange,
    inspectorColors,
    handleDeleteSelected,
    handleToggleSelectedNodeLock,
    toggleDraftPermission,
    handleSavePermissions,
  };
}
