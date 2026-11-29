import { configureStore } from "@reduxjs/toolkit";
import { afterEach, describe, expect, it, vi } from "vitest";
import { isFresh, readFetchArg } from "../../lib/fetch-cache";
import memberService from "../../services/member.service";
import invitationService from "../../services/invitation.service";
import workspaceService from "../../services/workspace.service";
import membersReducer, { clearMembers, fetchWorkspaceMembers } from "../memberSlice";
import invitationsReducer, { fetchMyPendingInvitations } from "../invitationSlice";
import workspaceReducer, { clearActiveWorkspace, fetchWorkspaceById } from "../workspaceSlice";

const makeStore = () =>
  configureStore({ reducer: { members: membersReducer, invitations: invitationsReducer, workspace: workspaceReducer } });

afterEach(() => {
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("fetch-cache", () => {
  it("treats in-flight and recent results as fresh", () => {
    expect(isFresh(null)).toBe(false);
    expect(isFresh({ status: "pending", at: 0 }, 1000, 999999)).toBe(true);
    expect(isFresh({ status: "fulfilled", at: 1000 }, 1000, 1500)).toBe(true);
    expect(isFresh({ status: "fulfilled", at: 1000 }, 1000, 2001)).toBe(false);
  });

  it("reads plain ids and { id, force } args", () => {
    expect(readFetchArg("w1", "workspaceId")).toEqual({ id: "w1", force: false });
    expect(readFetchArg({ workspaceId: "w1", force: true }, "workspaceId")).toEqual({ id: "w1", force: true });
  });
});

describe("deduplicated thunks", () => {
  it("members: one request for concurrent and repeated loads of the same workspace", async () => {
    const list = vi.spyOn(memberService, "listByWorkspace").mockResolvedValue({ data: { members: [{ userId: "u" }] } });
    const store = makeStore();
    await Promise.all([store.dispatch(fetchWorkspaceMembers("w1")), store.dispatch(fetchWorkspaceMembers("w1"))]);
    await store.dispatch(fetchWorkspaceMembers("w1"));
    expect(list).toHaveBeenCalledTimes(1);
    expect(store.getState().members.list).toEqual([{ userId: "u" }]);

    await store.dispatch(fetchWorkspaceMembers("w2")); // other workspace
    await store.dispatch(fetchWorkspaceMembers({ workspaceId: "w2", force: true })); // forced
    expect(list).toHaveBeenCalledTimes(3);

    store.dispatch(clearMembers()); // cleared list must be reloaded
    await store.dispatch(fetchWorkspaceMembers("w2"));
    expect(list).toHaveBeenCalledTimes(4);
  });

  it("members: reloads once the cached result is older than 30 s", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const list = vi.spyOn(memberService, "listByWorkspace").mockResolvedValue({ data: { members: [] } });
    const store = makeStore();
    await store.dispatch(fetchWorkspaceMembers("w1"));
    vi.setSystemTime(Date.now() + 31_000);
    await store.dispatch(fetchWorkspaceMembers("w1"));
    expect(list).toHaveBeenCalledTimes(2);
  });

  it("members: a failed load is not cached", async () => {
    const list = vi
      .spyOn(memberService, "listByWorkspace")
      .mockRejectedValueOnce(new Error("down"))
      .mockResolvedValue({ data: { members: [] } });
    const store = makeStore();
    await store.dispatch(fetchWorkspaceMembers("w1"));
    await store.dispatch(fetchWorkspaceMembers("w1"));
    expect(list).toHaveBeenCalledTimes(2);
  });

  it("workspace: layout + settings mount -> one request; a cleared workspace reloads", async () => {
    const get = vi.spyOn(workspaceService, "getById").mockResolvedValue({ data: { workspace: { id: "w1" } } });
    const store = makeStore();
    await Promise.all([store.dispatch(fetchWorkspaceById("w1")), store.dispatch(fetchWorkspaceById("w1"))]);
    expect(get).toHaveBeenCalledTimes(1);
    await store.dispatch(fetchWorkspaceById({ workspaceId: "w1", force: true }));
    expect(get).toHaveBeenCalledTimes(2);
    store.dispatch(clearActiveWorkspace());
    await store.dispatch(fetchWorkspaceById("w1"));
    expect(get).toHaveBeenCalledTimes(3);
  });

  it("invitation inbox: second mount reuses it, realtime events force a reload", async () => {
    const inbox = vi.spyOn(invitationService, "listInbox").mockResolvedValue({ data: { invitations: [] } });
    const store = makeStore();
    await store.dispatch(fetchMyPendingInvitations());
    await store.dispatch(fetchMyPendingInvitations());
    expect(inbox).toHaveBeenCalledTimes(1);
    await store.dispatch(fetchMyPendingInvitations({ force: true }));
    expect(inbox).toHaveBeenCalledTimes(2);
  });
});
