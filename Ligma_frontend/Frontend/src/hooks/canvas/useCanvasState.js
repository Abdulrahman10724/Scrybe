import { useParams, useSearchParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { useWorkspaceRole } from "../useWorkspaceRole";
import usePresenceZones from "../usePresenceZones";
import useSocket from "../useSocket";
import { useState, useRef, useCallback, useMemo } from "react";
import {
  selectCanvasNodeEntities,
  updateNodePositionLocally,
  updateNodeDataLocally,
} from "../../redux/canvasSlice";

export default function useCanvasState() {
  const { id: workspaceId } = useParams();

  const dispatch = useDispatch();

  const [searchParams, setSearchParams] = useSearchParams();

  const nodesMap = useSelector(selectCanvasNodeEntities);

  const loading = useSelector((state) => state.canvas.loading);

  // const { activeWorkspace } = useSelector((state) => state.workspace);
  const { user: currentUser } = useSelector((state) => state.auth);

  const { workspaceRole, isLead, canEditWorkspace } = useWorkspaceRole();

  const {
    items: zones,
    saving: zonesSaving,
    createZone,
    updateZone,
    removeZone,
  } = usePresenceZones(workspaceId);

  // status
  const { emit, emitWithAck, on, off } = useSocket({ workspaceId, autoJoin: false });


  // Soft edit locks held by OTHER users: nodeId -> { userId, name, seenAt }.
  const [remoteEditLocks, setRemoteEditLocks] = useState({});

  const stageRef = useRef(null);

  const transformerRef = useRef(null);

  const containerRef = useRef(null);

  const [dimensions, setDimensions] = useState({ width: 800, height: 600 });

  const [viewport, setViewport] = useState({ x: 0, y: 0, scale: 1 });

  const [activeTool, setActiveTool] = useState("select");

  const [selectedNodeIds, setSelectedNodeIds] = useState([]);

  const [editingNodeId, setEditingNodeId] = useState(null);

  const [editingValue, setEditingValue] = useState("");

  const [arrowDraft, setArrowDraft] = useState(null);

  const [creationDraft, setCreationDraft] = useState(null);

  const [remoteDraft, setRemoteDraft] = useState(null);

  const [isShiftPressed, setIsShiftPressed] = useState(false);

  const [toolStrokeColor, setToolStrokeColor] = useState("#1e1e1e");

  const [toolFillColor, setToolFillColor] = useState("#FEF3C7");

  const [toolStrokeWidth, setToolStrokeWidth] = useState(2);

  const [toolEdges, setToolEdges] = useState("round");

  const [toolOpacity, setToolOpacity] = useState(1);

  const [isDarkMode, setIsDarkMode] = useState(false);

  // Presentational-only chat drawer state — does not touch canvas, socket, or Redux canvas logic
  const [isChatDrawerOpen, setIsChatDrawerOpen] = useState(false);

  const [isPermissionsOpen, setIsPermissionsOpen] = useState(false);

  const [draftAllowedUserIds, setDraftAllowedUserIds] = useState([]);

  const [savingPermissions, setSavingPermissions] = useState(false);

  const { list: members } = useSelector((state) => state.members);

  const [hoveredNodeId, setHoveredNodeId] = useState(null);

  const [presenceUsers, setPresenceUsers] = useState([]);

  const [localCursor, setLocalCursor] = useState(null);

  const [focusedNodeId, setFocusedNodeId] = useState(null);

  const colorTimersRef = useRef({});

  const clipboardNodeRef = useRef(null);

  const dragEmitRef = useRef(0);

  const pendingNodeUpdatesRef = useRef({}); // nodeId -> { x, y, dataPatch }

  const updateRafRef = useRef(null);

  const [inspectorMin, setInspectorMin] = useState(false);

  const flushPendingNodeUpdates = useCallback(() => {
    updateRafRef.current = null;
    const pending = pendingNodeUpdatesRef.current;
    pendingNodeUpdatesRef.current = {};
    Object.entries(pending).forEach(([nodeId, update]) => {
      if (update.x !== undefined && update.y !== undefined) {
        dispatch(
          updateNodePositionLocally({ nodeId, x: update.x, y: update.y }),
        );
      }
      if (update.dataPatch) {
        dispatch(updateNodeDataLocally({ nodeId, patch: update.dataPatch }));
      }
    });
  }, [dispatch]);

  const scheduleNodeUpdate = useCallback(
    (nodeId, update) => {
      pendingNodeUpdatesRef.current[nodeId] = {
        ...pendingNodeUpdatesRef.current[nodeId],
        ...update,
      };
      if (!updateRafRef.current) {
        updateRafRef.current = requestAnimationFrame(flushPendingNodeUpdates);
      }
    },
    [flushPendingNodeUpdates],
  );

  const draggingNodeRef = useRef(false);
  // Id of the node being dragged (kept mounted by viewport culling) and the
  // Konva layer it is lifted onto during the drag.
  const [draggingNodeId, setDraggingNodeId] = useState(null);
  const dragLayerRef = useRef(null);

  const editingNodeIdRef = useRef(null);

  const localCursorRafRef = useRef(null);

  const draftRectRef = useRef(null); // sticky / rectangle

  const draftPolygonRef = useRef(null); // diamond / triangle

  const draftCircleRef = useRef(null);

  const draftTextRectRef = useRef(null);

  const draftTextLabelRef = useRef(null);

  const draftLineRef = useRef(null); // "line" tool

  const arrowShapeRef = useRef(null);

  const creationDraftRef = useRef(null); // mutable {tool, start, current}

  const arrowDraftRef = useRef(null); // mutable {start, end}

  // const resizeEmitRef = useRef(0);
  const cursorEmitRef = useRef(0);

  const textEmitTimerRef = useRef(null);

  const pendingTextValueRef = useRef(null);

  const dragInFlightRef = useRef({});

  const dragPendingRef = useRef({});

  const [remoteCursors, setRemoteCursors] = useState({});

    const isTouchDevice = useMemo(
    () => typeof window !== "undefined" && window.matchMedia("(pointer: coarse)").matches,
    []
  );

   const draftEmitTimerRef = useRef(null);

  // ───────── TOUCH SUPPORT ─────────
  const lastTouchRef = useRef(0);

  const lastPinchRef = useRef(null);

const lastNodeClickRef = useRef({ id: null, t: 0 });

  const transformEmitTimersRef = useRef({});

  const latestNodesRef = useRef(nodesMap);

  const colorEmitTimersRef = useRef({});


  // Guards against double-commit when blur + Enter + selection-change fire close together
  const savingTextRef = useRef(false);


  // Commit whatever was being typed whenever selection moves away from the node being edited
  const prevEditingNodeIdRef = useRef(null);

  return {
    workspaceId,
    dispatch,
    searchParams,
    setSearchParams,
    nodesMap,
    loading,
    currentUser,
    workspaceRole,
    isLead,
    canEditWorkspace,
    zones,
    zonesSaving,
    createZone,
    updateZone,
    removeZone,
    emit,
    emitWithAck,
    on,
    off,
    remoteEditLocks,
    setRemoteEditLocks,
    stageRef,
    transformerRef,
    containerRef,
    dimensions,
    setDimensions,
    viewport,
    setViewport,
    activeTool,
    setActiveTool,
    selectedNodeIds,
    setSelectedNodeIds,
    editingNodeId,
    setEditingNodeId,
    editingValue,
    setEditingValue,
    arrowDraft,
    setArrowDraft,
    creationDraft,
    setCreationDraft,
    remoteDraft,
    setRemoteDraft,
    isShiftPressed,
    setIsShiftPressed,
    toolStrokeColor,
    setToolStrokeColor,
    toolFillColor,
    setToolFillColor,
    toolStrokeWidth,
    setToolStrokeWidth,
    toolEdges,
    setToolEdges,
    toolOpacity,
    setToolOpacity,
    setIsDarkMode,
    isChatDrawerOpen,
    setIsChatDrawerOpen,
    isPermissionsOpen,
    setIsPermissionsOpen,
    draftAllowedUserIds,
    setDraftAllowedUserIds,
    savingPermissions,
    setSavingPermissions,
    members,
    hoveredNodeId,
    setHoveredNodeId,
    presenceUsers,
    setPresenceUsers,
    localCursor,
    setLocalCursor,
    focusedNodeId,
    setFocusedNodeId,
    colorTimersRef,
    clipboardNodeRef,
    dragEmitRef,
    pendingNodeUpdatesRef,
    updateRafRef,
    inspectorMin,
    setInspectorMin,
    scheduleNodeUpdate,
    draggingNodeRef,
    draggingNodeId,
    setDraggingNodeId,
    dragLayerRef,
    editingNodeIdRef,
    localCursorRafRef,
    draftRectRef,
    draftPolygonRef,
    draftCircleRef,
    draftTextRectRef,
    draftTextLabelRef,
    draftLineRef,
    arrowShapeRef,
    creationDraftRef,
    arrowDraftRef,
    cursorEmitRef,
    textEmitTimerRef,
    pendingTextValueRef,
    dragInFlightRef,
    dragPendingRef,
    remoteCursors,
    setRemoteCursors,
    isTouchDevice,
    draftEmitTimerRef,
    lastTouchRef,
    lastPinchRef,
    lastNodeClickRef,
    transformEmitTimersRef,
    latestNodesRef,
    colorEmitTimersRef,
    savingTextRef,
    prevEditingNodeIdRef,
  };
}
