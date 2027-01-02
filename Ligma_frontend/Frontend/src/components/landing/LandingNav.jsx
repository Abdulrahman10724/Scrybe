import { Link } from "react-router-dom";
import { Menu } from "lucide-react";

import ThemeToggle from "@/components/ui/ThemeToggle";
import { BrandLogo } from "@/components/ui/BrandLogo";
import { loadLoginPage, loadRegisterPage } from "@/routes/lazyPages";

const TABS = [
  { id: "how-it-works", label: "How it works" },
  { id: "features", label: "Your team" },
  { id: "rights", label: "Who can edit" },
  { id: "time-travel", label: "Time travel" },
];

const scrollToScene = (event, id) => {
  const target = document.getElementById(id);
  if (!target) return;
  event.preventDefault();
  const isCalm = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  target.scrollIntoView({ behavior: isCalm ? "auto" : "smooth" });
  window.history.replaceState(window.history.state, "", `#${id}`);
};

function PhoneMenu() {
  const goTo = (event, id) => {
    event.currentTarget.closest("[popover]").hidePopover();
    scrollToScene(event, id);
  };
  return (
    <>
      <button type="button" className="landing-menu-button" popoverTarget="landing-menu" aria-label="Menu"><Menu size={22} aria-hidden="true" /></button>
      <div id="landing-menu" popover="auto" className="landing-menu paper-sheet">
        <nav aria-label="On this page">
          {TABS.map(({ id, label }) => <a key={id} href={`#${id}`} onClick={(event) => goTo(event, id)}>{label}</a>)}
          <Link to="/login" className="landing-menu-login">Sign in</Link>
        </nav>
        <ThemeToggle />
      </div>
    </>
  );
}

// Paper tabs on the edge of the mat; the scene you are at is pulled out.
export function LandingNav({ scene }) {
  return (
    <header className="landing-nav mat-strip">
      <a href="/" className="brand-link" aria-label="Scrybe, back to the top" onClick={(event) => { event.preventDefault(); window.scrollTo({ top: 0, behavior: "smooth" }); }}><BrandLogo cuts /></a>
      <nav className="landing-tabs" aria-label="On this page">
        {TABS.map(({ id, label }) => (
          <a key={id} href={`#${id}`} className="paper-tab" aria-current={scene === id ? "page" : undefined} onClick={(event) => scrollToScene(event, id)}>{label}</a>
        ))}
      </nav>
      <div className="ml-auto flex items-center gap-1.5 sm:gap-3">
        <ThemeToggle variant="icon" className="landing-theme" />
        <Link to="/login" className="mat-link landing-login" onPointerEnter={loadLoginPage} onFocus={loadLoginPage}>Sign in</Link>
        <Link to="/register" className="desk-open" onPointerEnter={loadRegisterPage} onFocus={loadRegisterPage}>Start free</Link>
        <PhoneMenu />
      </div>
    </header>
  );
}
