import type { NextRequest } from "next/server";
import { readFile } from "fs/promises";
import path from "path";
import { stat } from "fs/promises";
import { ensureLocalUpload } from "@/lib/persistent-files";
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ path: string[] }> },
) {
  try {
    // 从URL参数构建文件路径
    // Only uploaded papers are served; restores them from object storage if the disk lost them.
    let filePath: string;
    try {
      filePath = await ensureLocalUpload(path.join(...(await params).path));
    } catch {
      return new Response("找不到文件", {
        status: 404,
      });
    }
    // 验证文件是否存在
    try {
      const stats = await stat(filePath);
      if (!stats.isFile()) {
        return new Response("找不到文件", {
          status: 404,
        });
      }
    } catch (error) {
      console.error("文件不存在:", filePath);
      return new Response("找不到文件", {
        status: 404,
      });
    }
    // 读取文件
    const fileBuffer = await readFile(filePath);
    // 根据文件扩展名确定MIME类型
    const ext = path.extname(filePath).toLowerCase();
    let contentType = "application/octet-stream";
    if (ext === ".png") contentType = "image/png";
    else if (ext === ".jpg" || ext === ".jpeg") contentType = "image/jpeg";
    else if (ext === ".gif") contentType = "image/gif";
    else if (ext === ".svg") contentType = "image/svg+xml";
    else if (ext === ".pdf") contentType = "application/pdf";
    else if (ext === ".json") contentType = "application/json";
    // 返回文件内容
    return new Response(fileBuffer, {
      headers: {
        "Content-Type": contentType,
        "Cache-Control": "public, max-age=86400",
        "Content-Length": fileBuffer.length.toString(),
      },
    });
  } catch (error) {
    console.error("文件服务错误:", error);
    return new Response("服务器错误", {
      status: 500,
    });
  }
}
