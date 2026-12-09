import { z } from "zod";

export const productUpdatesSchema = z.object({
  updates: z.array(z.object({ id: z.string(), date: z.string(), title: z.string(), description: z.string() })),
});
export type ProductUpdateNotice = z.infer<typeof productUpdatesSchema>["updates"][number];
