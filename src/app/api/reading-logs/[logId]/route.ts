import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import prisma from "@/lib/prisma";
// GET: 获取特定的阅读日志
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ logId: string }> },
) {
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
    const { logId } = await params;
    // 查询特定的阅读日志
    const readingLog = await prisma.readingLog.findUnique({
      where: {
        id: logId,
        userId: session.user.id, // 确保只能查看自己的记录
      },
      include: {
        paper: {
          select: {
            title: true,
            totalPages: true,
            scrollPosition: true,
          },
        },
      },
    });
    if (!readingLog) {
      return NextResponse.json(
        {
          error: "Reading log not found",
        },
        {
          status: 404,
        },
      );
    }
    return NextResponse.json({
      readingLog,
    });
  } catch (error) {
    console.error("Error fetching reading log:", error);
    return NextResponse.json(
      {
        error: "Failed to fetch reading log",
      },
      {
        status: 500,
      },
    );
  }
}
// PATCH: 更新阅读日志（进度更新）
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ logId: string }> },
) {
  try {
    // 获取请求原始内容并解析
    const startTime = Date.now();
    const requestText = await request.text();
    // 手动解析JSON
    let requestData;
    try {
      requestData = JSON.parse(requestText);
    } catch (e) {
      console.error(`[API-PATCH:CRITICAL] 解析JSON失败: ${e}`);
      return NextResponse.json(
        {
          error: "Invalid JSON",
        },
        {
          status: 400,
        },
      );
    }
    const session = await auth();
    if (!session?.user?.id) {
      console.error(`[API-PATCH:CRITICAL] 未授权请求: 无用户会话`);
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
    const { logId } = await params;
    // 提取和验证请求数据
    const endPosition = requestData.endPosition;
    const updatePaper = requestData.updatePaper !== false; // 默认为true
    // 严格验证endPosition值
    if (
      typeof endPosition !== "number" ||
      isNaN(endPosition) ||
      endPosition < 0 ||
      endPosition > 100
    ) {
      console.error(
        `[API-PATCH:CRITICAL] 无效的endPosition值: ${endPosition}, 类型: ${typeof endPosition}`,
      );
      return NextResponse.json(
        {
          error: "Invalid endPosition value",
        },
        {
          status: 400,
        },
      );
    }
    // 查找阅读日志
    try {
      const readingLog = await prisma.readingLog.findUnique({
        where: {
          id: logId,
          userId: userId,
        },
        include: {
          paper: true,
        },
      });
      if (!readingLog) {
        console.warn(`[API-PATCH:CRITICAL] 未找到阅读日志: ${logId}`);
        return NextResponse.json(
          {
            error: "Reading log not found",
          },
          {
            status: 404,
          },
        );
      }
      // 使用事务确保数据一致性
      const result = await prisma.$transaction(async (tx) => {
        // 1. 更新阅读日志
        const updatedLog = await tx.readingLog.updateMany({
          where: {
            id: logId,
            userId: userId,
          },
          data: {
            endPosition: endPosition,
            updatedAt: new Date(),
          },
        });
        // 检查更新是否成功
        if (updatedLog.count === 0) {
          console.error(`[API-PATCH:CRITICAL] 更新阅读日志失败: 影响行数为0`);
          throw new Error("Failed to update reading log");
        }
        // 再次查询以获取更新后的日志数据
        const refreshedLog = await tx.readingLog.findUnique({
          where: {
            id: logId,
          },
        });
        if (!refreshedLog) {
          console.error(`[API-PATCH:CRITICAL] 无法获取刚更新的日志数据`);
        }
        // 2. 更新论文信息
        let updatedPaper = null;
        if (updatePaper) {
          updatedPaper = await tx.paper.updateMany({
            where: {
              id: readingLog.paperId,
              userId: userId,
            },
            data: {
              scrollPosition: endPosition,
              lastReadAt: new Date(),
              currentPage: Math.max(
                1,
                Math.ceil((endPosition / 100) * (readingLog.paper.totalPages || 1)),
              ),
            },
          });
          // 检查论文更新是否成功
          if (updatedPaper.count === 0) {
            console.error(`[API-PATCH:CRITICAL] 更新论文失败: 影响行数为0`);
            throw new Error("Failed to update paper");
          }
          // 再次查询以获取更新后的论文数据
          const refreshedPaper = await tx.paper.findUnique({
            where: {
              id: readingLog.paperId,
            },
          });
          if (!refreshedPaper) {
            console.error(`[API-PATCH:CRITICAL] 无法获取刚更新的论文数据`);
          }
          return {
            readingLog: refreshedLog,
            paper: refreshedPaper,
          };
        }
        return {
          readingLog: refreshedLog,
          paper: null,
        };
      });
      // 返回成功响应
      return NextResponse.json({
        success: true,
        readingLog: result.readingLog,
        paper: result.paper,
      });
    } catch (error) {
      console.error(`[API-PATCH:CRITICAL] 数据库操作失败:`, error);
      return NextResponse.json(
        {
          error: "Database operation failed",
        },
        {
          status: 500,
        },
      );
    }
  } catch (error) {
    console.error("[API-PATCH:CRITICAL] 更新阅读日志时出错:", error);
    return NextResponse.json(
      {
        error: "Failed to update reading log",
      },
      {
        status: 500,
      },
    );
  }
}
// PUT: 结束阅读会话
export async function PUT(
  request: NextRequest,
  { params }: { params: Promise<{ logId: string }> },
) {
  try {
    const startTime = Date.now();
    // 获取请求内容
    const requestText = await request.text();
    // 解析请求
    let requestData;
    try {
      requestData = JSON.parse(requestText);
    } catch (e) {
      console.error(`[API-PUT:CRITICAL] 解析JSON失败: ${e}`);
      return NextResponse.json(
        {
          error: "Invalid JSON",
        },
        {
          status: 400,
        },
      );
    }
    const session = await auth();
    if (!session?.user) {
      console.error(`[API-PUT:CRITICAL] 未授权请求: 无用户会话`);
      return NextResponse.json(
        {
          error: "Unauthorized",
        },
        {
          status: 401,
        },
      );
    }
    const { logId } = await params;
    const { endPosition, duration } = requestData;
    // 验证日志存在且属于当前用户
    const readingLog = await prisma.readingLog.findUnique({
      where: {
        id: logId,
        userId: session.user.id,
      },
      include: {
        paper: true,
      },
    });
    if (!readingLog) {
      console.warn(`[API-PUT:CRITICAL] 未找到阅读日志: ${logId}`);
      return NextResponse.json(
        {
          error: "Reading log not found",
        },
        {
          status: 404,
        },
      );
    }
    // 验证数据
    let validEndPosition = endPosition;
    if (typeof endPosition !== "number" || isNaN(endPosition)) {
      validEndPosition = readingLog.endPosition;
    }
    let validDuration = duration;
    if (typeof duration !== "number" || isNaN(duration) || duration < 0) {
      validDuration = 0;
    }
    validDuration = Math.max(0, Math.round(validDuration));
    try {
      // 开始事务
      const result = await prisma.$transaction(async (tx) => {
        // 1. 更新阅读日志，设置当前会话的持续时间
        const updatedLog = await tx.readingLog.update({
          where: {
            id: logId,
          },
          data: {
            endPosition: validEndPosition,
            duration: validDuration,
            updatedAt: new Date(),
          },
        });
        // 2. 更新论文信息，累加总阅读时间
        const paperId = readingLog.paperId;
        const currentPaper = readingLog.paper;
        const updatedPaper = await tx.paper.update({
          where: {
            id: paperId,
          },
          data: {
            scrollPosition: validEndPosition,
            lastReadAt: new Date(),
            currentPage: Math.max(
              1,
              Math.ceil((validEndPosition / 100) * (currentPaper.totalPages || 1)),
            ),
          },
        });
        return {
          updatedLog,
          updatedPaper,
        };
      });
      return NextResponse.json({
        success: true,
        readingLog: result.updatedLog,
      });
    } catch (error) {
      console.error(`[API-PUT:CRITICAL] 事务执行失败:`, error);
      return NextResponse.json(
        {
          error: "Transaction failed",
        },
        {
          status: 500,
        },
      );
    }
  } catch (error) {
    console.error("[API-PUT:CRITICAL] 结束阅读会话时出错:", error);
    return NextResponse.json(
      {
        error: "Failed to end reading session",
      },
      {
        status: 500,
      },
    );
  }
}
