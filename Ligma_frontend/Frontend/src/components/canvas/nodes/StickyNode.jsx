import React, { useEffect, useLayoutEffect, useRef } from "react";
import Konva from "konva";
import { Group, Text } from "react-konva";
import LockBadge from "./LockBadge";
import NotePaper from "./NotePaper";
import useHandFont from "../../../hooks/canvas/useHandFont";
import { DEFAULT_NODE_DATA } from "../canvasConfig";
import { SELECTION_COLOR } from "../../../lib/canvas/mat";
import {
  fitNoteFontSize,
  getNoteTilt,
  isPlaceholderText,
  NOTE_LINE_HEIGHT,
  NOTE_PADDING,
} from "../../../lib/canvas/note-paper";

const LEGACY_COLORS = { pink: "#FF9A83", blue: "#9CCBEA", green: "#C9E59B", orange: "#FFB868" };

const openedAt = Date.now();
const landed = new Set();
const prefersCalm = () => window.matchMedia("(prefers-reduced-motion: reduce)").matches;

function StickyNode({
  node,
  isSelected,
  permissions,
  onDragEnd,
  onDragMove,
  onClick,
  onDoubleClick,
  onTransform,
  onTransformEnd,
  onMouseEnter,
  onMouseLeave,
  isEditing,
}) {
  const { x, y, data = {} } = node;
  const text = data.text || "New note";
  const width = data.width || DEFAULT_NODE_DATA.sticky.width;
  const height = data.height || DEFAULT_NODE_DATA.sticky.height;
  const isLocked = Boolean(permissions?.isLocked);
  const fontFamily = useHandFont();
  const sheetRef = useRef(null);
  const paperRef = useRef(null);
  const tweensRef = useRef([]);

  // The resize box marks a selected note; without one the note gets a line.
  const isOutlined = isSelected && !permissions?.canResize;
  // Straight while it is being worked on, so the resize box and the text
  // editor line up with it.
  const tilt = isSelected || isEditing ? 0 : getNoteTilt(node.id);

  const settle = (sheetAttrs, lift, duration, easing) => {
    tweensRef.current.forEach((tween) => tween.destroy());
    tweensRef.current = [];
    const sheet = sheetRef.current;
    const paper = paperRef.current;
    if (!sheet || !paper) return;
    if (prefersCalm()) {
      sheet.setAttrs(sheetAttrs);
      paper.setAttr("lift", lift);
      return;
    }
    tweensRef.current = [
      new Konva.Tween({ node: sheet, duration, easing, ...sheetAttrs }),
      new Konva.Tween({ node: paper, duration, easing: Konva.Easings.EaseOut, lift }),
    ];
    tweensRef.current.forEach((tween) => tween.play());
  };

  // A note made during this visit drops onto the mat, once.
  useLayoutEffect(() => {
    const isNew = new Date(node.createdAt || 0).getTime() > openedAt && !landed.has(node.id);
    if (!isNew) return;
    landed.add(node.id);
    if (prefersCalm()) return;
    sheetRef.current.setAttrs({ scaleX: 1.14, scaleY: 1.14, rotation: tilt + 5 });
    paperRef.current.setAttr("lift", 1);
    settle({ scaleX: 1, scaleY: 1, rotation: tilt }, 0, 0.38, Konva.Easings.BackEaseOut);
    // Runs on mount only.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Picking a note up or putting it down straightens or tilts it; finish any
  // running movement at that angle.
  const shownTiltRef = useRef(tilt);
  useLayoutEffect(() => {
    if (shownTiltRef.current === tilt) return;
    shownTiltRef.current = tilt;
    settle({ scaleX: 1, scaleY: 1, rotation: tilt }, 0, 0.18, Konva.Easings.EaseOut);
  }, [tilt]);

  useEffect(() => () => tweensRef.current.forEach((tween) => tween.destroy()), []);

  return (
    <Group
      id={`node-${node.id}`}
      x={x}
      y={y}
      draggable={permissions?.canMove}
      onDragStart={(e) => {
        e.cancelBubble = true;
        settle({ scaleX: 1.05, scaleY: 1.05, rotation: tilt + 2 }, 1, 0.14, Konva.Easings.EaseOut);
      }}
      onDragMove={(e) => {
        e.cancelBubble = true;
        onDragMove(node.id, e.target.x(), e.target.y());
      }}
      onDragEnd={(e) => {
        e.cancelBubble = true;
        settle({ scaleX: 1, scaleY: 1, rotation: tilt }, 0, 0.32, Konva.Easings.BackEaseOut);
        onDragEnd(node.id, e.target.x(), e.target.y());
      }}
      onClick={() => onClick(node.id)}
      onDblClick={() => permissions?.canEdit && onDoubleClick(node.id)}
      onTap={() => onClick(node.id)}
      onDblTap={() => permissions?.canEdit && onDoubleClick(node.id)}
      onTransform={(e) => onTransform(node.id, e.target)}
      onTransformEnd={(e) => onTransformEnd(node.id, e.target)}
      onMouseEnter={onMouseEnter}
      onMouseLeave={onMouseLeave}
    >
      <Group ref={sheetRef} x={width / 2} y={height / 2} offsetX={width / 2} offsetY={height / 2} rotation={tilt}>
        <NotePaper
          ref={paperRef}
          width={width}
          height={height}
          fill={data.fill || LEGACY_COLORS[data.color]}
          stroke={isOutlined ? SELECTION_COLOR : undefined}
          strokeWidth={isOutlined ? 2 : 0}
        />
        {/* Hidden while the HTML textarea is editing this note */}
        {!isEditing && (
          <Text
            x={NOTE_PADDING}
            y={NOTE_PADDING}
            width={width - NOTE_PADDING * 2}
            height={height - NOTE_PADDING * 2}
            text={text}
            fontSize={fitNoteFontSize(text, width, height)}
            fontFamily={fontFamily}
            fontStyle="500"
            lineHeight={NOTE_LINE_HEIGHT}
            fill={data.textColor || "#14211E"}
            opacity={isPlaceholderText(text) ? 0.55 : 1}
            wrap="word"
            ellipsis
            listening={false}
          />
        )}
        {isLocked && <LockBadge x={width - 26} y={4} />}
      </Group>
    </Group>
  );
}

function areEqual(prevProps, nextProps) {
  return (
    prevProps.node === nextProps.node &&
    prevProps.isSelected === nextProps.isSelected &&
    prevProps.isEditing === nextProps.isEditing &&
    prevProps.permissions?.canMove === nextProps.permissions?.canMove &&
    prevProps.permissions?.canEdit === nextProps.permissions?.canEdit &&
    prevProps.permissions?.canResize === nextProps.permissions?.canResize &&
    prevProps.permissions?.isLocked === nextProps.permissions?.isLocked
  );
}

export default React.memo(StickyNode, areEqual);
