import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";
import eventService from "../services/event.service";

const PAGE_SIZE = 50;

const initialState = {
  events: [],
  nextCursor: null, // null after the last page
  workspaceId: null,
  loading: false,
  loadingMore: false,
  error: null,
};

// First page (also used for refresh).
export const fetchWorkspaceEvents = createAsyncThunk(
  "event/fetchEvents",
  async ({ workspaceId }, { rejectWithValue, signal }) => {
    try {
      const response = await eventService.getEvents(workspaceId, { limit: PAGE_SIZE, signal });
      return { workspaceId, ...response?.data };
    } catch (error) {
      return rejectWithValue(error?.message || "Unable to load history");
    }
  }
);

// Next page, appended (infinite scroll).
export const fetchMoreEvents = createAsyncThunk(
  "event/fetchMore",
  async ({ workspaceId }, { getState, rejectWithValue, signal }) => {
    const { nextCursor } = getState().events;
    try {
      const response = await eventService.getEvents(workspaceId, { limit: PAGE_SIZE, cursor: nextCursor, signal });
      return { workspaceId, ...response?.data };
    } catch (error) {
      return rejectWithValue(error?.message || "Unable to load more history");
    }
  },
  {
    condition: ({ workspaceId }, { getState }) => {
      const state = getState().events;
      return Boolean(state.nextCursor) && !state.loadingMore && !state.loading && state.workspaceId === workspaceId;
    },
  }
);

const eventSlice = createSlice({
  name: "event",
  initialState,
  reducers: {
    clearEvents() {
      return { ...initialState };
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchWorkspaceEvents.pending, (state, action) => {
        state.loading = true;
        state.error = null;
        if (state.workspaceId !== action.meta.arg.workspaceId) {
          state.events = [];
          state.nextCursor = null;
        }
        state.workspaceId = action.meta.arg.workspaceId;
      })
      .addCase(fetchWorkspaceEvents.fulfilled, (state, action) => {
        state.loading = false;
        state.events = action.payload?.events || [];
        state.nextCursor = action.payload?.nextCursor || null;
      })
      .addCase(fetchWorkspaceEvents.rejected, (state, action) => {
        state.loading = false;
        if (action.meta.aborted) return;
        state.error = action.payload || "Unable to load history";
      })
      .addCase(fetchMoreEvents.pending, (state) => {
        state.loadingMore = true;
      })
      .addCase(fetchMoreEvents.fulfilled, (state, action) => {
        state.loadingMore = false;
        if (action.payload.workspaceId !== state.workspaceId) return;
        const seen = new Set(state.events.map((event) => event.id));
        state.events.push(...(action.payload?.events || []).filter((event) => !seen.has(event.id)));
        state.nextCursor = action.payload?.nextCursor || null;
      })
      .addCase(fetchMoreEvents.rejected, (state, action) => {
        state.loadingMore = false;
        if (action.meta.aborted || action.meta.condition) return;
        state.error = action.payload || "Unable to load more history";
      });
  },
});

export const { clearEvents } = eventSlice.actions;

export default eventSlice.reducer;
