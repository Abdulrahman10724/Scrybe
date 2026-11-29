import { createAsyncThunk, createSlice } from "@reduxjs/toolkit";

import memberService from "../services/member.service";
import { fulfilledEntry, isFresh, pendingEntry, readFetchArg } from "../lib/fetch-cache";

const initialState = {
  list: [],
  pendingInvitations: [],
  // Bookkeeping for fetchWorkspaceMembers: { status, at, workspaceId }.
  listRequest: null,
  loading: false,
  saving: false,
  error: null,
};

export const fetchWorkspaceMembers = createAsyncThunk(
  "members/fetchAll",
  async (arg, { rejectWithValue }) => {
    try {
      return await memberService.listByWorkspace(readFetchArg(arg, "workspaceId").id);
    } catch (error) {
      return rejectWithValue(error?.message || "Unable to load members");
    }
  },
  {
    // Canvas, tasks and chat each load the member list on mount; switching
    // between them within 30 s reuses it (member removals and role changes
    // arrive over the socket). { workspaceId, force: true } reloads.
    condition: (arg, { getState }) => {
      const { id, force } = readFetchArg(arg, "workspaceId");
      if (force) return true;
      const { listRequest: request } = getState().members;
      return !(request?.workspaceId === id && isFresh(request));
    },
  }
);

export const changeMemberRole = createAsyncThunk(
  "members/changeRole",
  async ({ workspaceId, userId, role }, { rejectWithValue }) => {
    try {
      return await memberService.changeRole(workspaceId, userId, role);
    } catch (error) {
      return rejectWithValue(error?.message || "Unable to change role");
    }
  }
);

export const removeMember = createAsyncThunk(
  "members/remove",
  async ({ workspaceId, userId }, { rejectWithValue }) => {
    try {
      await memberService.remove(workspaceId, userId);
      return userId;
    } catch (error) {
      return rejectWithValue(error?.message || "Unable to remove member");
    }
  }
);

export const fetchPendingInvitations = createAsyncThunk(
  "members/fetchPendingInvitations",
  async (workspaceId, { rejectWithValue }) => {
    try {
      return await memberService.listPendingInvitations(workspaceId);
    } catch (error) {
      return rejectWithValue(error?.message || "Unable to load invitations");
    }
  }
);

const memberSlice = createSlice({
  name: "members",
  initialState,
  reducers: {
    clearMembers(state) {
      state.list = [];
      state.listRequest = null;
      state.pendingInvitations = [];
      state.error = null;
    },
    // Optimistic role change — applied instantly, rolled back on failure.
    setMemberRoleLocally(state, action) {
      const { userId, role } = action.payload || {};
      if (!userId || !role) return;
      state.list = state.list.map((m) => (m.userId === userId ? { ...m, role } : m));
    },
    removeMemberLocally(state, action) {
      const userId = action.payload;
      if (!userId) return;
      state.list = state.list.filter((m) => m.userId !== userId);
    },
  },
  extraReducers: (builder) => {
    builder
      .addCase(fetchWorkspaceMembers.pending, (state, action) => {
        state.loading = true;
        state.error = null;
        state.listRequest = { ...pendingEntry(), workspaceId: readFetchArg(action.meta.arg, "workspaceId").id };
      })
      .addCase(fetchWorkspaceMembers.fulfilled, (state, action) => {
        state.loading = false;
        state.list = action.payload?.data?.members || [];
        state.listRequest = { ...fulfilledEntry(), workspaceId: readFetchArg(action.meta.arg, "workspaceId").id };
      })
      .addCase(fetchWorkspaceMembers.rejected, (state, action) => {
        state.loading = false;
        state.listRequest = null;
        state.error = action.payload || "Unable to load members";
      })
      .addCase(changeMemberRole.pending, (state) => {
        state.saving = true;
        state.error = null;
      })
      .addCase(changeMemberRole.fulfilled, (state, action) => {
        state.saving = false;
        const updated = action.payload?.data?.member;
        if (updated) {
          state.list = state.list.map((m) => (m.userId === updated.userId ? { ...m, role: updated.role } : m));
        }
      })
      .addCase(changeMemberRole.rejected, (state, action) => {
        state.saving = false;
        state.error = action.payload || "Unable to change role";
      })
      .addCase(removeMember.pending, (state) => {
        state.saving = true;
        state.error = null;
      })
      .addCase(removeMember.fulfilled, (state, action) => {
        state.saving = false;
        const removedUserId = action.payload;
        state.list = state.list.filter((m) => m.userId !== removedUserId);
      })
      .addCase(removeMember.rejected, (state, action) => {
        state.saving = false;
        state.error = action.payload || "Unable to remove member";
      })
      .addCase(fetchPendingInvitations.fulfilled, (state, action) => {
        state.pendingInvitations = action.payload?.data?.invitations || [];
      });
  },
});

export const { clearMembers, setMemberRoleLocally, removeMemberLocally } = memberSlice.actions;
export default memberSlice.reducer;
