// replaySlice.js
// -----------------------------------------------------------------------------
// Phase 13 — Time Travel Replay (windowed)
//
// Fully isolated replay state. Never mutates canvasSlice / taskSlice / eventSlice.
//
// The full history is never loaded at once. The client holds a WINDOW of up
// to 500 consecutive events plus `baseState`, the replay state just before
// the window's first event. The server builds snapshots every 200 events,
// so a seek anywhere loads the nearest snapshot (as baseState) and the events
// after it (GET /workspaces/:id/replay/window?at=N), then folds at most a few
// hundred events. Playing forward past the window loads the next window
// after a cursor, using the current state as the new base.
//
// Indices are global positions in the full history (0 = first event,
// -1 = before the first event, total - 1 = last).
// -----------------------------------------------------------------------------

import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import { fetchReplayWindow } from "./replay.service";
import { applyEvent, applyRange, createEmptyReplayState } from "./engine/ReplayEngine";

const initialState = {
  // Lifecycle
  isOpen: false, // replay UI is mounted
  isPlaying: false, // auto-play tick loop running
  status: "idle", // idle | loading | ready | error
  loadingWindow: false,
  error: null,

  total: 0, // events in the whole history
  windowStart: 0, // global index of events[0]
  events: [], // loaded window, oldest -> newest
  baseState: createEmptyReplayState(), // state at windowStart - 1
  nextCursor: null, // continue after the window's last event
  pendingTarget: null, // target of the latest window load (fast scrubbing)

  index: -1,
  speed: 1,
  virtualState: createEmptyReplayState(),
  workspaceId: null,
};

const windowEnd = (state) => state.windowStart + state.events.length - 1;
const inWindow = (state, target) => target >= state.windowStart - 1 && target <= windowEnd(state);
const clampTarget = (state, target) => Math.min(state.total - 1, Math.max(-1, Number(target)));

// ── Thunks ───────────────────────────────────────────────────────────────────

export const openReplay = createAsyncThunk("replay/open", async (workspaceId, { rejectWithValue }) => {
  try {
    const window = await fetchReplayWindow(workspaceId, { at: -1 });
    return { workspaceId, window };
  } catch (err) {
    return rejectWithValue(err?.message || "Unable to load replay history");
  }
});

// Loads the window that contains `target` (nearest snapshot at or before it).
const loadWindowAt = createAsyncThunk("replay/loadWindowAt", async (target, { getState, rejectWithValue }) => {
  try {
    const window = await fetchReplayWindow(getState().replay.workspaceId, { at: target });
    return { window, target };
  } catch (err) {
    return rejectWithValue(err?.message || "Unable to load replay history");
  }
});

// Loads the events right after the current window; the current state (at
// the window's last event) becomes the new base.
const loadNextWindow = createAsyncThunk("replay/loadNextWindow", async (_, { getState, rejectWithValue }) => {
  const replay = getState().replay;
  try {
    const window = await fetchReplayWindow(replay.workspaceId, { after: replay.nextCursor, from: windowEnd(replay) + 1 });
    return { window };
  } catch (err) {
    return rejectWithValue(err?.message || "Unable to load replay history");
  }
});

// Each seek gets a number; a seek still walking forward (below) stops as soon
// as a newer seek starts.
let seekGeneration = 0;

export const seekToIndex = (rawTarget) => async (dispatch, getState) => {
  const replay = getState().replay;
  if (replay.status !== "ready") return;
  const target = clampTarget(replay, rawTarget);
  if (target === replay.index) return;
  const generation = ++seekGeneration;
  if (inWindow(replay, target)) {
    dispatch(replaySlice.actions.seekInWindow(target));
    return;
  }
  await dispatch(loadWindowAt(target));
  // Snapshots are built in the background (and by the backfill script for
  // older workspaces). Until they exist, the window for a far target starts
  // too early and ends before it: continue window by window from there.
  for (let guard = 0; guard < 1000; guard += 1) {
    const current = getState().replay;
    if (generation !== seekGeneration || current.loadingWindow) return;
    if (current.index >= target || !current.nextCursor || current.index !== windowEnd(current)) return;
    const loaded = await dispatch(loadNextWindow());
    if (!loadNextWindow.fulfilled.match(loaded) || generation !== seekGeneration) return;
    const next = getState().replay;
    dispatch(replaySlice.actions.seekInWindow(Math.min(target, windowEnd(next))));
  }
};

export const stepForward = () => async (dispatch, getState) => {
  const replay = getState().replay;
  if (replay.status !== "ready" || replay.loadingWindow) return;
  const target = replay.index + 1;
  if (target > replay.total - 1) {
    dispatch(replaySlice.actions.pause());
    return;
  }
  if (target <= windowEnd(replay)) {
    dispatch(replaySlice.actions.advanceInWindow());
    return;
  }
  if (target === windowEnd(replay) + 1 && replay.index === windowEnd(replay) && replay.nextCursor) {
    await dispatch(loadNextWindow());
    dispatch(replaySlice.actions.advanceInWindow());
    return;
  }
  await dispatch(seekToIndex(target));
};

