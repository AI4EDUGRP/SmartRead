import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { existsSync } from "fs";
import { mkdir, writeFile } from "fs/promises";
import path from "path";

/**
 * The app keeps uploaded PDFs (uploads/) and chat sessions / reading logs (storage/) on local
 * disk, which a free Render instance wipes on every restart. When S3-compatible storage is
 * configured (Neon Object Storage), every write is also copied to the bucket under the same
 * relative key, and a file missing from disk is downloaded back before it is read.
 */
const BUCKET = process.env.UPLOADS_BUCKET || "uploads";
const PERSISTED_DIRS = ["uploads", "storage"].map((dir) => path.join(process.cwd(), dir));
// Credentials, endpoint and region come from the standard AWS_* env vars; all must be set.
const s3 =
  process.env.AWS_ENDPOINT_URL_S3 &&
  process.env.AWS_ACCESS_KEY_ID &&
  process.env.AWS_SECRET_ACCESS_KEY
    ? new S3Client({ forcePathStyle: true })
    : null;

/** Absolute path inside uploads/ or storage/, or null if the path points anywhere else. */
function resolvePersisted(filePath: string): string | null {
  // Paths are either built from process.cwd() or stored app-relative like "/uploads/x.pdf"
  // (which path.isAbsolute would treat as drive-absolute on Windows).
  const absolute = filePath.startsWith(process.cwd())
    ? path.resolve(filePath)
    : path.resolve(process.cwd(), filePath.replace(/^[/\\]+/, ""));
  return PERSISTED_DIRS.some((dir) => absolute.startsWith(dir + path.sep)) ? absolute : null;
}

function objectKey(absolute: string): string {
  return path.relative(process.cwd(), absolute).split(path.sep).join("/");
}

/** Copy a file just written to disk to the bucket. */
export async function persistFile(
  filePath: string,
  body: Buffer | string,
  contentType = "application/json",
): Promise<void> {
  const absolute = resolvePersisted(filePath);
  if (!s3 || !absolute) return;
  await s3.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: objectKey(absolute),
      Body: body,
      ContentType: contentType,
    }),
  );
}

/** If the file is missing on disk, download it from the bucket. Returns its absolute path. */
export async function restoreFile(filePath: string): Promise<string> {
  const absolute = resolvePersisted(filePath);
  if (!absolute) throw new Error(`Not a persisted path: ${filePath}`);
  if (existsSync(absolute) || !s3) return absolute;
  try {
    const res = await s3.send(new GetObjectCommand({ Bucket: BUCKET, Key: objectKey(absolute) }));
    const bytes = await res.Body!.transformToByteArray();
    await mkdir(path.dirname(absolute), { recursive: true });
    await writeFile(absolute, bytes);
  } catch (error) {
    // A file that was never written (e.g. a first chat) is simply absent; log anything else.
    if ((error as { name?: string }).name !== "NoSuchKey") {
      console.error(`Could not restore ${objectKey(absolute)} from storage:`, error);
    }
  }
  return absolute;
}

/** Uploaded PDFs: same as above, limited to uploads/ (used by the public file route). */
export async function ensureLocalUpload(filePath: string): Promise<string> {
  const absolute = await restoreFile(filePath);
  if (!absolute.startsWith(PERSISTED_DIRS[0] + path.sep)) {
    throw new Error(`Not an upload path: ${filePath}`);
  }
  return absolute;
}

export const storeUpload = (filePath: string, body: Buffer) =>
  persistFile(filePath, body, "application/pdf");
