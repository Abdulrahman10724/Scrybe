import { createAsyncThunk, createEntityAdapter, createSlice } from "@reduxjs/toolkit";

import canvasNodeService from "../services/canvas-node.service";

// Nodes are normalised: { ids: [...], entities: { [nodeId]: node } }.
// Per-node selectors (selectCanvasNodeById) let each canvas node re-render
// only when its own entity changes.
const nodesAdapter = createEntityAdapter();

const initialState = nodesAdapter.getInitialState({
  loading: false,
  saving: false,
  error: null,
});

export const fetchCanvasNodes = createAsyncThunk(
  "canvas/fetchNodes",
  async (workspaceId, { rejectWithValue, signal }) => {
    try {
      return await canvasNodeService.list(workspaceId, { signal });
    } catch (error) {
      return rejectWithValue(error?.message || "Unable to load canvas nodes");
    }
  }
);

export const createCanvasNode = createAsyncThunk(
  "canvas/createNode",
  async ({ workspaceId, payload }, { rejectWithValue }) => {
    try {
      return await canvasNodeService.create(workspaceId, payload);
    } catch (error) {
      return rejectWithValue(error?.message || "Unable to create node");
    }
  }
);

export const updateCanvasNode = createAsyncThunk(
  "canvas/updateNode",
  async ({ workspaceId, nodeId, payload }, { rejectWithValue }) => {
    try {
      return await canvasNodeService.update(workspaceId, nodeId, payload);
    } catch (error) {
      // 409 NODE_CONFLICT: someone saved newer text; the response carries
      // the current node (reducer below stores it).
      if (error?.status === 409 && error?.code === "NODE_CONFLICT") {
        return rejectWithValue(error.message, { conflict: true, node: error?.data?.data?.node || null });
      }
      return rejectWithValue(error?.message || "Unable to update node");
    }
  }
);

export const lockCanvasNode = createAsyncThunk(
  "canvas/lockNode",
  async ({ workspaceId, nodeId }, { rejectWithValue }) => {
    try {
      return await canvasNodeService.lock(workspaceId, nodeId);
    } catch (error) {
      return rejectWithValue(error?.message || "Unable to lock node");
    }
  }
);

export const unlockCanvasNode = createAsyncThunk(
  "canvas/unlockNode",
  async ({ workspaceId, nodeId }, { rejectWithValue }) => {
    try {
      return await canvasNodeService.unlock(workspaceId, nodeId);
    } catch (error) {
      return rejectWithValue(error?.message || "Unable to unlock node");
    }
  }
);

export const updateCanvasNodePermissions = createAsyncThunk(
  "canvas/updateNodePermissions",
  async ({ workspaceId, nodeId, payload }, { rejectWithValue }) => {
    try {
      return await canvasNodeService.updatePermissions(workspaceId, nodeId, payload);
    } catch (error) {
      return rejectWithValue(error?.message || "Unable to update node permissions");
    }
  }
);

export const deleteCanvasNode = createAsyncThunk(
  "canvas/deleteNode",
  async ({ workspaceId, nodeId }, { rejectWithValue }) => {
    try {
      await canvasNodeService.remove(workspaceId, nodeId);
      return nodeId;
    } catch (error) {
      return rejectWithValue(error?.message || "Unable to delete node");
    }
  }
);

const canvasSlice = createSlice({
  name: "canvas",
  initialState,
  reducers: {
    // Optimistic local-only position update while dragging (no API call)
    updateNodePositionLocally(state, action) {
      const { nodeId, x, y } = action.payload;
      const node = state.entities[nodeId];
      if (node) {
        node.x = x;
        node.y = y;
      }
    },
    updateNodeDataLocally(state, action) {
      const { nodeId, patch } = action.payload;
      const node = state.entities[nodeId];
      if (node) {
        node.data = { ...(node.data || {}), ...patch };
      }
    },
    // Many local/remote position and data updates in one store update
    // (one per animation frame): [{ nodeId, x?, y?, patch? }].
    applyNodeUpdatesLocally(state, action) {
      for (const { nodeId, x, y, patch } of action.payload || []) {
        const node = state.entities[nodeId];
        if (!node) continue;
        if (typeof x === "number" && typeof y === "number") {
          node.x = x;
          node.y = y;
        }
        if (patch) node.data = { ...(node.data || {}), ...patch };
      }
    },
    upsertNodeLocally(state, action) {
      const node = action.payload;
      if (!node?.id) return;
      nodesAdapter.upsertOne(state, node);
    },
    removeNodeLocally(state, action) {
      const nodeId = action.payload;
      if (!nodeId) return;
      nodesAdapter.removeOne(state, nodeId);
    },
    setCanvasConnectionError(state, action) {
      state.error = action.payload || null;
    },
    clearCanvas(state) {
      nodesAdapter.removeAll(state);
      state.error = null;
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchCanvasNodes.pending, (state) => {
        state.loading = true;
        state.error = null;
      })
      .addCase(fetchCanvasNodes.fulfilled, (state, action) => {
        state.loading = false;
        const nodes = action.payload?.data?.nodes || [];
        nodesAdapter.setAll(state, nodes);
      })
      .addCase(fetchCanvasNodes.rejected, (state, action) => {
        if (action.meta.aborted) return; // left the page; a new load may be running
        state.loading = false;
        state.error = action.payload || "Unable to load canvas nodes";
      })
      .addCase(createCanvasNode.pending, (state) => {
        state.saving = true;
      })
      .addCase(createCanvasNode.fulfilled, (state, action) => {
        state.saving = false;
        const node = action.payload?.data?.node;
        if (node) {
          nodesAdapter.setOne(state, node);
        }
      })
      .addCase(createCanvasNode.rejected, (state, action) => {
        state.saving = false;
        state.error = action.payload || "Unable to create node";
      })
      .addCase(updateCanvasNode.fulfilled, (state, action) => {
        const node = action.payload?.data?.node;
        if (node) {
          nodesAdapter.setOne(state, node);
        }
      })
      .addCase(lockCanvasNode.fulfilled, (state, action) => {
        const node = action.payload?.data?.node;
        if (node) {
          nodesAdapter.setOne(state, node);
        }
      })
      .addCase(unlockCanvasNode.fulfilled, (state, action) => {
        const node = action.payload?.data?.node;
        if (node) {
          nodesAdapter.setOne(state, node);
        }
      })
      .addCase(updateCanvasNodePermissions.fulfilled, (state, action) => {
        const node = action.payload?.data?.node;
        if (node) {
          nodesAdapter.setOne(state, node);
        }
      })
      .addCase(deleteCanvasNode.fulfilled, (state, action) => {
        const nodeId = action.payload;
        if (nodeId) {
          nodesAdapter.removeOne(state, nodeId);
        }
      });
  },
});

export const {
  applyNodeUpdatesLocally,
  updateNodePositionLocally,
  updateNodeDataLocally,
  upsertNodeLocally,
  removeNodeLocally,
  setCanvasConnectionError,
  clearCanvas,
} = canvasSlice.actions;

const nodeSelectors = nodesAdapter.getSelectors((state) => state.canvas);
export const selectCanvasNodeEntities = nodeSelectors.selectEntities;
export const selectAllCanvasNodes = nodeSelectors.selectAll; // memoised
export const selectCanvasNodeById = nodeSelectors.selectById;

export default canvasSlice.reducer;
