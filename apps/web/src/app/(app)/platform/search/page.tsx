import { requirePlatformRole } from "@/lib/permissions/guards";
import { SearchWorkspace } from "./_components/search-workspace";
import { getGlobalSearchResults } from "./_lib/queries";

export const dynamic = "force-dynamic";

type SearchParams = Promise<{ q?: string }>;

export default async function GlobalSearchPage({
  searchParams,
}: {
  searchParams: SearchParams;
}) {
  const params = await searchParams;
  const q = typeof params.q === "string" ? params.q.trim().slice(0, 100) : "";
  const session = await requirePlatformRole(["SUPER_ADMIN", "PLATFORM_ADMIN"], { redirectTo: "/dashboard" });
  const data = await getGlobalSearchResults(session, q);

  return <SearchWorkspace q={q} data={data} />;
}
