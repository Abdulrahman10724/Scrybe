import { useLayoutEffect } from "react";
import { Link } from "react-router-dom";

import { BrandLogo } from "@/components/ui/BrandLogo";
import "./auth.css";

// The mat every sign-in page lies on: an object on the left that follows what
// you do, and a sheet with the words and the form.
export function AuthDesk({ object, title, lead, children }) {
  // You may come from far down the landing page.
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  return (
    <main className="auth-desk mat-floor">
      <Link to="/" className="brand-link auth-brand" aria-label="Scrybe home page"><BrandLogo /></Link>
      <div className="auth-table">
        <div className="auth-object" aria-hidden="true">{object}</div>
        <section className="auth-sheet paper-sheet">
          <h1>{title}</h1>
          {lead && <p className="auth-lead">{lead}</p>}
          {children}
        </section>
      </div>
      <p className="auth-foot">Scrybe © {new Date().getFullYear()}</p>
    </main>
  );
}
