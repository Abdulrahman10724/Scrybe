import { NavLink } from "react-router-dom";
import { cn } from "@/lib/utils";

export default function MobileBottomNav({ navigation }) {
  return (
    <nav
      aria-label="Workspace navigation"
      className="lg:hidden shrink-0 flex items-stretch bg-[color:var(--tray)] text-[color:var(--tray-ink)] pb-[env(safe-area-inset-bottom)]"
    >
      {navigation.map(({ name, href, icon: Icon }) => (
        <NavLink
          key={name}
          to={href}
          className={({ isActive }) =>
            cn(
              "flex min-w-0 flex-1 flex-col items-center justify-center gap-0.5 border-t-[3px] py-1.5 text-xs transition-colors",
              isActive ? "border-[color:var(--note)] font-semibold" : "border-transparent opacity-80"
            )
          }
        >
          <Icon className="h-5 w-5" />
          {name}
        </NavLink>
      ))}
    </nav>
  );
}