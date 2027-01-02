import { Link, NavLink } from "react-router-dom";

import { BrandLogo } from "@/components/ui/BrandLogo";

// Desktop workspace navigation: paper tabs hanging from the top edge.
// Phones and tablets use MobileBottomNav with the same links.
export default function WorkspaceTabs({ navigation }) {
  return (
    <nav aria-label="Workspace navigation" className="hidden self-start lg:flex items-start gap-1">
      <Link to="/dashboard" className="brand-link mr-3" title="Back to my workspaces" aria-label="Scrybe, back to my workspaces">
        <BrandLogo />
      </Link>
      {navigation.map(({ name, href }) => (
        <NavLink key={name} to={href} className="paper-tab">
          {name}
        </NavLink>
      ))}
    </nav>
  );
}
