import { fitHand } from "@/lib/auth/fit-hand";

const BITS = Array.from({ length: 16 }, (_, i) => i);

// A letter addressed while you type. `stamp` is what the post office put on it,
// `tone` its ink; `letter` is a sheet pulled out at the top.
export function AddressedEnvelope({ to, postage = "Scrybe", stamp, tone = "quiet", letter, hasBits }) {
  return (
    <div className="mail">
      {letter && <p className="mail-letter">{letter}</p>}
      <div className="mail-front">
        <span className="postage">{postage}</span>
        <p className="mail-address" style={{ fontSize: fitHand(to, 32, 20) }}>{to}</p>
        {stamp && <span key={stamp} className="postmark" data-tone={tone}>{stamp}</span>}
      </div>
      {hasBits && <div className="paper-bits">{BITS.map((i) => <i key={i} style={{ "--i": i }} />)}</div>}
    </div>
  );
}
