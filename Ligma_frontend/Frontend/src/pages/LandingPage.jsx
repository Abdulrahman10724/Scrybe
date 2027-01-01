import { useEffect, useState } from "react";

import { Journey } from "@/components/landing/Journey";
import { LandingFooter } from "@/components/landing/LandingFooter";
import { LandingNav } from "@/components/landing/LandingNav";
import { useMediaQuery } from "@/hooks/useMediaQuery";
import { warmUpBackend } from "@/lib/warmup";
import "@/components/landing/landing.css";

const TITLE = "Scrybe: a shared mat for your team's notes";
const DESCRIPTION =
  "Write a note and Scrybe puts it where it belongs: tasks, decisions, open questions. A live canvas for your team, with every move kept in the history.";
// Flying over the mat needs room, a real pointer's scroll and no wish for less motion.
const CAMERA_QUERY = "(min-width: 1024px) and (min-height: 600px) and (prefers-reduced-motion: no-preference)";

function setDescription(content) {
  let meta = document.querySelector('meta[name="description"]');
  if (!meta) {
    meta = document.createElement("meta");
    meta.name = "description";
    document.head.appendChild(meta);
  }
  meta.content = content;
}

export default function LandingPage() {
  const hasCamera = useMediaQuery(CAMERA_QUERY);
  const [scene, setScene] = useState(null);

  useEffect(() => {
    document.title = TITLE;
    setDescription(DESCRIPTION);
    // Render's free tier sleeps; wake the API while the visitor reads.
    warmUpBackend();
    return () => {
      document.title = "Scrybe";
    };
  }, []);

  return (
    <div className="landing">
      <LandingNav scene={scene} />
      <main>
        <Journey key={hasCamera ? "camera" : "stack"} hasCamera={hasCamera} onScene={setScene} />
      </main>
      <LandingFooter />
    </div>
  );
}
