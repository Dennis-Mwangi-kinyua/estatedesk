"use client";

import { publicPrimaryAction } from "@/components/marketing/public-action";
import Link from "@/components/navigation/workspace-link";
import { VisualSticker } from "@/components/shared/visual-sticker";
import { useNavigationDialog } from "@/components/navigation/use-navigation-dialog";
import { useCallback, useRef, useState } from "react";
import { ArrowRight, ChevronDown, Menu, X } from "lucide-react";
import { Building2, LogIn, UserRoundPlus as UserPlus } from "@/components/shared/colored-icons";
import { usePathname } from "next/navigation";
import { HeaderThemeToggle } from "@/components/theme/theme-toggle";

type PublicAccessHeaderProps = {
  active?: "home" | "vacancies" | "stays" | "services" | "providers" | "pricing" | "contact" | "faq" | "guides" | "careers" | "downloads";
  loginHref?: string;
  loginLabel?: string;
  showPricing?: boolean;
};

const publicLinks = [
  { href: "/careers", label: "Careers & jobs", key: "careers" },
  { href: "/service-providers", label: "Service providers", key: "providers" },
  { href: "/vacancies", label: "Long-term rentals", key: "vacancies" },
  { href: "/stays", label: "Short stays", key: "stays" },
  { href: "/register?intent=demo", label: "Book a free demo", key: "demo" },
  { href: "/services", label: "Product overview", key: "services" },
  { href: "/downloads", label: "Downloads", key: "downloads" },
  { href: "/pricing", label: "Pricing", key: "pricing" },
  { href: "/guides", label: "Guides", key: "guides" },
  { href: "/faq", label: "FAQ", key: "faq" },
  { href: "/contact", label: "Contact", key: "contact" },
] as const;

type PublicLinkKey = (typeof publicLinks)[number]["key"];

type PublicNavigationGroup = { label: string; keys: readonly PublicLinkKey[] };

const navigationGroups: readonly PublicNavigationGroup[] = [
  { label: "Product", keys: ["services", "demo", "pricing", "downloads"] },
  { label: "Find a property", keys: ["vacancies", "stays"] },
  { label: "Careers", keys: ["careers"] },
  { label: "Resources", keys: ["guides", "faq", "contact"] },
];

const mobileNavigationGroups: readonly PublicNavigationGroup[] = [...navigationGroups, { label: "Local services", keys: ["providers"] }];

