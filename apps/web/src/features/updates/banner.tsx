import { unreadProductUpdates } from "./service";
import { ProductUpdatesFeed } from "./feed";

export async function ProductUpdatesBanner({ userId }: { userId: string }) {
  try {
    const updates = await unreadProductUpdates(userId);
    return <ProductUpdatesFeed key={userId} initialUpdates={updates} />;
  } catch (error) {
    console.error("[ProductUpdatesBanner] updates unavailable", error);
    return <ProductUpdatesFeed key={userId} initialUpdates={[]} />;
  }
}
