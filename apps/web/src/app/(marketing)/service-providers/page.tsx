import type { Metadata } from "next";
import Link from "next/link";
import { PublicAccessHeader } from "@/components/marketing/public-access-header";
import { PublicAccessFooter } from "@/components/marketing/public-access-footer";
import { noIndexPageMetadata, publicPageMetadata } from "@/lib/seo";
import { loadProviderDirectoryPage, ProviderDirectory, type DirectoryParams } from "@/features/providers/directory";
export const dynamic = "force-dynamic";
export async function generateMetadata({ searchParams }: { searchParams: Promise<DirectoryParams> }): Promise<Metadata> {
  const { filtered, currentPage, page } = await loadProviderDirectoryPage(await searchParams);
  const paginated = currentPage > 1 && !filtered;
  const metadata = filtered || currentPage !== page ? noIndexPageMetadata : publicPageMetadata;
  return metadata({
    title: `Find & Hire Property Service Providers${paginated ? ` – Page ${currentPage}` : ""}`,
    description: "Find plumbers, electricians, cleaners and maintenance professionals by location. Review portfolios, hire through your organisation and rate completed work on EstateDesk.",
    path: paginated ? `/service-providers?page=${currentPage}` : "/service-providers",
  });
}
export default async function Page({ searchParams }: { searchParams: Promise<DirectoryParams> }) { return <><PublicAccessHeader /><main className="mx-auto max-w-7xl space-y-8 px-4 py-10 sm:px-6"><section className="rounded-3xl border border-border bg-card p-6 sm:p-10"><p className="font-semibold text-primary">EstateDesk service providers</p><h1 className="mt-3 text-3xl font-bold sm:text-5xl">Skilled people for your property.</h1><p className="mt-4 max-w-3xl text-lg text-muted-foreground">Explore local providers, compare their past projects and see reviews from completed jobs. Organisations can request property services and engage a provider. Providers can build a portfolio and work with multiple organisations.</p><div className="mt-6 flex flex-wrap gap-3"><Link href="/service-providers/register" className="rounded-xl bg-primary px-5 py-3 font-semibold text-primary-foreground">Create a provider account</Link><Link href="/provider" className="rounded-xl border border-border px-5 py-3 font-semibold">Provider sign in</Link><Link href="/dashboard/org/service-providers" className="rounded-xl border border-border px-5 py-3 font-semibold">Request a service</Link></div></section><ProviderDirectory filters={await searchParams} /></main><PublicAccessFooter /></>; }