export function PublicAccessHeader({
  active = "home",
  loginHref = "/login",
  loginLabel = "Sign in",
  showPricing = true,
}: PublicAccessHeaderProps) {
  const pathname = usePathname();
  const currentPage = publicLinks.find((item) => pathname === item.href || pathname.startsWith(`${item.href}/`))?.key ?? active;
  const [isMenuOpen, setIsMenuOpen] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);
  const menuRef = useRef<HTMLDetailsElement>(null);
  const closeMenu = useCallback(() => {
    if (menuRef.current) menuRef.current.open = false;
    setIsMenuOpen(false);
  }, []);
  useNavigationDialog(isMenuOpen, panelRef, closeMenu, 1280);
  const visibleLinks = showPricing
    ? publicLinks
    : publicLinks.filter((item) => item.key !== "pricing");
  const signInClassName =
    "items-center justify-center gap-1.5 rounded-lg border border-border bg-card px-3 font-semibold text-card-foreground shadow-sm transition hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring";

  return (
    <>
      <header className="modern-public-header fixed inset-x-0 top-0 z-[100] shrink-0 border-b border-border bg-card text-card-foreground shadow-sm">
        {/* Incident banner is rendered via IncidentBannerSlot from server parents when needed. */}
        <div className="mx-auto flex h-16 max-w-[1536px] items-center justify-between gap-3 px-3 sm:px-6 lg:px-8">
          <div className="flex w-full items-center justify-between gap-2 xl:contents">
            <Link
              href="/"
              aria-label="Go to EstateDesk home"
              className="inline-flex min-h-11 min-w-0 items-center gap-2.5 rounded-lg pr-2 text-sm font-bold uppercase tracking-[0.14em] text-foreground transition hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-border bg-accent shadow-sm">
                <Building2 className="h-5 w-5 text-accent-foreground" />
              </span>
              <span className="truncate">EstateDesk</span>
            </Link>

            <div className="relative flex items-center gap-2 xl:hidden">
              <HeaderThemeToggle className="h-11 w-11" />
              <details ref={menuRef} className="public-mobile-navigation group/mobile-menu" onToggle={(event) => setIsMenuOpen(event.currentTarget.open)}>
                <summary
                  role="button"
                  aria-controls="public-access-mobile-menu"
                  aria-label={isMenuOpen ? "Close menu" : "Open menu"}
                  className="inline-flex h-11 w-11 cursor-pointer list-none items-center justify-center rounded-lg border border-border bg-card text-card-foreground shadow-sm transition [&::-webkit-details-marker]:hidden hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                >
                  <Menu className="h-5 w-5 group-open/mobile-menu:hidden" />
                  <X className="hidden h-5 w-5 group-open/mobile-menu:block" />
                </summary>
                {isMenuOpen ? (
                  <button data-workspace-action="true" type="button" aria-label="Close menu overlay" onClick={closeMenu} className="fixed inset-x-0 bottom-0 top-16 z-[105] bg-white/68 backdrop-blur-2xl dark:bg-[#05080d]/82" />
                ) : null}
                <div
                  ref={panelRef}
                  role="dialog"
                  aria-modal={isMenuOpen ? true : undefined}
                  aria-label="Site navigation"
                  tabIndex={-1}
                  id="public-access-mobile-menu"
                  className="fixed right-3 top-20 max-h-[calc(100dvh-6rem)] overflow-y-auto z-[110] w-[min(21rem,calc(100vw-1.5rem))] rounded-xl border border-border bg-card p-3 text-card-foreground shadow-xl"
                >
                  <div className="flex items-center justify-between gap-3 rounded-lg border border-border bg-muted px-3 py-2">
                    <div className="min-w-0">
                      <p className="text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                        Menu
                      </p>
                      <p className="mt-0.5 truncate text-sm font-semibold text-foreground">
                        Explore EstateDesk
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      {isMenuOpen ? <button type="button" aria-label="Close navigation" onClick={closeMenu} className="inline-flex h-11 w-11 items-center justify-center rounded-lg border border-border hover:bg-muted"><X aria-hidden="true" className="h-5 w-5" /></button> : null}
                    </div>
                  </div>

                  <nav aria-label="Public navigation" className="mt-3 grid gap-1.5">
                    <p className="px-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                      Explore
                    </p>
                    {mobileNavigationGroups.map((group) => (
                      <div key={group.label} className="grid gap-1.5">
                        <p className="mt-2 px-1 text-xs font-semibold text-muted-foreground">{group.label}</p>
                        {visibleLinks.filter((item) => group.keys.includes(item.key)).map((item) => {
                          const isActive = currentPage === item.key;

                          return (
                            <Link
                              key={item.href}
                              href={item.href}
                              aria-current={isActive ? "page" : undefined}
                              onClick={closeMenu}
                              className={`inline-flex min-h-11 items-center justify-between gap-3 rounded-lg border px-3 text-sm font-semibold transition ${
                                isActive
                                  ? "border-primary bg-accent text-accent-foreground"
                                  : "border-border bg-card text-card-foreground hover:bg-muted"
                              }`}
                            >
                              <span className="inline-flex min-w-0 items-center gap-3">
                                <VisualSticker label={item.key} size="xs" />
                                <span className="truncate text-current">{item.label}</span>
                              </span>
                              <ArrowRight className="h-3.5 w-3.5 shrink-0 text-current opacity-60" />
                            </Link>
                          );
                        })}
                      </div>
                    ))}
                  </nav>

                  <div className="mt-3 grid gap-2 border-t border-border pt-3">
                    <p className="px-1 text-[10px] font-semibold uppercase tracking-[0.16em] text-muted-foreground">
                      Account
                    </p>
                    <Link
                      href={loginHref}
                      onClick={closeMenu}
                      className={`inline-flex min-h-11 text-sm ${signInClassName}`}
                    >
                      <LogIn className="h-4 w-4 shrink-0" />
                      <span className="truncate">{loginLabel}</span>
                    </Link>
                    <Link data-workspace-action="true"
                      href="/register"
                      onClick={closeMenu}
                      className={publicPrimaryAction}
                    >
                      <UserPlus className="h-4 w-4 shrink-0" />
                      <span className="truncate">Start free</span>
                    </Link>
                  </div>
                </div>
              </details>
            </div>
          </div>

          <nav aria-label="Public navigation" className="hidden xl:flex xl:w-auto xl:flex-1 xl:items-center xl:justify-end xl:gap-2">
            <div className="flex items-center gap-2">
              {navigationGroups.map((group) => (
                <details key={group.label} name="public-navigation" className="group relative"
                  onKeyDown={(event) => { if (event.key === "Escape") { event.currentTarget.removeAttribute("open"); event.currentTarget.querySelector("summary")?.focus(); } }}
                  onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget as Node | null)) event.currentTarget.removeAttribute("open"); }}>
                  <summary className="inline-flex min-h-11 cursor-pointer list-none items-center gap-1 rounded-lg px-3 text-sm font-semibold hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring [&::-webkit-details-marker]:hidden">
                    {group.label}<ChevronDown aria-hidden="true" className="h-4 w-4 transition group-open:rotate-180" />
                  </summary>
                  <div className="absolute left-0 top-full z-10 w-56 rounded-xl border border-border bg-background p-2 text-foreground shadow-xl">
                    {visibleLinks.filter((item) => group.keys.includes(item.key)).map((item) => (
                      <Link key={item.href} href={item.href} aria-current={currentPage === item.key ? "page" : undefined}
                        onClick={(event) => event.currentTarget.closest("details")?.removeAttribute("open")}
                        className="flex min-h-11 items-center rounded-lg px-3 text-sm font-medium hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring aria-[current=page]:bg-muted">
                        {item.label}
                      </Link>
                    ))}
                  </div>
                </details>
              ))}
              <Link href="/service-providers" aria-current={currentPage === "providers" ? "page" : undefined} className="inline-flex min-h-11 items-center rounded-lg px-3 text-sm font-semibold hover:bg-muted focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring">Service providers</Link>
            </div>

            <span className="mx-1 hidden h-6 w-px bg-border md:inline-block" />

            <div className="flex items-center gap-2">
              <HeaderThemeToggle />
              <Link
                href={loginHref}
                className={`inline-flex min-h-11 min-w-0 text-sm ${signInClassName}`}
              >
                <LogIn className="h-4 w-4 shrink-0" />
                <span className="truncate">{loginLabel}</span>
              </Link>
              <Link data-workspace-action="true"
                href="/register"
                className={publicPrimaryAction}
              >
                <UserPlus className="h-4 w-4 shrink-0" />
                <span className="truncate">Start free</span>
              </Link>
            </div>
          </nav>
        </div>
      </header>
      <div aria-hidden="true" className="h-16" />
    </>
  );
}
