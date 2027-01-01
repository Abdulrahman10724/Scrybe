import { fitHand } from "@/lib/auth/fit-hand";

// The sticker you get at the door, written while you type.
export function NameBadge({ name, email }) {
  const shown = name.trim();
  return (
    <div className="badge">
      <span className="badge-clip" />
      <p className="badge-head"><b>Hello</b>my name is</p>
      <p className="badge-name" data-empty={!shown || undefined} style={{ fontSize: fitHand(shown || "Your name", 76, 9) }}>{shown || "Your name"}</p>
      <p className="badge-foot">{email.trim() || "you@example.com"}</p>
    </div>
  );
}
