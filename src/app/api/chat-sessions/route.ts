import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import prisma from "@/lib/prisma";
import { ensureDir, writeFile, readFile, pathExists } from "fs-extra";
import { persistFile, restoreFile } from "@/lib/persistent-files";
import path from "path";
import fs from "fs";
import type { ChatMessage } from "@/types/chat";
// 基础存储路径
const BASE_STORAGE_PATH = path.join(process.cwd(), "storage", "chat-sessions");
// 构建用户论文目录路径
function buildUserPaperDirPath(userId: string, paperId: string) {
  return path.join(BASE_STORAGE_PATH, userId, paperId);
}
// 构建聊天文件路径
function buildChatFilePath(userId: string, paperId: string) {
  return path.join(buildUserPaperDirPath(userId, paperId), "chat.json");
}
// 确保用户论文目录存在
async function ensureUserPaperDir(userId: string, paperId: string) {
  const dirPath = buildUserPaperDirPath(userId, paperId);
  await ensureDir(dirPath);
  return dirPath;
}
// GET - 获取聊天记录
export async function GET(request: NextRequest) {
  const session = await auth();
  if (!session?.user?.id) {
    return NextResponse.json(
      {
        error: "Unauthorized",
      },
      {
        status: 401,
      },
    );
  }
  const userId = session.user.id;
  const { searchParams } = new URL(request.url);
  const paperId = searchParams.get("paperId");
  if (!paperId) {
    return NextResponse.json(
      {
        error: "Paper ID is required",
      },
      {
        status: 400,
      },
    );
  }
  try {
    // 先查询数据库中是否有记录
    let chatSession = await prisma.chatSession.findFirst({
      where: {
        userId,
        paperId,
      },
    });
    let messages = [];
    let exists = false;
    let userPreferences = {};
    let recommendedQuestions = [];
    // 如果数据库有记录，则使用记录中的文件路径读取文件
    if (chatSession) {
      const filePath = await restoreFile(
        path.join(process.cwd(), "storage", "chat-sessions", chatSession.filePath),
      );
      if (await pathExists(filePath)) {
        const fileContent = await readFile(filePath, "utf8");
        const data = JSON.parse(fileContent);
        messages = data.messages || [];
        userPreferences = data.userPreferences || {};
        recommendedQuestions = data.recommendedQuestions || [];
        exists = true;
      }
    } else {
      // 如果数据库没有记录，则尝试通过构建路径直接查找文件
      const filePath = await restoreFile(buildChatFilePath(userId, paperId));
      const relativeFilePath = `${userId}/${paperId}/chat.json`;
      if (await pathExists(filePath)) {
        const fileContent = await readFile(filePath, "utf8");
        const data = JSON.parse(fileContent);
        // 如果文件存在但没有数据库记录，创建一个新记录
        chatSession = await prisma.chatSession.create({
          data: {
            userId,
            paperId,
            filePath: relativeFilePath,
            updatedAt: new Date(),
            createdAt: new Date(),
            lastMessage: new Date(),
          },
        });
        messages = data.messages || [];
        userPreferences = data.userPreferences || {};
        recommendedQuestions = data.recommendedQuestions || [];
        exists = true;
      }
    }
    return NextResponse.json({
      exists,
      chatSessionId: chatSession?.id || null,
      messages,
      userPreferences,
      recommendedQuestions,
    });
  } catch (error) {
    console.error("Error retrieving chat session:", error);
    return NextResponse.json(
      {
        error: "Error retrieving chat session",
      },
      {
        status: 500,
      },
    );
  }
}
// POST - 保存聊天记录
export async function POST(req: NextRequest) {
  try {
    const { paperId, messages, createNew, userPreferences, recommendedQuestions, readingLogId } =
      await req.json();
    const session = await auth();
    if (!session?.user?.id) {
      return NextResponse.json(
        {
          error: "Unauthorized",
        },
        {
          status: 401,
        },
      );
    }
    const userId = session.user.id;
    // 构建文件路径
    const filePath = buildChatFilePath(userId, paperId);
    const relativeFilePath = `${userId}/${paperId}/chat.json`;
    // 构建目录
    await ensureUserPaperDir(userId, paperId);
    await restoreFile(filePath);
    // 如果是新建会话请求，但已有旧文件，则备份旧文件
    if (createNew && (await pathExists(filePath))) {
      const timestamp = new Date().getTime();
      const backupPath = `${filePath}.${timestamp}.bak`;
      await fs.promises.copyFile(filePath, backupPath);
    }
    const processedMessages = messages.map((msg: ChatMessage) => {
      if (msg.status === "remote" && msg.recommendedQuestions) {
        return {
          ...msg,
          recommendedQuestions: msg.recommendedQuestions,
        };
      }
      if (msg.status === "local") {
        return {
          ...msg,
          selectedText: msg.selectedText || undefined,
          understandingLevel: msg.understandingLevel || undefined,
        };
      }
      return msg;
    });
    // 准备聊天数据
    const chatData = {
      messages: processedMessages,
      updatedAt: new Date().toISOString(),
      userPreferences: userPreferences || {},
      recommendedQuestions: recommendedQuestions || [],
    };
    // 写入文件
    const chatJson = JSON.stringify(chatData, null, 2);
    await writeFile(filePath, chatJson);
    await persistFile(filePath, chatJson);
    // 获取当前时间
    const now = new Date();
    // 检查数据库中是否存在聊天会话记录
    let chatSession;
    if (createNew) {
      // 如果请求指定创建新会话，则不查询现有记录，直接创建新记录
      chatSession = await prisma.chatSession.create({
        data: {
          userId,
          paperId,
          filePath: relativeFilePath,
          createdAt: now,
          updatedAt: now,
          lastMessage: now,
          name: `Chat ${now.toISOString().split("T")[0]}`,
        },
      });
    } else {
      // 如果不是创建新会话请求，则查询现有记录
      chatSession = await prisma.chatSession.findFirst({
        where: {
          userId,
          paperId,
        },
      });
      if (chatSession) {
        // 更新现有记录
        const updateData = {
          updatedAt: now,
          lastMessage: now,
        };
        // 只有传入了readingLogId且现有记录中没有readingLogId时才更新
        chatSession = await prisma.chatSession.update({
          where: {
            id: chatSession.id,
          },
          data: updateData,
        });
      } else {
        // 创建新记录
        chatSession = await prisma.chatSession.create({
          data: {
            userId,
            paperId,
            filePath: relativeFilePath,
            createdAt: now,
            updatedAt: now,
            lastMessage: now,
            name: `Chat ${now.toISOString().split("T")[0]}`,
          },
        });
      }
    }
    // 如果提供了readingLogId，同时更新聊天日志，添加相同的推荐问题
    if (readingLogId && recommendedQuestions && recommendedQuestions.length > 0) {
      try {
        // 构建阅读日志路径
        const readingLogDir = path.join(process.cwd(), "storage", "logs", userId, paperId);
        const readingLogPath = path.join(readingLogDir, `${readingLogId}.json`);
        await restoreFile(readingLogPath);
        if (await pathExists(readingLogPath)) {
          const logContent = await readFile(readingLogPath, "utf8");
          const logData = JSON.parse(logContent);
          // 更新日志数据以包含推荐问题
          logData.recommendedQuestions = recommendedQuestions;
          // 写回日志文件
          const logJson = JSON.stringify(logData, null, 2);
          await writeFile(readingLogPath, logJson);
          await persistFile(readingLogPath, logJson);
          console.log(`Updated reading log ${readingLogId} with recommended questions`);
        }
      } catch (logError) {
        console.error("Error updating reading log with recommended questions:", logError);
      }
    }
    return NextResponse.json({
      success: true,
      chatSessionId: chatSession.id,
    });
  } catch (error) {
    console.error("Error saving chat session:", error);
    return NextResponse.json(
      {
        error: "Failed to save chat session",
      },
      {
        status: 500,
      },
    );
  }
}
