import React, {
  useCallback,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { ChevronDown } from "lucide-react";
import { toast } from "sonner";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import PresenceZoneArea from "@/components/presence/PresenceZoneArea";
import PresenceZoneCard from "@/components/presence/PresenceZoneCard";
import PresenceZoneEditor from "@/components/presence/PresenceZoneEditor";
import { getDraftGeometry, MIN_ZONE_SIZE } from "@/lib/canvas/draft-geometry";
import {
  buildZonePayload,
  clampZoneSize,
  DEFAULT_ZONE_DRAFT,
  getViewportZoneStyle,
  isPointInsideZone,
} from "@/lib/presence-zone.utils";

const MIN_ZONE_WIDTH = MIN_ZONE_SIZE.width;
const MIN_ZONE_HEIGHT = MIN_ZONE_SIZE.height;

function buildResizePreview(zone, handle, deltaX, deltaY) {
  let nextX = zone.x;
  let nextY = zone.y;
  let nextWidth = zone.width;
  let nextHeight = zone.height;

  if (handle.includes("e")) {
    nextWidth = clampZoneSize(zone.width + deltaX, MIN_ZONE_WIDTH);
  }
  if (handle.includes("s")) {
    nextHeight = clampZoneSize(zone.height + deltaY, MIN_ZONE_HEIGHT);
  }
  if (handle.includes("w")) {
    nextWidth = clampZoneSize(zone.width - deltaX, MIN_ZONE_WIDTH);
    nextX = zone.x + (zone.width - nextWidth);
  }
  if (handle.includes("n")) {
    nextHeight = clampZoneSize(zone.height - deltaY, MIN_ZONE_HEIGHT);
    nextY = zone.y + (zone.height - nextHeight);
  }

  return {
    ...zone,
    x: nextX,
    y: nextY,
    width: nextWidth,
    height: nextHeight,
  };
}

function CanvasPresenceLayer({
  viewport,
  dimensions,
  members = [],
  presenceUsers = [],
  remoteCursors = {},
  localCursor,
  currentUser,
  currentUserRole,
  canManage,
  zones = [],
  saving,
  createZone,
  updateZone,
  removeZone,
  onViewportChange,
  drawnZone,
  onDrawnZoneDone,
}) {
  const interactionRef = useRef(null);
  const [selectedZoneId, setSelectedZoneId] = useState(null);
  const [previewZones, setPreviewZones] = useState({});
  const [editedZone, setEditedZone] = useState(null);
  const animationFrameRef = useRef(null);

  // Refs so the mousemove/mouseup listeners (attached once) always read
  // the latest viewport scale and preview state without re-subscribing.
  const viewportRef = useRef(viewport);
  const previewZonesRef = useRef(previewZones);

  useEffect(() => {
    viewportRef.current = viewport;
  }, [viewport]);

  useEffect(
    () => () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
    },
    [],
  );

  useEffect(() => {
    previewZonesRef.current = previewZones;
  }, [previewZones]);

  const zoneList = useMemo(
    () =>
      zones.map((zone) =>
        previewZones[zone.id] ? { ...zone, ...previewZones[zone.id] } : zone,
      ),
    [previewZones, zones],
  );
  const dedupedZoneList = useMemo(() => {
    const byNameKey = new Map();
    for (const zone of zoneList) {
      const key = (zone.name || "").trim().toLowerCase();
      const existing = byNameKey.get(key);
      if (!existing) {
        byNameKey.set(key, zone);
        continue;
      }
      const existingTime = new Date(existing.updatedAt || 0).getTime();
      const currentTime = new Date(zone.updatedAt || 0).getTime();
      if (currentTime >= existingTime) {
        byNameKey.set(key, zone);
      }
    }
    return Array.from(byNameKey.values());
  }, [zoneList]);

  const zonePresenceMap = useMemo(() => {
    const membersByUserId = new Map(
      members.map((member) => [
        member.userId,
        {
          name: member.name,
          email: member.email,
          role: member.isOwner ? "Lead" : member.role,
        },
      ]),
    );

    return zoneList.reduce((acc, zone) => {
      acc[zone.id] = presenceUsers
        .map((presence) => {
          const point =
            presence.userId === currentUser?.id
              ? localCursor
              : remoteCursors[presence.userId];
          if (!isPointInsideZone(point, zone)) return null;
          const meta = membersByUserId.get(presence.userId);
          return {
            ...presence,
            name: meta?.name || presence.name,
            email: meta?.email || presence.email,
            role:
              meta?.role ||
              (presence.userId === currentUser?.id ? currentUserRole : null),
          };
        })
        .filter(Boolean);
      return acc;
    }, {});
  }, [
    currentUser?.id,
    currentUserRole,
    localCursor,
    members,
    presenceUsers,
    remoteCursors,
    zoneList,
  ]);

  // The editor opens for a zone that was just drawn on the mat, or for an
  // existing one picked from its menu.
  const newZone = useMemo(
    () => drawnZone && { ...DEFAULT_ZONE_DRAFT, ...getDraftGeometry("zone", drawnZone.start, drawnZone.current) },
    [drawnZone],
  );
  const editorValue = editedZone || newZone;
  const closeEditor = () => {
    setEditedZone(null);
    if (newZone) onDrawnZoneDone();
  };

  const openEditZone = useCallback((zone) => {
    setSelectedZoneId(zone.id);
    setEditedZone(zone);
  }, []);

  const animateViewportTo = useCallback(
    (nextViewport) => {
      if (!onViewportChange) return;

      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }

      const start = viewportRef.current;
      const startedAt = performance.now();
      const duration = 240;

      const step = (now) => {
        const progress = Math.min(1, (now - startedAt) / duration);
        const eased = 1 - Math.pow(1 - progress, 3);

        onViewportChange({
          x: start.x + (nextViewport.x - start.x) * eased,
          y: start.y + (nextViewport.y - start.y) * eased,
          scale: start.scale + (nextViewport.scale - start.scale) * eased,
        });

        if (progress < 1) {
          animationFrameRef.current = requestAnimationFrame(step);
        }
      };

      animationFrameRef.current = requestAnimationFrame(step);
    },
    [onViewportChange],
  );

  const focusZone = useCallback(
    (zone) => {
      setSelectedZoneId(zone.id);
      animateViewportTo({
        x:
          dimensions.width / 2 -
          (zone.x + zone.width / 2) * viewportRef.current.scale,
        y:
          dimensions.height / 2 -
          (zone.y + zone.height / 2) * viewportRef.current.scale,
        scale: viewportRef.current.scale,
      });
    },
    [animateViewportTo, dimensions.height, dimensions.width],
  );

  const persistZone = useCallback(
    async (zone) => {
      const payload = buildZonePayload(zone);

      // Guard against invalid numbers so a failed request never silently reverts the drag
      if (
        !Number.isFinite(payload.x) ||
        !Number.isFinite(payload.y) ||
        !Number.isFinite(payload.width) ||
        !Number.isFinite(payload.height)
      ) {
        console.warn("Skipping zone persist — invalid geometry", payload);
        return null;
      }

      if (zone.id) {
        const result = await updateZone(zone.id, payload);
        if (result?.meta?.requestStatus === "rejected") {
          toast.error(result.payload || "Unable to update zone");
        }
        return result;
      } else {
        const result = await createZone(payload);
        if (result?.meta?.requestStatus === "fulfilled") {
          const zoneId = result.payload?.data?.zone?.id;
          if (zoneId) setSelectedZoneId(zoneId);
        } else {
          toast.error(result?.payload || "Unable to create zone");
        }
        return result;
      }
    },
    [createZone, updateZone],
  );

  // Pressing the mat or a note puts the selected zone down.
  useEffect(() => {
    if (!selectedZoneId) return undefined;
    const handlePointerDown = (event) => {
      if (event.target instanceof HTMLCanvasElement) setSelectedZoneId(null);
    };
    window.addEventListener("pointerdown", handlePointerDown);
    return () => window.removeEventListener("pointerdown", handlePointerDown);
  }, [selectedZoneId]);

  // Attach drag/resize listeners ONCE on mount. Reading previewZones or
  // viewport.scale as a dependency here was causing this effect to tear
  // down and re-attach on every single mousemove frame, which could drop
  // the mouseup event mid-drag — the zone would then keep following the
  // cursor forever, or "snap back" because the drop was never committed.
  useEffect(() => {
    const handlePointerMove = (event) => {
      const interaction = interactionRef.current;
      if (!interaction) return;

      const scale = viewportRef.current.scale;
      const deltaX = (event.clientX - interaction.startClientX) / scale;
      const deltaY = (event.clientY - interaction.startClientY) / scale;

      if (interaction.type === "drag") {
        setPreviewZones((current) => ({
          ...current,
          [interaction.zone.id]: {
            ...interaction.zone,
            x: interaction.zone.x + deltaX,
            y: interaction.zone.y + deltaY,
          },
        }));
      }

      if (interaction.type === "resize") {
        setPreviewZones((current) => ({
          ...current,
          [interaction.zone.id]: buildResizePreview(
            interaction.zone,
            interaction.handle,
            deltaX,
            deltaY,
          ),
        }));
      }
    };

    const handlePointerUp = async () => {
      const interaction = interactionRef.current;
      if (!interaction) return;

      interactionRef.current = null;

      const preview = previewZonesRef.current[interaction.zone.id];
      if (!preview) return;

      // Persist FIRST — keep showing the dragged preview position while the
      // request is in flight, so nothing visually snaps back to the stale
      // pre-drag position before the confirmed value arrives.
      await persistZone(preview);

      setPreviewZones((current) => {
        const next = { ...current };
        delete next[interaction.zone.id];
        return next;
      });
    };

    window.addEventListener("pointermove", handlePointerMove);
    window.addEventListener("pointerup", handlePointerUp);
    window.addEventListener("pointercancel", handlePointerUp);
    return () => {
      window.removeEventListener("pointermove", handlePointerMove);
      window.removeEventListener("pointerup", handlePointerUp);
      window.removeEventListener("pointercancel", handlePointerUp);
    };
  }, [persistZone]);

  return (
    <>
      <div className="pointer-events-none absolute inset-0 -z-10 overflow-hidden">
        {zoneList.map((zone) =>
          zone.collapsed ? null : (
            <PresenceZoneArea key={zone.id} zone={zone} screenStyle={getViewportZoneStyle(zone, viewport)} />
          ),
        )}
      </div>

      <div className="pointer-events-none absolute inset-0 z-10 overflow-hidden">
        {zoneList.map((zone) => (
          <PresenceZoneCard
            key={zone.id}
            zone={zone}
            screenStyle={getViewportZoneStyle(zone, viewport)}
            isSelected={selectedZoneId === zone.id}
            activeUsers={zonePresenceMap[zone.id] || []}
            canManage={canManage}
            onSelect={setSelectedZoneId}
            onDragStart={(event, currentZone) => {
              if (!canManage) return;
              event.preventDefault();
              event.stopPropagation();
              interactionRef.current = {
                type: "drag",
                zone: currentZone,
                startClientX: event.clientX,
                startClientY: event.clientY,
              };
            }}
            onResizeStart={(event, currentZone, handle) => {
              if (!canManage) return;
              event.preventDefault();
              event.stopPropagation();
              interactionRef.current = {
                type: "resize",
                zone: currentZone,
                handle,
                startClientX: event.clientX,
                startClientY: event.clientY,
              };
            }}
            onToggleCollapse={async (zoneToToggle) => {
              await persistZone({
                ...zoneToToggle,
                collapsed: !zoneToToggle.collapsed,
              });
            }}
            onEdit={openEditZone}
            onDelete={async (zoneToDelete) => {
              const result = await removeZone(zoneToDelete.id);
              if (result?.meta?.requestStatus === "fulfilled") {
                if (selectedZoneId === zoneToDelete.id) {
                  setSelectedZoneId(null);
                }
              }
            }}
            onColorChange={async (zoneToColor, color) => {
              await persistZone({ ...zoneToColor, color });
            }}
          />
        ))}
      </div>

      {dedupedZoneList.length > 0 && (
        <div className="absolute left-2 top-3 z-20 lg:left-4 lg:top-4">
          <DropdownMenu>
            <DropdownMenuTrigger className="paper-sheet flex h-11 cursor-pointer items-center gap-2 px-3 text-sm">
              <span className="max-w-40 truncate">
                {dedupedZoneList.find((zone) => zone.id === selectedZoneId)?.name || "Go to a zone"}
              </span>
              <ChevronDown className="h-4 w-4" />
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" sideOffset={6} className="w-56">
              {dedupedZoneList.map((zone) => (
                <DropdownMenuItem key={zone.id} onClick={() => focusZone(zone)}>
                  <span className="h-3.5 w-3.5 shrink-0 rounded-[2px] border border-black/25" style={{ backgroundColor: zone.color }} />
                  <span className="truncate">{zone.name}</span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        </div>
      )}

      <PresenceZoneEditor
        open={Boolean(editorValue)}
        onOpenChange={(open) => !open && closeEditor()}
        initialValue={editorValue}
        saving={saving}
        onSubmit={async (values) => {
          const result = await persistZone({ ...editorValue, ...values });
          // On failure the form stays open with what was typed.
          if (result?.meta?.requestStatus === "fulfilled") closeEditor();
        }}
      />
    </>
  );
}

export default React.memo(CanvasPresenceLayer);
