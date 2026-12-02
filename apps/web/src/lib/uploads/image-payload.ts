import { uploadCloudflareImage } from "./cloudflare-images";
import { mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { AssetType, type Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { validateImageBytes } from "@/lib/uploads/secure-image";

export type ImageUploadPayload = {
  base64: string;
  fileName: string;
  mimeType: string;
  size: number;
};

function publicAssetUrl(key: string) {
  if (key.startsWith("/") || key.startsWith("http")) return key;
  return `/${key.replace(/^public\//, "")}`;
}

export async function saveImagePayloadAsset({
  payload,
  uploadDir,
  filePrefix,
  orgId,
  unitId,
  submittedByUserId,
  purpose,
  metadata = {},
  db = prisma,
}: {
  payload: ImageUploadPayload;
  uploadDir: string;
  filePrefix: string;
  orgId: string;
  unitId?: string;
  submittedByUserId: string;
  purpose: string;
  metadata?: Record<string, string | undefined>;
  db?: Pick<Prisma.TransactionClient, "asset">;
}) {
  if (purpose === "payment_proof") throw new Error("Payment evidence requires private storage.");
  const image = validateImageBytes(Buffer.from(payload.base64, "base64"), {
    maxBytes: 5 * 1024 * 1024,
  });
  const fileName = `${filePrefix}-${randomUUID()}${image.extension}`;
  const uploaded = await uploadCloudflareImage(image, fileName);
  const publicKey = uploaded?.key ?? `/uploads/${uploadDir}/${fileName}`;
  const absoluteDir = path.join(process.cwd(), "public", "uploads", uploadDir);

  if (!uploaded) {
    await mkdir(absoluteDir, { recursive: true });
    await writeFile(path.join(absoluteDir, fileName), image.buffer);
  }

  const asset = await db.asset.create({
    data: {
      orgId,
      unitId,
      fileName: payload.fileName,
      fileType: "image",
      mimeType: image.mimeType,
      key: publicKey,
      size: image.size,
      assetType: AssetType.PHOTO,
      uploadedByUserId: submittedByUserId,
      metadata: {
        publicUrl: publicAssetUrl(publicKey),
        purpose,
        ...metadata,
      },
    },
    select: {
      id: true,
    },
  });

  return asset.id;
}
