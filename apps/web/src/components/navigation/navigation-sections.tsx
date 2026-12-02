"use client";

import { Fragment, useState, type ReactNode } from "react";
import { groupNavigation, type NavigationItem, type NavigationSection } from "@/lib/navigation/workspace-navigation";

type Props<T extends NavigationItem & { label: string }> = {
  items: readonly T[];
  sections: readonly NavigationSection[];
  filterable?: boolean;
  renderItem: (item: T) => ReactNode;
};

export function NavigationSections<T extends NavigationItem & { label: string }>({ items, sections, filterable = false, renderItem }: Props<T>) {
  const [query, setQuery] = useState("");
  const normalized = query.trim().toLowerCase();
  const groups = groupNavigation(items, sections)
    .map(group => ({
      ...group,
      items: normalized && !group.label.toLowerCase().includes(normalized)
        ? group.items.filter(item => item.label.toLowerCase().includes(normalized))
        : group.items,
    }))
    .filter(group => group.items.length > 0);

  return <>
    {filterable && <label className="block space-y-1 px-1 pb-2 text-sm font-medium">
      Find a page
      <input
        type="search"
        value={query}
        onChange={event => setQuery(event.target.value)}
        placeholder="Search navigation"
        className="min-h-11 w-full min-w-0 rounded-xl border bg-background px-3 text-base"
      />
    </label>}
    {filterable && normalized && !groups.length && <p role="status" className="px-2 py-3 text-sm text-muted-foreground">No pages match this search.</p>}
    {groups.map(group => (
      <section key={group.label} aria-label={group.label} className="space-y-1 pb-2">
        <p className="px-3 pb-1 pt-4 text-[11px] font-semibold uppercase tracking-[0.12em] text-muted-foreground">{group.label}</p>
        {group.items.map(item => <Fragment key={item.href}>{renderItem(item)}</Fragment>)}
      </section>
    ))}
  </>;
}
