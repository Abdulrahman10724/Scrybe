import { memo, useState } from "react";

import { MemberAvatar } from "@/components/tasks/MemberAvatar";
import { getNoteTilt } from "@/lib/canvas/note-paper";
import { cn } from "@/lib/utils";
import { contentToDraft } from "@/lib/workspace-chat.utils";
import { formatMessageTime, formatRelativeTime } from "@/lib/workspace-chat.format";
import { MessageActions } from "./MessageActions";
import { MessageEditor } from "./MessageEditor";
import { MessageText } from "./MessageText";

// Others write straight on the pad; your own messages are notes stuck to it.
export const Message = memo(function Message({
  message, isOwn, canWrite, memberNames, nodesById, onOpenNode, onEdit, onDelete,
}) {
  const [editing, setEditing] = useState(false);
  const { user, isGrouped } = message;

  return (
    <article className={cn("message", isOwn && "is-own", isGrouped ? "mt-1.5" : "mt-5")}>
      {!isOwn && (isGrouped ? <span className="w-9 shrink-0" /> : <MemberAvatar member={user} className="h-9 w-9 text-[13px]" />)}
      <div className="min-w-0">
        {(!isGrouped || message.edited) && (
          <p className={cn("flex flex-wrap items-baseline gap-x-2 text-[14px] text-[color:var(--foreground-muted)]", isOwn && "mb-1 justify-end")}>
            {!isGrouped && (
              <>
                <span className="text-[15px] font-semibold text-[color:var(--foreground)]">{isOwn ? "You" : user.name}</span>
                {user.role && <span>{user.role}</span>}
                <time dateTime={message.createdAt}>{formatMessageTime(message.createdAt)}</time>
              </>
            )}
            {message.edited && <span>edited {formatRelativeTime(message.updatedAt)}</span>}
          </p>
        )}
        <div
          className={isOwn ? "message-note" : undefined}
          style={isOwn && !editing ? { "--tilt": `${getNoteTilt(message.id) * 0.3}deg` } : undefined}
        >
          {editing ? (
            <MessageEditor
              content={message.content}
              onSave={(content) => onEdit(message, content)}
              onCancel={() => setEditing(false)}
            />
          ) : (
            <MessageText content={message.content} memberNames={memberNames} nodesById={nodesById} onOpenNode={onOpenNode} />
          )}
        </div>
      </div>
      {!editing && (
        <MessageActions
          text={contentToDraft(message.content).text}
          canManage={isOwn && canWrite}
          onEdit={() => setEditing(true)}
          onDelete={() => onDelete(message)}
        />
      )}
    </article>
  );
});
