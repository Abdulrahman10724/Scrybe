import { useMemo } from "react";
import { useSelector } from "react-redux";
import { useNavigate } from "react-router-dom";

import { selectAllCanvasNodes } from "@/redux/canvasSlice";
import { ChatNotice, MessagesLoading } from "./ChatStates";
import { MessageComposer } from "./MessageComposer";
import { MessageList } from "./MessageList";
import { TypingIndicator } from "./TypingIndicator";

const NO_MESSAGES = [];

// One channel's messages and the place to write, used by the Chat page and by
// the panel on the canvas. `chat` is what useWorkspaceChat returns.
export function Conversation({ workspaceId, channel, chat, currentUser, canWrite }) {
  const navigate = useNavigate();
  const members = useSelector((state) => state.members.list);
  const nodes = useSelector(selectAllCanvasNodes);
  const memberNames = useMemo(() => members.map((member) => member.name), [members]);
  const nodesById = useMemo(() => new Map(nodes.map((node) => [node.id, node])), [nodes]);

  const { editMessage, removeMessage, sendMessage, emitTyping } = chat;
  const messages = chat.messagesByChannel[channel.id] || NO_MESSAGES;
  const typingUsers = (chat.typingByChannel[channel.id] || []).filter((user) => user.id !== currentUser?.id);

  // Stable, so a new message doesn't draw all the others again.
  const handlers = useMemo(
    () => ({
      onOpenNode: (nodeId) => navigate(`/workspace/${workspaceId}/canvas?node=${nodeId}`),
      onEdit: async (message, content) => {
        const result = await editMessage(message.channelId, message.id, { content });
        return result.meta.requestStatus === "fulfilled";
      },
      onDelete: (message) => removeMessage(message.channelId, message.id),
    }),
    [editMessage, navigate, removeMessage, workspaceId],
  );

  return (
    <>
      {chat.errorMessages && messages.length === 0 ? (
        <ChatNotice title="The messages didn't load" action={{ label: "Try again", onClick: () => chat.refreshMessages(channel.id) }}>
          {chat.errorMessages}
        </ChatNotice>
      ) : chat.loadingMessages && messages.length === 0 ? (
        <MessagesLoading />
      ) : messages.length === 0 ? (
        <ChatNotice title={`Nothing in #${channel.name} yet`}>
          {canWrite ? "Write the first message below. You can mention people and link notes from the canvas." : "Messages from the team show up here."}
        </ChatNotice>
      ) : (
        <MessageList
          key={`messages-${channel.id}`}
          messages={messages}
          currentUserId={currentUser?.id}
          canWrite={canWrite}
          memberNames={memberNames}
          nodesById={nodesById}
          {...handlers}
        />
      )}
      <TypingIndicator users={typingUsers} />
      {canWrite ? (
        <MessageComposer
          key={`composer-${channel.id}`}
          channelName={channel.name}
          sending={chat.sending}
          members={members}
          nodes={nodes}
          onSend={async (content) => {
            const result = await sendMessage(channel.id, { content });
            return result.meta.requestStatus === "fulfilled";
          }}
          onTyping={(isTyping) => emitTyping(channel.id, isTyping)}
        />
      ) : (
        <p className="border-t border-[color:var(--border)] px-4 py-4 text-[15px] text-[color:var(--foreground-muted)] sm:px-6">
          Viewers can read the chat but not write in it.
        </p>
      )}
    </>
  );
}
