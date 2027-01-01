import { useOutletContext, useParams, useSearchParams } from "react-router-dom";
import { useDispatch, useSelector } from "react-redux";
import { useWorkspaceRole } from "../useWorkspaceRole";
import usePresenceZones from "../usePresenceZones";
import useSocket from "../useSocket";
import { useState, useRef, useCallback, useMemo } from "react";
import {
  applyNodeUpdatesLocally,
  selectCanvasNodeEntities,
} from "../../redux/canvasSlice";
import { mergeNodeUpdates } from "../../lib/realtime/frame-batcher";
import { NOTE_YELLOW } from "../../lib/canvas/note-paper";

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

  const [creationDraft, setCreationDraft] = useState(null);

  const [remoteDraft, setRemoteDraft] = useState(null);

  const [isShiftPressed, setIsShiftPressed] = useState(false);

  const [toolStrokeColor, setToolStrokeColor] = useState("#1e1e1e");

  const [toolNoteColor, setToolNoteColor] = useState(NOTE_YELLOW);

  const [toolFillColor, setToolFillColor] = useState("transparent");

  const [toolStrokeWidth, setToolStrokeWidth] = useState(2);

  const [toolEdges, setToolEdges] = useState("round");

  const [toolOpacity, setToolOpacity] = useState(1);

  // Presentational-only chat drawer state — does not touch canvas, socket, or Redux canvas logic
  const [isChatDrawerOpen, setIsChatDrawerOpen] = useState(false);

  const [isPermissionsOpen, setIsPermissionsOpen] = useState(false);

  const [draftAllowedUserIds, setDraftAllowedUserIds] = useState([]);

  const [savingPermissions, setSavingPermissions] = useState(false);

  const { list: members } = useSelector((state) => state.members);

  const [hoveredNodeId, setHoveredNodeId] = useState(null);

  const outletContext = useOutletContext();
  const [presenceUsers, setPresenceUsers] = useState(() => outletContext?.presenceUsers || []);

  const [localCursor, setLocalCursor] = useState(null);

  const [isPointerOnStage, setIsPointerOnStage] = useState(false);

  const [focusedNodeId, setFocusedNodeId] = useState(null);

  const colorTimersRef = useRef({});

  const clipboardNodeRef = useRef(null);


  const pendingNodeUpdatesRef = useRef({}); // nodeId -> { x, y, dataPatch }

  const updateRafRef = useRef(null);

  const [inspectorMin, setInspectorMin] = useState(true);

  const flushPendingNodeUpdates = useCallback(() => {
    updateRafRef.current = null;
    const pending = pendingNodeUpdatesRef.current;
    pendingNodeUpdatesRef.current = {};
    // One store update per frame for every node changed in it.
    const updates = mergeNodeUpdates(
      Object.entries(pending).map(([nodeId, update]) => ({
        nodeId,
        x: update.x,
        y: update.y,
        patch: update.dataPatch,
      })),
    );
    if (updates.length) dispatch(applyNodeUpdatesLocally(updates));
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

  const draftShapeRef = useRef(null); // the shape being drawn

  const draftTextLabelRef = useRef(null);

  const creationDraftRef = useRef(null); // mutable {tool, start, current}

  // const resizeEmitRef = useRef(0);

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


  const latestNodesRef = useRef(nodesMap);

  const colorEmitTimersRef = useRef({});


  // The text save in progress: blur, Enter and a click can ask for it together
  const savingTextRef = useRef(null);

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
    creationDraft,
    setCreationDraft,
    remoteDraft,
    setRemoteDraft,
    isShiftPressed,
    setIsShiftPressed,
    toolStrokeColor,
    setToolStrokeColor,
    toolNoteColor,
    setToolNoteColor,
    toolFillColor,
    setToolFillColor,
    toolStrokeWidth,
    setToolStrokeWidth,
    toolEdges,
    setToolEdges,
    toolOpacity,
    setToolOpacity,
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
    isPointerOnStage,
    setIsPointerOnStage,
    focusedNodeId,
    setFocusedNodeId,
    colorTimersRef,
    clipboardNodeRef,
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
    draftShapeRef,
    draftTextLabelRef,
    creationDraftRef,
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
    latestNodesRef,
    colorEmitTimersRef,
    savingTextRef,
  };
}
