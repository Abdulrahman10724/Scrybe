import AccountMenu from "@/components/layout/AccountMenu";
import InvitationInboxMenu from "@/components/layout/InvitationInboxMenu";
import { BrandLogo } from "@/components/ui/BrandLogo";
import ThemeToggle from "@/components/ui/ThemeToggle";

export function DashboardHeader() {
  return (
    <header className="mat-strip sticky top-0 z-20 flex h-14 items-center justify-between px-3 sm:px-6">
      <span className="brand-link" role="img" aria-label="Scrybe"><BrandLogo /></span>
      <div className="flex items-center gap-2">
        <ThemeToggle variant="icon" />
        <InvitationInboxMenu />
        <AccountMenu />
      </div>
    </header>
  );
}
