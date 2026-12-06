import { serializeJsonForHtml } from "@/lib/security/safe-json";
import { absoluteUrl } from "@/lib/seo";

export function DirectoryStructuredData({
  path,
  name,
  items,
}: {
  path: string;
  name: string;
  items: readonly { path: string; name: string }[];
}) {
  const data = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    url: absoluteUrl(path),
    name,
    ...(items.length ? {
      mainEntity: {
        "@type": "ItemList",
        itemListElement: items.map((item, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: item.name,
          url: absoluteUrl(item.path),
        })),
      },
    } : {}),
  };
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: serializeJsonForHtml(data) }} />;
}
