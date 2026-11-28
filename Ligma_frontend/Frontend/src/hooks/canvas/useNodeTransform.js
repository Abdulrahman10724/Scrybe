import { useCallback } from "react";
import { computeNodePermissions } from "../useNodePermissions";
import { MIN_DIMENSIONS, DEFAULT_NODE_DATA, snapArrowVector } from "../../components/canvas/canvasConfig";
import { updateNodeDataLocally, updateCanvasNode, updateNodePositionLocally } from "../../redux/canvasSlice";
import { toast } from "sonner";

export default function useNodeTransform(ctx) {
  const {
    dispatch,
    emit,
    nodesMap,
    workspaceId,
    workspaceRole,
    currentUser,
    scheduleNodeUpdate,
    transformEmitTimersRef,
    pendingNodeUpdatesRef,
    isShiftPressed,
  } = ctx;

  const handleNodeTransform = useCallback(
    (nodeId, target) => {
      const node = nodesMap[nodeId];
      if (!node) return;
      if (
        !computeNodePermissions(node, workspaceRole, currentUser?.id).canResize
      )
        return;

      const data = node.data || {};
      const scaleX = target.scaleX();
      const scaleY = target.scaleY();

      const min = MIN_DIMENSIONS[node.type] || { width: 40, height: 32 };
      const nextData = { ...data };
      if (node.type === "circle") {
        const nextRadius = Math.max(
          min.width / 2,
          Math.round(
            (data.radius || DEFAULT_NODE_DATA.circle.radius) *
              Math.max(scaleX, scaleY),
          ),
        );
        nextData.radius = nextRadius;
      } else if (node.type === "diamond" || node.type === "triangle") {
        const baseWidth =
          data.width || DEFAULT_NODE_DATA[node.type]?.width || 160;
        const baseHeight =
          data.height || DEFAULT_NODE_DATA[node.type]?.height || 160;
        const nextSize = Math.max(
          min.width,
          Math.max(baseWidth * scaleX, baseHeight * scaleY),
        );
        nextData.width = Math.round(nextSize);
        nextData.height = Math.round(nextSize);
      } else {
        const baseWidth =
          data.width || DEFAULT_NODE_DATA[node.type]?.width || 160;
        const baseHeight =
          data.height || DEFAULT_NODE_DATA[node.type]?.height || 100;
        let nextWidth = Math.max(min.width, Math.round(baseWidth * scaleX));
        let nextHeight = Math.max(min.height, Math.round(baseHeight * scaleY));

        if (node.type === "sticky" && min.maxAspect) {
          const ratio = nextWidth / nextHeight;
          if (ratio > min.maxAspect)
            nextWidth = Math.round(nextHeight * min.maxAspect);
          if (ratio < 1 / min.maxAspect)
            nextHeight = Math.round(nextWidth * min.maxAspect);
        }

        nextData.width = nextWidth;
        nextData.height = nextHeight;
      }

      // Reset scale immediately so x/y aren't combined with a stale scale
      // factor on the next drag tick (fixes left/top anchor jump).
      target.scaleX(1);
      target.scaleY(1);

      scheduleNodeUpdate(nodeId, {
        x: target.x(),
        y: target.y(),
        dataPatch: nextData,
      });

      // Throttle the broadcast so we don't flood the socket every frame
      if (transformEmitTimersRef.current[nodeId]) return;
      transformEmitTimersRef.current[nodeId] = setTimeout(() => {
        emit("canvas:resize", {
          workspaceId,
          nodeId,
          x: Math.round(target.x()),
          y: Math.round(target.y()),
          data: nextData,
        });
        delete transformEmitTimersRef.current[nodeId];
      }, 50); // ~20fps cap
    },
    [dispatch, emit, nodesMap, workspaceId, workspaceRole, currentUser?.id, transformEmitTimersRef],
  );

  const handleNodeTransformEnd = useCallback(
    async (nodeId, target) => {
      const node = nodesMap[nodeId];
      if (!node) return;
      if (
        !computeNodePermissions(node, workspaceRole, currentUser?.id).canResize
      )
        return;

      const data = node.data || {};
      const scaleX = target.scaleX();
      const scaleY = target.scaleY();

      target.scaleX(1);
      target.scaleY(1);

      const min = MIN_DIMENSIONS[node.type] || { width: 40, height: 32 };
      const nextData = { ...data };
      if (node.type === "circle") {
        const nextRadius = Math.max(
          min.width / 2,
          Math.round(
            (data.radius || DEFAULT_NODE_DATA.circle.radius) *
              Math.max(scaleX, scaleY),
          ),
        );
        nextData.radius = nextRadius;
      } else if (node.type === "diamond" || node.type === "triangle") {
        const baseWidth =
          data.width || DEFAULT_NODE_DATA[node.type]?.width || 160;
        const baseHeight =
          data.height || DEFAULT_NODE_DATA[node.type]?.height || 160;
        const nextSize = Math.max(
          min.width,
          Math.max(baseWidth * scaleX, baseHeight * scaleY),
        );
        nextData.width = Math.round(nextSize);
        nextData.height = Math.round(nextSize);
      } else {
        const baseWidth =
          data.width || DEFAULT_NODE_DATA[node.type]?.width || 160;
        const baseHeight =
          data.height || DEFAULT_NODE_DATA[node.type]?.height || 100;
        let nextWidth = Math.max(min.width, Math.round(baseWidth * scaleX));
        let nextHeight = Math.max(min.height, Math.round(baseHeight * scaleY));

        if (node.type === "sticky" && min.maxAspect) {
          const ratio = nextWidth / nextHeight;
          if (ratio > min.maxAspect)
            nextWidth = Math.round(nextHeight * min.maxAspect);
          if (ratio < 1 / min.maxAspect)
            nextHeight = Math.round(nextWidth * min.maxAspect);
        }

        nextData.width = nextWidth;
        nextData.height = nextHeight;
      }

      delete pendingNodeUpdatesRef.current[nodeId];
      dispatch(updateNodeDataLocally({ nodeId, patch: nextData }));

      const result = await dispatch(
        updateCanvasNode({
          workspaceId,
          nodeId,
          payload: {
            x: Math.round(target.x()),
            y: Math.round(target.y()),
            data: nextData,
          },
        }),
      );

      emit("canvas:resize", {
        workspaceId,
        nodeId,
        x: Math.round(target.x()),
        y: Math.round(target.y()),
        data: nextData,
      });

      if (updateCanvasNode.rejected.match(result)) {
        toast.error(result.payload || "Failed to update node");
      }
    },
    [dispatch, emit, nodesMap, workspaceId, workspaceRole, currentUser?.id, pendingNodeUpdatesRef],
  );

  const handleArrowEndpointDragMove = useCallback(
    (nodeId, endpoint, localX, localY) => {
      const node = nodesMap[nodeId];
      if (!node) return;
      if (
        !computeNodePermissions(node, workspaceRole, currentUser?.id).canResize
      )
        return;

      const data = node.data || {};
      const currentDx = data.dx ?? 150;
      const currentDy = data.dy ?? 0;

      if (endpoint === "end") {
        const { dx: snappedDx, dy: snappedDy } = snapArrowVector(
          localX,
          localY,
          isShiftPressed,
        );
        dispatch(
          updateNodeDataLocally({
            nodeId,
            patch: { dx: snappedDx, dy: snappedDy },
          }),
        );
      } else {
        // start handle: group origin shift, absolute end-point fixed rakhna hai
        const nextX = node.x + localX;
        const nextY = node.y + localY;
        const nextDx = currentDx - localX;
        const nextDy = currentDy - localY;
        dispatch(updateNodePositionLocally({ nodeId, x: nextX, y: nextY }));
        dispatch(
          updateNodeDataLocally({ nodeId, patch: { dx: nextDx, dy: nextDy } }),
        );
      }
    },
    [dispatch, isShiftPressed, nodesMap, workspaceRole, currentUser?.id],
  );

  const handleArrowEndpointDragEnd = useCallback(
    async (nodeId, endpoint, localX, localY) => {
      const node = nodesMap[nodeId];
      if (
        !computeNodePermissions(node, workspaceRole, currentUser?.id).canResize
      )
        return;

      handleArrowEndpointDragMove(nodeId, endpoint, localX, localY);

      // dispatch ke baad latest state se hi save karo (redux batching safe)
      if (!node) return;
      const data = node.data || {};

      let payload;
      if (endpoint === "end") {
        const { dx: snappedDx, dy: snappedDy } = snapArrowVector(
          localX,
          localY,
          isShiftPressed,
        );
        payload = { data: { ...data, dx: snappedDx, dy: snappedDy } };
      } else {
        const currentDx = data.dx ?? 150;
        const currentDy = data.dy ?? 0;
        payload = {
          x: Math.round(node.x + localX),
          y: Math.round(node.y + localY),
          data: { ...data, dx: currentDx - localX, dy: currentDy - localY },
        };
      }

      const result = await dispatch(
        updateCanvasNode({ workspaceId, nodeId, payload }),
      );
      if (updateCanvasNode.rejected.match(result)) {
        toast.error(result.payload || "Failed to update arrow");
        return;
      }

      emit("canvas:resize", { workspaceId, nodeId, ...payload });
    },
    [
      dispatch,
      emit,
      handleArrowEndpointDragMove,
      isShiftPressed,
      nodesMap,
      workspaceId,
      workspaceRole,
      currentUser?.id,
    ],
  );

  return {
    handleNodeTransform,
    handleNodeTransformEnd,
    handleArrowEndpointDragMove,
    handleArrowEndpointDragEnd,
  };
}
