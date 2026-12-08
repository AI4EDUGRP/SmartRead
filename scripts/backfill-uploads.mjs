// Copy every file under an uploads/ or storage/ folder into the object storage bucket, skipping ones
// already there. Keys are "<folder name>/<relative path>", as in src/lib/persistent-files.ts.
// Usage: node --env-file=.env scripts/backfill-uploads.mjs [dir]   (default: uploads)
import { HeadObjectCommand, PutObjectCommand, S3Client } from "@aws-sdk/client-s3";
import { readdir, readFile } from "fs/promises";
import path from "path";

const dir = path.resolve(process.argv[2] || "uploads");
const bucket = process.env.UPLOADS_BUCKET || "uploads";
if (!process.env.AWS_ENDPOINT_URL_S3) throw new Error("AWS_ENDPOINT_URL_S3 is not set");
const s3 = new S3Client({ forcePathStyle: true });

let copied = 0;
let skipped = 0;
for (const entry of await readdir(dir, { recursive: true, withFileTypes: true })) {
  if (!entry.isFile()) continue;
  const file = path.join(entry.parentPath, entry.name);
  const key = [path.basename(dir), ...path.relative(dir, file).split(path.sep)].join("/");
  try {
    await s3.send(new HeadObjectCommand({ Bucket: bucket, Key: key }));
    skipped++;
    continue;
  } catch {
    // not in the bucket yet
  }
  await s3.send(
    new PutObjectCommand({
      Bucket: bucket,
      Key: key,
      Body: await readFile(file),
      ContentType: file.endsWith(".pdf") ? "application/pdf" : "application/json",
    }),
  );
  copied++;
  console.log("copied", key);
}
console.log(`done: ${copied} copied, ${skipped} already present`);
