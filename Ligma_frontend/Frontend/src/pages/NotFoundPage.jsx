import { useEffect } from "react";
import { Link } from "react-router-dom";

import { AuthDesk } from "@/components/auth/AuthDesk";
import { CutOutPage } from "@/components/auth/CutOutPage";

export default function NotFoundPage() {
  useEffect(() => {
    document.title = "Page not found · Scrybe";
  }, []);

  return (
    <AuthDesk
      object={<CutOutPage />}
      title="Page not found"
      lead="This link does not lead anywhere. Check the address, or go back to the home page."
    >
      <div className="auth-actions"><Link to="/" className="ink-button auth-button">Go to home page</Link></div>
    </AuthDesk>
  );
}