export const stepBackward = () => (dispatch, getState) => dispatch(seekToIndex(getState().replay.index - 1));
export const seekToStart = () => (dispatch) => {
  dispatch(replaySlice.actions.pause());
  return dispatch(seekToIndex(-1));
};
export const seekToEnd = () => (dispatch, getState) => {
  dispatch(replaySlice.actions.pause());
  return dispatch(seekToIndex(getState().replay.total - 1));
};

// Play from the start again when already at the end.
export const play = () => async (dispatch, getState) => {
  const replay = getState().replay;
  if (replay.total === 0) return;
  if (replay.index >= replay.total - 1) await dispatch(seekToIndex(-1));
  dispatch(replaySlice.actions.setPlaying(true));
};

// ── Slice ────────────────────────────────────────────────────────────────────

const setWindow = (state, window) => {
  state.total = window.total;
  state.windowStart = window.startIndex;
  state.events = window.events || [];
  state.nextCursor = window.nextCursor || null;
  if (window.baseState) state.baseState = window.baseState;
};

const replaySlice = createSlice({
  name: "replay",
  initialState,
  reducers: {
    // Jump inside the loaded window: fold from the window's base state.
    seekInWindow(state, action) {
      const target = action.payload;
      state.index = target;
      state.virtualState = applyRange(state.baseState, state.events, -1, target - state.windowStart);
    },
    // Next event, applied incrementally (playback is O(1) per step).
    advanceInWindow(state) {
      const next = state.index + 1;
      const event = state.events[next - state.windowStart];
      if (!event) return;
      state.index = next;
      state.virtualState = applyEvent(state.virtualState, event);
    },
    setPlaying(state, action) {
      state.isPlaying = Boolean(action.payload);
    },
    pause(state) {
      state.isPlaying = false;
    },
    setSpeed(state, action) {
      const next = Number(action.payload);
      if ([0.5, 1, 2, 4].includes(next)) {
        state.speed = next;
      }
    },
    /**
     * Tear the replay down and return to live canvas. Fully resets state so
     * nothing leaks between sessions.
     */
    closeReplay() {
      return { ...initialState };
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(openReplay.pending, (state, action) => {
        state.isOpen = true;
        state.status = "loading";
        state.error = null;
        state.workspaceId = action.meta.arg;
      })
      .addCase(openReplay.fulfilled, (state, action) => {
        if (action.payload.workspaceId !== state.workspaceId) return;
        state.status = "ready";
        setWindow(state, action.payload.window);
        state.index = -1;
        state.virtualState = state.baseState;
        state.isPlaying = false;
        state.speed = 1;
      })
      .addCase(openReplay.rejected, (state, action) => {
        state.status = "error";
        state.error = action.payload || "Unable to load replay history";
      })
      .addCase(loadWindowAt.pending, (state, action) => {
        state.loadingWindow = true;
        state.pendingTarget = action.meta.arg;
      })
      .addCase(loadWindowAt.fulfilled, (state, action) => {
        state.loadingWindow = false;
        // A later seek superseded this one (fast scrubbing).
        if (action.meta.arg !== state.pendingTarget) return;
        setWindow(state, action.payload.window);
        const target = clampTarget(state, action.payload.target);
        // If snapshots lag behind, the target may be past this window;
        // show the furthest state we have and keep going on the next seek.
        const reachable = Math.min(target, windowEnd(state));
        state.index = reachable;
        state.virtualState = applyRange(state.baseState, state.events, -1, reachable - state.windowStart);
      })
      .addCase(loadWindowAt.rejected, (state, action) => {
        state.loadingWindow = false;
        state.isPlaying = false;
        state.error = action.payload || "Unable to load replay history";
      })
      .addCase(loadNextWindow.pending, (state) => {
        state.loadingWindow = true;
      })
      .addCase(loadNextWindow.fulfilled, (state, action) => {
        state.loadingWindow = false;
        // Base = state at the old window's last event = current state.
        state.baseState = state.virtualState;
        setWindow(state, { ...action.payload.window, baseState: null });
      })
      .addCase(loadNextWindow.rejected, (state, action) => {
        state.loadingWindow = false;
        state.isPlaying = false;
        state.error = action.payload || "Unable to load replay history";
      });
  },
});

export const { pause, setSpeed, closeReplay } = replaySlice.actions;

// ── Selectors ────────────────────────────────────────────────────────────────
export const selectReplay = (state) => state.replay;
export const selectReplayIsActive = (state) => state.replay.isOpen;
export const selectReplayEvents = (state) => state.replay.events;
export const selectReplayIndex = (state) => state.replay.index;
export const selectReplayTotal = (state) => state.replay.total;
export const selectReplayCurrentEvent = (state) => {
  const { events, index, windowStart } = state.replay;
  return events[index - windowStart] || null;
};
export const selectReplayNodes = (state) => Object.values(state.replay.virtualState.nodes);
export const selectReplayTasks = (state) => Object.values(state.replay.virtualState.tasks);

export default replaySlice.reducer;
