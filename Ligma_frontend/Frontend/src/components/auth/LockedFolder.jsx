const TABS = ["Canvas", "Tasks", "Chat", "History"];

// Your desk in a folder. The padlock springs open while you are let in.
export function LockedFolder({ email, isOpen }) {
  return (
    <div className="folder" data-open={isOpen || undefined}>
      <div className="folder-tabs">{TABS.map((tab) => <span key={tab}>{tab}</span>)}</div>
      <div className="folder-front">
        <p className="folder-label"><span>Everything is where you left it</span><b>{email || "you@example.com"}</b></p>
        <span className="folder-strap" />
        <svg className="padlock-big" viewBox="0 0 96 128" width="96" height="128">
          <path className="padlock-shackle" d="M24 62V36a24 24 0 0 1 48 0V62" fill="none" stroke="#C3CCC8" strokeWidth="11" />
          <rect x="8" y="54" width="80" height="66" rx="9" fill="#FFD84A" />
          <path d="M8 104h80v7a9 9 0 0 1-9 9H17a9 9 0 0 1-9-9Z" fill="#E3B41E" />
          <circle cx="48" cy="80" r="8" fill="#14211E" />
          <path d="M44 82h8l3 19H41Z" fill="#14211E" />
        </svg>
      </div>
    </div>
  );
}
