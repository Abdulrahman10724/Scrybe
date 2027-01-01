import { CraftKnife } from "@/components/ui/CraftKnife";

// Somebody cut the page out of the mat.
export function CutOutPage() {
  return (
    <div className="cut-out">
      <svg viewBox="0 0 600 300" width="600" height="300">
        <filter id="cut-edge" x="-5%" y="-5%" width="110%" height="110%">
          <feComponentTransfer in="SourceAlpha" result="outside"><feFuncA type="linear" slope="-1" intercept="1" /></feComponentTransfer>
          <feGaussianBlur in="outside" stdDeviation="5" />
          <feOffset dx="3" dy="9" />
          <feComposite in2="SourceAlpha" operator="in" result="shade" />
          <feFlood floodColor="#06201B" floodOpacity="0.75" />
          <feComposite in2="shade" operator="in" />
          <feMerge><feMergeNode in="SourceGraphic" /><feMergeNode /></feMerge>
        </filter>
        <text x="300" y="250" filter="url(#cut-edge)">404</text>
      </svg>
      <span className="cut-piece">4</span>
      <CraftKnife className="cut-out-knife" />
    </div>
  );
}
