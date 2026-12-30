import { lazy, useEffect } from "react";
import LandingNav from "../components/landing/LandingNav";
import HeroSection from "../components/landing/HeroSection";
import ScrollTrail from "../components/landing/ScrollTrail";
import CursorTrail from "../components/landing/CursorTrail";
import DeferredSection from "../components/landing/DeferredSection";
import { warmUpBackend } from "../lib/warmup";

// Below the fold: separate chunks, mounted when scrolled near.
const PresenceStrip = lazy(() => import("../components/landing/PresenceStrip"));
const HowItWorksSection = lazy(() => import("../components/landing/HowItWorksSection"));
const FeatureGrid = lazy(() => import("../components/landing/FeatureGrid"));
const TimeTravelSection = lazy(() => import("../components/landing/TimeTravelSection"));
const RBACSection = lazy(() => import("../components/landing/RBACSection"));
const StatsSection = lazy(() => import("../components/landing/StatsSection"));
const FinalCTASection = lazy(() => import("../components/landing/FinalCTASection"));
const LandingFooter = lazy(() => import("../components/landing/LandingFooter"));

export default function LandingPage() {
  // Set page title & meta
  useEffect(() => {
    document.title = "Scrybe — AI-Powered Collaborative Infinite Canvas";
    // meta description
    let meta = document.querySelector('meta[name="description"]');
    if (!meta) {
      meta = document.createElement("meta");
      meta.name = "description";
      document.head.appendChild(meta);
    }
    meta.content =
      "Scrybe turns your team's brainstorming sessions into structured tasks automatically. Infinite canvas + real-time multiplayer + AI intent classification = zero manual Jira tickets.";
  }, []);

  // Render's free tier sleeps; start waking the API while the visitor reads.
  useEffect(() => {
    warmUpBackend();
  }, []);

  return (
    <div
      style={{
        minHeight: "100vh",
        background: "var(--background)",
        color: "var(--foreground)",
        fontFamily: "var(--font-sans)",
        overflowX: "hidden",
      }}
    >
      <ScrollTrail />
      <CursorTrail />
      <LandingNav />
      <main>
        <HeroSection />
        <DeferredSection estimatedHeight={200}>
          <PresenceStrip />
        </DeferredSection>
        <DeferredSection id="how-it-works" estimatedHeight={1100}>
          <HowItWorksSection />
        </DeferredSection>
        <DeferredSection id="features" estimatedHeight={1000}>
          <FeatureGrid />
        </DeferredSection>
        <DeferredSection id="time-travel" estimatedHeight={900}>
          <TimeTravelSection />
        </DeferredSection>
        <DeferredSection estimatedHeight={800}>
          <RBACSection />
        </DeferredSection>
        <DeferredSection estimatedHeight={420}>
          <StatsSection />
        </DeferredSection>
        <DeferredSection estimatedHeight={520}>
          <FinalCTASection />
        </DeferredSection>
      </main>
      <DeferredSection estimatedHeight={80}>
        <LandingFooter />
      </DeferredSection>
    </div>
  );
}
