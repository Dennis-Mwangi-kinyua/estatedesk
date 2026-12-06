import { cache } from "react";
import { DirectoryStructuredData } from "@/components/marketing/directory-structured-data";
import { stayAvailability } from "@/features/bnb/availability";
import type { Metadata } from "next";
import { publicPageMetadata, noIndexPageMetadata } from "@/lib/seo";
import Link from "next/link";
import { Search, SlidersHorizontal } from "lucide-react";
import { PropertyBrowseHeading } from "@/components/marketing/property-browse-heading";
import { StayListingCard } from "@/components/marketing/stay-listing-card";
import { getPublicStayPage } from "@/features/bnb/public-listings";
import { publicBnbWhere } from "@/features/bnb/queries";
import { bnbPhotoUrl, bnbMoney } from "@/features/bnb/validation";
import { PublicAccessHeader } from "@/components/marketing/public-access-header";
import { PublicAccessFooter } from "@/components/marketing/public-access-footer";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
export const dynamic = "force-dynamic";
type StaySearchParams = { q?: string; guests?: string; maxPrice?: string; page?: string };
function parseStaySearch(params: StaySearchParams) {
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 160) : "";
  const guestsValue = Number(params.guests);
  const guests = Number.isInteger(guestsValue) && guestsValue >= 1 && guestsValue <= 100 ? guestsValue : undefined;
  const priceValue = Number(params.maxPrice);
  const maxPrice = Number.isFinite(priceValue) && priceValue > 0 && priceValue <= 9999999999.99 ? priceValue : undefined;
  const requestedPage = Number(params.page);
  const page = Number.isSafeInteger(requestedPage) && requestedPage > 1 ? requestedPage : 1;
  return { q, guests, maxPrice, page, filtered: Boolean(q || guests || maxPrice) };
}

const loadStayPage = cache((q: string, guests: number | undefined, maxPrice: number | undefined, page: number) => {
  const where = {
    ...publicBnbWhere,
    ...(q ? { OR: [{ title: { contains: q, mode: "insensitive" as const } }, { location: { contains: q, mode: "insensitive" as const } }] } : {}),
    ...(guests ? { maxGuests: { gte: guests } } : {}),
    ...(maxPrice ? { nightlyRate: { lte: maxPrice }, org: { status: "ACTIVE" as const, deletedAt: null, currencyCode: "KES" } } : {}),
  };
  return getPublicStayPage(where, page);
});

export async function generateMetadata({ searchParams }: { searchParams: Promise<StaySearchParams> }): Promise<Metadata> {
  const filters = parseStaySearch(await searchParams);
  const { available, page } = await loadStayPage(filters.q, filters.guests, filters.maxPrice, filters.page);
  const canonicalPage = available ? page : filters.page;
  const metadata = filters.filtered || (available && page !== filters.page) ? noIndexPageMetadata : publicPageMetadata;
  return metadata({
    title: `BnB & Short Stays in Kenya${canonicalPage > 1 ? ` – Page ${canonicalPage}` : ""}`,
    description: "Discover furnished BnBs and short stays. Browse photos, compare nightly rates, and contact hosts directly on EstateDesk.",
    path: canonicalPage > 1 && !filters.filtered ? `/stays?page=${canonicalPage}` : "/stays",
  });
}

