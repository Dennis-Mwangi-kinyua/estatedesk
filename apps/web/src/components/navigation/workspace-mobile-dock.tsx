import { DeferredLink } from "@/components/navigation/app-links";
import { WorkspaceIcon } from "@/components/shared/workspace-icon";

export function WorkspaceMobileDock({
  className = "",
  label,
  menuLabel,
  links,
  activeHref,
  menuOpen,
  onMenuClick,
}: {
  className?: string;
  label: string;
  menuLabel: string;
  links: readonly { href: string; label: string }[];
  activeHref: string | null;
  menuOpen: boolean;
  onMenuClick: () => void;
}) {
  return (
    <nav aria-label={label} className={`tenant-mobile-dock fixed inset-x-0 bottom-0 z-[85] lg:hidden ${className}`}>
      {links.map(({ href, label }) => (
        <DeferredLink key={href} href={href} aria-current={href === activeHref ? "page" : undefined} className="tenant-mobile-dock__item">
          <span className="tenant-mobile-dock__icon" aria-hidden="true"><WorkspaceIcon label={href} className="h-6 w-6" /></span>
          <span>{label}</span>
        </DeferredLink>
      ))}
      <button type="button" onClick={onMenuClick} aria-label={menuLabel} aria-expanded={menuOpen} className="tenant-mobile-dock__item">
        <span className="tenant-mobile-dock__icon" aria-hidden="true"><WorkspaceIcon label="more" className="h-6 w-6" /></span>
        <span>More</span>
      </button>
    </nav>
  );
}
