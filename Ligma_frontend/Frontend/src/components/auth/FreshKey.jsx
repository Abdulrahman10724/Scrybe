import { KEY_CUTS, getKeyBlade } from "@/lib/auth/key-blade";

// A key cut while you type: one cut for each of the characters you need.
// It knows only how many there are, never which.
export function FreshKey({ cuts = 0, tag, stamp }) {
  const count = Math.min(cuts, KEY_CUTS);
  return (
    <div className="key">
      <svg viewBox="0 0 560 190" width="560" height="190">
        <path d={getKeyBlade(count)} fill="#E3B41E" />
        <path d="M150 84H524" stroke="#14211E" strokeOpacity="0.45" strokeWidth="6" />
        <path fillRule="evenodd" d="M90 24a70 70 0 1 0 0 140a70 70 0 1 0 0-140ZM62 72a22 22 0 1 0 0 44a22 22 0 1 0 0-44Z" fill="#FFD84A" />
      </svg>
      <div className="key-tag">
        <p>{tag}</p>
        {stamp && <span className="postmark" data-tone="bad">{stamp}</span>}
      </div>
    </div>
  );
}
