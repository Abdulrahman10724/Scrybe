import { useMemo, useState } from "react";
import { Plus, Search } from "lucide-react";

// Channels as divider tabs on the side of the pad.
export function ChannelList({ channels, activeChannelId, canCreate, onSelect, onCreate }) {
  const [query, setQuery] = useState("");
  const shown = useMemo(() => {
    const words = query.trim().toLowerCase();
    return channels.filter((channel) => `${channel.name} ${channel.description}`.toLowerCase().includes(words));
  }, [channels, query]);

  return (
    <nav aria-label="Channels" className="flex h-full min-h-0 flex-col">
      <div className="mb-3 flex items-center gap-2 pr-3">
        <label className="mat-field">
          <Search aria-hidden="true" className="h-4 w-4 shrink-0" />
          <span className="sr-only">Find a channel</span>
          <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find a channel" />
        </label>
        {canCreate && (
          <button type="button" onClick={onCreate} aria-label="New channel" title="New channel" className="mat-button grid w-11 shrink-0 place-items-center !px-0">
            <Plus aria-hidden="true" className="h-5 w-5" />
          </button>
        )}
      </div>

      <ul className="-mt-1 grid min-h-0 content-start gap-1.5 overflow-y-auto py-1 pl-1">
        {shown.map((channel) => (
          <li key={channel.id}>
            <button
              type="button"
              aria-current={channel.id === activeChannelId ? "true" : undefined}
              onClick={() => onSelect(channel.id)}
              className="divider-tab"
            >
              <span className="min-w-0 flex-1">
                <span className="block truncate text-[16px] font-semibold">#{channel.name}</span>
                {channel.description && <span className="block truncate text-[14px]">{channel.description}</span>}
              </span>
              {channel.unreadCount > 0 && (
                <span className="unread-count">
                  {channel.unreadCount > 99 ? "99+" : channel.unreadCount}
                  <span className="sr-only"> unread</span>
                </span>
              )}
            </button>
          </li>
        ))}
      </ul>
      {shown.length === 0 && <p className="px-3 py-4 text-[15px] text-[color:var(--mat-ink)]">No channel with that name.</p>}
    </nav>
  );
}
