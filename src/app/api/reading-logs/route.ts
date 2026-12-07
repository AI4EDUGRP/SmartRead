import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import prisma from "@/lib/prisma";
import type { Prisma } from "@prisma/client";
// GET: 获取用户的阅读日志
export async function GET(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json(
        {
          error: "Unauthorized",
        },
        {
          status: 401,
        },
      );
    }
    const { searchParams } = new URL(request.url);
    const paperId = searchParams.get("paperId");
    const limit = searchParams.get("limit") ? parseInt(searchParams.get("limit")!) : 10;
    // 查询条件
    const whereClause: Prisma.ReadingLogWhereInput = {
      userId: session.user.id,
    };
    // 如果指定了论文ID，则筛选特定论文的日志
    if (paperId) {
      whereClause.paperId = paperId;
    }
    const readingLogs = await prisma.readingLog.findMany({
      where: whereClause,
      orderBy: {
        sessionDate: "desc",
      },
      take: limit,
      include: {
        paper: {
          select: {
            title: true,
            totalPages: true,
          },
        },
      },
    });
    return NextResponse.json({
      readingLogs,
    });
  } catch (error) {
    console.error("Error fetching reading logs:", error);
    return NextResponse.json(
      {
        error: "Failed to fetch reading logs",
      },
      {
        status: 500,
      },
    );
  }
}
// POST: 创建新的阅读日志
export async function POST(request: NextRequest) {
  try {
    const session = await auth();
    if (!session?.user) {
      return NextResponse.json(
        {
          error: "Unauthorized",
        },
        {
          status: 401,
        },
      );
    }
    const { paperId, startPosition } = await request.json();
    console.log(
      `[API:Create] Create reading log request for paperId=${paperId}, startPosition=${startPosition}`,
    );
    if (!paperId) {
      return NextResponse.json(
        {
          error: "Missing required parameter: paperId",
        },
        {
          status: 400,
        },
      );
    }
    // 验证论文存在且属于当前用户
    const paper = await prisma.paper.findUnique({
      where: {
        id: paperId,
        userId: session.user.id,
      },
    });
    if (!paper) {
      console.warn(`[API:Create] Paper not found or not owned by user: ${paperId}`);
      return NextResponse.json(
        {
          error: "Paper not found or not owned by user",
        },
        {
          status: 404,
        },
      );
    }
    // 规范化开始位置
    let validStartPosition = startPosition;
    if (typeof startPosition !== "number" || isNaN(startPosition)) {
      // 如果没有提供有效的开始位置，使用论文的当前滚动位置
      validStartPosition = paper.scrollPosition || 0;
      console.log(`[API:Create] Using paper's saved scrollPosition: ${validStartPosition}`);
    }
    // 创建新的阅读日志记录
    const startTime = new Date();
    console.log(`[API:Create] Creating new reading log for paper: ${paperId}`);
    const readingLog = await prisma.readingLog.create({
      data: {
        startPosition: validStartPosition,
        endPosition: validStartPosition,
        sessionDate: startTime,
        duration: 0,
        paper: {
          connect: {
            id: paperId,
          },
        },
        user: {
          connect: {
            id: session.user.id,
          },
        },
      },
    });
    console.log(`[API:Create] Successfully created reading log: ${readingLog.id}`);
    // 更新论文的最后阅读时间
    await prisma.paper.update({
      where: {
        id: paperId,
      },
      data: {
        lastReadAt: startTime,
        // 只有当提供的开始位置有效并且不同于当前值时才更新
        ...(typeof validStartPosition === "number" && validStartPosition !== paper.scrollPosition
          ? {
              scrollPosition: validStartPosition,
            }
          : {}),
      },
    });
    return NextResponse.json({
      success: true,
      readingLog: readingLog,
    });
  } catch (error) {
    console.error("Error creating reading log:", error);
    return NextResponse.json(
      {
        error: "Failed to create reading log",
      },
      {
        status: 500,
      },
    );
  }
}
