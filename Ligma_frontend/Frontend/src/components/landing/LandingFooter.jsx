import { Link } from "react-router-dom";

export function LandingFooter() {
  return (
    <footer className="flex flex-wrap items-center justify-between gap-x-8 gap-y-2 px-5 py-6 text-[15px] text-[color:var(--foreground-secondary)] sm:px-8">
      <p>© {new Date().getFullYear()} Scrybe</p>
      <p className="flex gap-6">
        <Link to="/login" className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">Sign in</Link>
        <Link to="/register" className="inline-flex min-h-11 items-center underline-offset-4 hover:underline">Create an account</Link>
      </p>
    </footer>
  );
}
