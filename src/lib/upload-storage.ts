import { GetObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { existsSync } from "fs";
import { mkdir, writeFile } from "fs/promises";
import path from "path";

/**
 * Uploaded PDFs live on local disk, which a free Render instance wipes on every restart.
 * When AWS_ENDPOINT_URL_S3 is set (Neon Object Storage), each upload is also stored in the
 * bucket, and a PDF missing from disk is downloaded back from it on first use.
 */
const BUCKET = process.env.UPLOADS_BUCKET || "uploads";
const UPLOADS_DIR = path.join(process.cwd(), "uploads");
// Credentials, endpoint and region come from the standard AWS_* env vars.
const s3 = process.env.AWS_ENDPOINT_URL_S3 ? new S3Client({ forcePathStyle: true }) : null;

/** "/uploads/2026/12/04/x.pdf" -> absolute path inside uploads/, or null if it points elsewhere. */
function resolveUploadPath(filePath: string): string | null {
  const absolute = path.resolve(process.cwd(), filePath.replace(/^[/\\]+/, ""));
  return absolute.startsWith(UPLOADS_DIR + path.sep) ? absolute : null;
}

function objectKey(absolute: string): string {
  return path.relative(process.cwd(), absolute).split(path.sep).join("/");
}

/** Copy a freshly saved upload to the bucket. */
export async function storeUpload(filePath: string, body: Buffer): Promise<void> {
  const absolute = resolveUploadPath(filePath);
  if (!s3 || !absolute) return;
  await s3.send(
    new PutObjectCommand({
      Bucket: BUCKET,
      Key: objectKey(absolute),
      Body: body,
      ContentType: "application/pdf",
    }),
  );
}

/**
 * Absolute local path of an uploaded file, downloading it from the bucket first when it is
 * missing on disk. Throws for paths outside uploads/.
 */
export async function ensureLocalUpload(filePath: string): Promise<string> {
  const absolute = resolveUploadPath(filePath);
  if (!absolute) throw new Error(`Not an upload path: ${filePath}`);
  if (existsSync(absolute) || !s3) return absolute;
  try {
    const res = await s3.send(new GetObjectCommand({ Bucket: BUCKET, Key: objectKey(absolute) }));
    const bytes = await res.Body!.transformToByteArray();
    await mkdir(path.dirname(absolute), { recursive: true });
    await writeFile(absolute, bytes);
  } catch (error) {
    // Not in the bucket either (e.g. uploaded before storage was enabled): caller sees a missing file.
    console.error(`Upload not found in bucket: ${objectKey(absolute)}`, error);
  }
  return absolute;
}
