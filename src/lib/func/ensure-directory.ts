import { mkdir } from "fs/promises";
async function ensureDirectory(dir: string) {
  try {
    await mkdir(dir, {
      recursive: true,
    });
  } catch (error) {
    console.error(`Error creating directory ${dir}:`, error);
    throw error;
  }
}
export default ensureDirectory;
