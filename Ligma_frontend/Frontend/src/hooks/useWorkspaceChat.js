import { useCallback, useEffect, useRef } from "react";
import { useDispatch, useSelector } from "react-redux";
import useSocket from "@/hooks/useSocket";
import {
  clearWorkspaceChat,
  createChatChannel,
  deleteChatMessage,
  fetchChannelMessages,
  fetchChatChannels,
  receiveChatChannel,
  receiveChatMessage,
  receiveChatMessageUpdate,
  removeChatChannel,
  removeChatMessageLocally,
  setActiveChatChannel,
  setChannelTypingState,
  sendChatMessage,
  updateChatMessage,
} from "@/redux/chatSlice";

// A "stopped typing" event can get lost (closed tab, dropped connection).
const TYPING_EXPIRY_MS = 6000;
// Re-announce typing at most this often while the user keeps typing.
const TYPING_EMIT_INTERVAL_MS = 2000;

export function useWorkspaceChat(workspaceId) {
  const dispatch = useDispatch();
  const chat = useSelector((state) => state.chat);
  const { on, off, emit } = useSocket({ workspaceId, autoJoin: true });

  useEffect(() => {
    if (!workspaceId) return;
    dispatch(fetchChatChannels(workspaceId));
    return () => {
      dispatch(clearWorkspaceChat());
    };
  }, [dispatch, workspaceId]);

  useEffect(() => {
    const typingTimers = new Map();
    const setTyping = (payload, isTyping) => {
      const { channelId, userId, name } = payload || {};
      if (!channelId || !userId) return;
      const key = `${channelId}:${userId}`;
      clearTimeout(typingTimers.get(key));
      typingTimers.delete(key);
      dispatch(setChannelTypingState({ channelId, user: { id: userId, name }, isTyping }));
      if (isTyping) {
        typingTimers.set(key, setTimeout(() => setTyping(payload, false), TYPING_EXPIRY_MS));
      }
    };

    const handleChannelCreated = (payload) => dispatch(receiveChatChannel(payload?.channel || payload));
    const handleChannelDeleted = (payload) => dispatch(removeChatChannel(payload?.channelId || payload?.id || payload));
    const handleMessageCreated = (payload) => dispatch(receiveChatMessage(payload?.message || payload));
    const handleMessageUpdated = (payload) => dispatch(receiveChatMessageUpdate(payload?.message || payload));
    const handleMessageDeleted = (payload) => dispatch(removeChatMessageLocally({
      channelId: payload?.channelId,
      messageId: payload?.messageId || payload?.id,
    }));
    const handleTyping = (payload) => setTyping(payload, true);
    const handleStoppedTyping = (payload) => setTyping(payload, false);

    on("chat:channel-created", handleChannelCreated);
    on("chat:channel-deleted", handleChannelDeleted);
    on("chat:message", handleMessageCreated);
    on("chat:message-updated", handleMessageUpdated);
    on("chat:message-deleted", handleMessageDeleted);
    on("chat:typing", handleTyping);
    on("chat:stopped-typing", handleStoppedTyping);

    return () => {
      off("chat:channel-created", handleChannelCreated);
      off("chat:channel-deleted", handleChannelDeleted);
      off("chat:message", handleMessageCreated);
      off("chat:message-updated", handleMessageUpdated);
      off("chat:message-deleted", handleMessageDeleted);
      off("chat:typing", handleTyping);
      off("chat:stopped-typing", handleStoppedTyping);
      for (const timer of typingTimers.values()) clearTimeout(timer);
    };
  }, [dispatch, off, on]);

  // Typing events go to the channel's room only. `emit` changes with the
  // connection status, so the room is joined again after a reconnect.
  const activeChannelId = chat.activeChannelId;
  useEffect(() => {
    if (!workspaceId || !activeChannelId) return undefined;
    emit("chat:join-channel", { workspaceId, channelId: activeChannelId });
    return () => emit("chat:leave-channel", { workspaceId, channelId: activeChannelId });
  }, [activeChannelId, emit, workspaceId]);

  useEffect(() => {
    if (!workspaceId || !chat.activeChannelId) return;
    dispatch(fetchChannelMessages({ workspaceId, channelId: chat.activeChannelId, params: { limit: 100 } }));
  }, [chat.activeChannelId, dispatch, workspaceId]);

  const selectChannel = useCallback(
    (channelId) => dispatch(setActiveChatChannel(channelId)),
    [dispatch]
  );

  const createChannel = useCallback(
    (payload) => dispatch(createChatChannel({ workspaceId, payload })),
    [dispatch, workspaceId]
  );

  const refreshChannels = useCallback(
    () => dispatch(fetchChatChannels(workspaceId)),
    [dispatch, workspaceId]
  );

  const refreshMessages = useCallback(
    (channelId) => dispatch(fetchChannelMessages({ workspaceId, channelId, params: { limit: 100 } })),
    [dispatch, workspaceId]
  );

  const sendMessage = useCallback(
    (channelId, payload) => dispatch(sendChatMessage({ workspaceId, channelId, payload })),
    [dispatch, workspaceId]
  );

  const editMessage = useCallback(
    (channelId, messageId, payload) => dispatch(updateChatMessage({ workspaceId, channelId, messageId, payload })),
    [dispatch, workspaceId]
  );

  const removeMessage = useCallback(
    (channelId, messageId) => dispatch(deleteChatMessage({ workspaceId, channelId, messageId })),
    [dispatch, workspaceId]
  );

  const lastTypingRef = useRef({ channelId: null, at: 0 });
  const emitTyping = useCallback(
    (channelId, isTyping) => {
      const last = lastTypingRef.current;
      if (!isTyping) {
        if (!last.at) return;
        lastTypingRef.current = { channelId: null, at: 0 };
        emit("chat:stopped-typing", { workspaceId, channelId });
        return;
      }
      if (last.channelId === channelId && Date.now() - last.at < TYPING_EMIT_INTERVAL_MS) return;
      lastTypingRef.current = { channelId, at: Date.now() };
      emit("chat:typing", { workspaceId, channelId });
    },
    [emit, workspaceId]
  );

  return {
    ...chat,
    selectChannel,
    createChannel,
    refreshChannels,
    refreshMessages,
    sendMessage,
    editMessage,
    removeMessage,
    emitTyping,
  };
}

export default useWorkspaceChat;
