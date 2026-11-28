import { useEffect, useState } from "react";
import {
  motion,
  useScroll,
  useSpring,
  useTransform,
  useReducedMotion,
} from "motion/react";

const TICKS = [0, 0.2, 0.4, 0.6, 0.8, 1];

function Tick({ at, progress }) {
  const fill = useTransform(progress, [Math.max(at - 0.02, 0), at], [0, 1]);
  const scale = useTransform(progress, [Math.max(at - 0.02, 0), at], [0.6, 1]);
  return (
    <div style={{ position: "absolute", top: `${at * 100}%`, left: "50%" }}>
      <div
        style={{
          width: 10,
          height: 10,
          marginLeft: -5,
          marginTop: -5,
          borderRadius: "50%",
          border: "2px solid var(--border-strong)",
          background: "var(--background)",
          position: "relative",
        }}
      >
        <motion.span
          style={{
            position: "absolute",
            inset: -2,
            borderRadius: "50%",
            background: "var(--primary)",
            opacity: fill,
            scale,
            boxShadow: "0 0 10px var(--primary)",
          }}
        />
      </div>
    </div>
  );
}

function ScrollTrailInner() {
  const reduce = useReducedMotion();
  const { scrollYProgress } = useScroll();
  const progress = useSpring(scrollYProgress, {
    stiffness: 120,
    damping: 24,
    mass: 0.4,
  });
  const headTop = useTransform(progress, [0, 1], ["0%", "100%"]);
  // tail pehle 4% scroll me dheere dheere "grow" hoti hai
  const tailScale = useTransform(progress, [0, 0.04], [0, 1]);

  if (reduce) return null;

  return (
    <div
      aria-hidden="true"
      className="hidden md:block"
      style={{
        position: "fixed",
        left: 12,
        top: 90,
        bottom: 40,
        width: 2,
        zIndex: 50,
        pointerEvents: "none",
      }}
    >
      {/* faint full track */}
      <div
        style={{
          position: "absolute",
          inset: 0,
          background: "var(--border)",
          borderRadius: 2,
        }}
      />

      {/* line left behind (shimmering) */}
      <motion.div
        style={{
          position: "absolute",
          inset: 0,
          transformOrigin: "top",
          scaleY: progress,
          backgroundImage:
            "linear-gradient(to bottom, #0D9488, #4F46E5, #0D9488, #4F46E5)",
          backgroundSize: "100% 200%",
          animation: "trail-flow 2.4s linear infinite",
          borderRadius: 2,
          boxShadow: "0 0 8px rgba(13,148,136,0.5)",
        }}
      />

      {/* milestone nodes */}
      {TICKS.map((t) => (
        <Tick key={t} at={t} progress={progress} />
      ))}

      {/* Head + tail ride a full-height layer moved with translateY (a
          percentage of its own height = the track height), so scrolling
          animates a transform instead of `top` (no layout per frame). */}
      <motion.div style={{ position: "absolute", inset: 0, y: headTop, pointerEvents: "none" }}>
      {/* comet tail — head ke peeche glowing line */}
      <motion.div
        style={{
          position: "absolute",
          left: "50%",
          top: 0,
          width: 5,
          height: 90,
          marginLeft: -2.5,
          y: "-100%",
          scaleY: tailScale,
          transformOrigin: "bottom",
          background:
            "linear-gradient(to top, rgba(79,70,229,0.9), rgba(13,148,136,0.45), transparent)",
          filter: "blur(1.5px)",
          borderRadius: 4,
        }}
      />

      {/* moving head node */}
      <div style={{ position: "absolute", left: "50%", top: 0 }}>
        <span
          style={{
            position: "absolute",
            width: 18,
            height: 18,
            marginLeft: -9,
            marginTop: -9,
            borderRadius: "50%",
            background: "rgba(79,70,229,0.25)",
            animation: "trail-ping 1.6s ease-out infinite",
          }}
        />
        <span
          style={{
            position: "absolute",
            width: 12,
            height: 12,
            marginLeft: -6,
            marginTop: -6,
            borderRadius: "50%",
            background: "linear-gradient(135deg,#0D9488,#4F46E5)",
            border: "2px solid var(--surface)",
            boxShadow: "0 0 14px rgba(79,70,229,0.7)",
          }}
        />
      </div>
      </motion.div>

      <style>{`
        @keyframes trail-ping {
          0%   { transform: scale(0.6); opacity: 0.9; }
          100% { transform: scale(2);   opacity: 0; }
        }
        @keyframes trail-flow {
          from { background-position: 0 0; }
          to   { background-position: 0 200%; }
        }
      `}</style>
    </div>
  );
}
export default function ScrollTrail() {
  const [show, setShow] = useState(
    () => typeof window !== "undefined" && window.matchMedia("(min-width: 768px)").matches
  );

  useEffect(() => {
    const mq = window.matchMedia("(min-width: 768px)");
    const onChange = (e) => setShow(e.matches);
    mq.addEventListener("change", onChange);
    return () => mq.removeEventListener("change", onChange);
  }, []);

  return show ? <ScrollTrailInner /> : null;
}