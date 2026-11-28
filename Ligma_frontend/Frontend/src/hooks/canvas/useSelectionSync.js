import { useEffect } from "react";
import { RESIZABLE_NODE_TYPES } from "../../components/canvas/canvasConfig";

export default function useSelectionSync(ctx) {
  const {
    setIsShiftPressed,
    selectedNodeId,
    selectedNode,
    selectedNodePermissions,
    transformerRef,
    stageRef,
    latestNodesRef,
    editingNodeId,
    setEditingNodeId,
  } = ctx;


  // const selectedNodeType = selectedNode?.type || null;

  useEffect(() => {
    const handleKeyDown = (event) => {
      if (event.key === "Shift") {
        setIsShiftPressed(true);
      }
    };

    const handleKeyUp = (event) => {
      if (event.key === "Shift") {
        setIsShiftPressed(false);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("keyup", handleKeyUp);

    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("keyup", handleKeyUp);
    };
  }, [setIsShiftPressed]);

  useEffect(() => {
    const transformer = transformerRef.current;
    const stage = stageRef.current;
    const currentNode = latestNodesRef.current[selectedNodeId]; // ref se, dependency nahi

    if (
      !transformer ||
      !stage ||
      !selectedNodeId ||
      !currentNode ||
      !RESIZABLE_NODE_TYPES.has(currentNode.type) ||
      !selectedNodePermissions.canResize
    ) {
      transformer?.nodes([]);
      return;
    }

    const selectedShape = stage.findOne(`#node-${selectedNodeId}`);
    if (selectedShape) {
      transformer.nodes([selectedShape]);
      transformer.getLayer()?.batchDraw();
    }
  }, [selectedNodeId, selectedNode?.type, selectedNodePermissions.canResize, latestNodesRef, stageRef, transformerRef]);

  useEffect(() => {
    if (editingNodeId && !selectedNodePermissions.canEdit) {
      setEditingNodeId(null);
    }
  }, [editingNodeId, selectedNodePermissions.canEdit, setEditingNodeId]);
}
