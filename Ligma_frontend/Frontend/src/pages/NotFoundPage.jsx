import { useEffect } from "react";
import { Link } from "react-router-dom";
import { BrandLockup } from "../components/ui/BrandMark";

export default function NotFoundPage() {
  useEffect(() => {
    document.title = "Page not found · Scrybe";
  }, []);

  return (
    <main className="flex min-h-screen flex-col items-center justify-center gap-4 bg-[color:var(--background)] px-6 text-center text-[color:var(--foreground)]">
      <BrandLockup size="lg" />
      <h1 className="mt-4 text-2xl font-bold">Page not found</h1>
      <p className="max-w-sm text-sm text-[color:var(--foreground-muted)]">
        This link does not lead anywhere. Check the address, or go back to the home page.
      </p>
      <Link
        to="/"
        className="rounded-lg bg-[color:var(--primary)] px-4 py-2 text-sm font-semibold text-[color:var(--primary-foreground)]"
      >
        Go to home page
      </Link>
    </main>
  );
}
