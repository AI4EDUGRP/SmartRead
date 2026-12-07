import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import prisma from "@/lib/prisma";
// POST: 更新阅读日志活动状态
export async function POST(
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
    const { lastActiveTime, duration = 0 } = await request.json();
    console.log(`[API:Activity] Update request for logId=${logId}, duration=${duration}`);
    // 验证日志存在且属于当前用户
    const readingLog = await prisma.readingLog.findUnique({
      where: {
        id: logId,
        userId: session.user.id,
      },
    });
    if (!readingLog) {
      console.warn(`[API:Activity] Reading log not found: ${logId}`);
      return NextResponse.json(
        {
          error: "Reading log not found",
        },
        {
          status: 404,
        },
      );
    }
    // 验证持续时间
    let validDuration = duration;
    if (typeof duration !== "number" || isNaN(duration) || duration < 0) {
      validDuration = 0;
      console.log(`[API:Activity] Invalid duration value, setting to 0`);
    } else {
      console.log(`[API:Activity] Valid duration increment: ${validDuration}`);
    }
    // 仅当有有效的持续时间增量时更新日志
    if (validDuration > 0) {
      // 获取当前的持续时间
      const currentDuration = readingLog.duration || 0;
      const newDuration = currentDuration + validDuration;
      console.log(
        `[API:Activity] Current duration: ${currentDuration}, adding: ${validDuration}, new total: ${newDuration}`,
      );
      const updatedLog = await prisma.readingLog.update({
        where: {
          id: logId,
        },
        data: {
          duration: newDuration,
          updatedAt: new Date(),
        },
      });
      console.log(`[API:Activity] Updated session duration to: ${updatedLog.duration}`);
      // 同时更新论文的总阅读时间
      await prisma.paper.update({
        where: {
          id: readingLog.paperId,
        },
        data: {
          lastReadAt: new Date(), // 仍然更新最后阅读时间
        },
      });
    } else {
      console.log(`[API:Activity] Skipping update, duration increment is zero`);
    }
    return NextResponse.json({
      success: true,
      message: "Activity recorded successfully",
    });
  } catch (error) {
    console.error("Error updating reading activity:", error);
    return NextResponse.json(
      {
        error: "Failed to update reading activity",
      },
      {
        status: 500,
      },
    );
  }
}