export default async function StaysPage({ searchParams }: { searchParams: Promise<StaySearchParams> }) {
  const { q, guests, maxPrice, filtered, page: requestedPage } = parseStaySearch(await searchParams);
  const { available, total, page, listings } = await loadStayPage(q, guests, maxPrice, requestedPage);
  const pageUrl = (next: number) => {
    const query = new URLSearchParams({ ...(q ? { q } : {}), ...(guests ? { guests: String(guests) } : {}), ...(maxPrice ? { maxPrice: String(maxPrice) } : {}), ...(next > 1 ? { page: String(next) } : {}) });
    return query.size ? `/stays?${query}` : "/stays";
  };
  return <div className="min-h-dvh bg-background text-foreground"><PublicAccessHeader active="stays" /><main id="main-content" className="mx-auto max-w-7xl space-y-7 px-4 py-7 sm:px-6 sm:py-10 lg:px-8">
    {available && !filtered && page === requestedPage && <DirectoryStructuredData
      path={page > 1 ? pageUrl(page) : "/stays"}
      name="BnB & Short Stays in Kenya"
      items={listings.map(listing => ({ path: `/stays/${listing.slug}`, name: listing.title }))}
    />}
    <PropertyBrowseHeading kind="stays" />
    <form action="/stays" method="get" aria-label="Search short stays" className="space-y-4 rounded-2xl border border-border bg-card p-4 shadow-sm sm:p-5">
      <div className="grid gap-3 sm:grid-cols-[1fr_auto]"><label className="space-y-2 text-sm font-medium" htmlFor="stay-q"><span>Where would you like to stay?</span><Input id="stay-q" name="q" defaultValue={q} placeholder="Town, neighbourhood or stay name" className="min-h-12 text-base" /></label><Button type="submit" className="min-h-12 self-end rounded-xl px-6"><Search aria-hidden="true" className="h-4 w-4" />Find a stay</Button></div>
      <details open={Boolean(guests || maxPrice)} className="rounded-xl border border-border px-3"><summary className="flex min-h-11 cursor-pointer items-center gap-2 text-sm font-medium"><SlidersHorizontal aria-hidden="true" className="h-4 w-4" />Guests & budget</summary><div className="grid gap-4 pb-4 sm:grid-cols-2"><label className="space-y-2 text-sm font-medium" htmlFor="stay-guests"><span>Number of guests</span><Input id="stay-guests" name="guests" type="number" min={1} max={100} defaultValue={guests} placeholder="Any group size" className="min-h-12 text-base" /></label><label className="space-y-2 text-sm font-medium" htmlFor="stay-price"><span>Max nightly rate (KES)</span><Input id="stay-price" name="maxPrice" type="number" min={1} max={9999999999.99} step="0.01" defaultValue={maxPrice} placeholder="Any budget" className="min-h-12 text-base" /></label></div></details>
    </form>
    <div className="flex flex-wrap items-center justify-between gap-3">
      <div>
        <h2 className="text-lg font-semibold">{filtered ? "Your search results" : "Places to make yourself at home"}</h2>
        <p className="mt-1 text-sm text-muted-foreground">
          {available ? <>{total} {total === 1 ? "stay" : "stays"}{q ? ` matching “${q}”` : " to explore"}{total > 0 && " · Contact hosts directly"}</> : "Please try again in a moment."}
        </p>
      </div>
      {filtered && <Link href="/stays" className="inline-flex min-h-11 items-center text-sm font-medium underline">Clear filters</Link>}
    </div>
    {!available ? (
      <section role="status" className="space-y-3 rounded-2xl border border-border bg-card px-5 py-14 text-center">
        <h2 className="text-xl font-semibold">Stays are temporarily unavailable</h2>
        <p className="text-sm text-muted-foreground">Please refresh in a moment to browse short stays.</p>
      </section>
    ) : listings.length === 0 ? (
      <section className="space-y-3 rounded-2xl border border-dashed bg-muted/30 px-5 py-14 text-center">
        <h2 className="text-xl font-semibold">{filtered ? "No stays match your search" : "No short stays are listed yet"}</h2>
        <p className="mx-auto max-w-md text-sm leading-6 text-muted-foreground">
          {filtered ? "Try a nearby location, a different budget or fewer guests." : "Tell us what you’re looking for, or list a property you host."}
        </p>
        <div className="flex flex-wrap justify-center gap-3">
          <Button asChild className="min-h-12"><Link href="/contact?topic=short-stay#contact-sales">Ask about a short stay</Link></Button>
          {!filtered && <Button asChild variant="outline" className="min-h-12"><Link href="/register">List your property</Link></Button>}
        </div>
      </section>
    ) : (
      <div className="grid grid-cols-1 items-stretch gap-5 sm:grid-cols-2 lg:grid-cols-3">
        {listings.map(listing => (
          <StayListingCard key={listing.id} stay={{
            href: `/stays/${listing.slug}`,
            title: listing.title,
            location: listing.location,
            photo: bnbPhotoUrl(listing.images[0]),
            type: listing.propertyType.toLowerCase().replaceAll("_", " "),
            guests: listing.maxGuests,
            bedrooms: listing.bedrooms,
            beds: listing.beds,
            price: bnbMoney(Number(listing.nightlyRate), listing.org.currencyCode),
            cleaningFee: bnbMoney(Number(listing.cleaningFee), listing.org.currencyCode),
            minimumNights: listing.minimumNights,
            availability: stayAvailability(listing.availableFrom, listing.reservations).label,
          }} />
        ))}
      </div>
    )}
    {total > 12 && <nav aria-label="Stay pages" className="flex items-center justify-between gap-3 border-t border-border pt-6">{page > 1 ? <Button asChild variant="outline" className="min-h-12"><Link href={pageUrl(page - 1)}>Previous</Link></Button> : <span />}<span className="text-sm text-muted-foreground">Page {page} of {Math.ceil(total / 12)}</span>{page * 12 < total ? <Button asChild variant="outline" className="min-h-12"><Link href={pageUrl(page + 1)}>Next</Link></Button> : <span />}</nav>}
  </main><PublicAccessFooter /></div>;
}
