import { NextRequest, NextResponse } from "next/server";
import prisma from "@/lib/prisma";
import { auth } from "@/auth";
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
    // 分页参数
    const page = searchParams.get("page") ? parseInt(searchParams.get("page")!) : 1;
    const pageSize = searchParams.get("pageSize") ? parseInt(searchParams.get("pageSize")!) : 10;
    // 其他参数
    const recent = searchParams.get("recent") === "true";
    const limit = searchParams.get("limit") ? parseInt(searchParams.get("limit")!) : undefined;
    // 计算分页的 skip 值
    const skip = (page - 1) * pageSize;
    // 构建查询条件
    const where = {
      userId: session.user.id,
    };
    // 获取总数
    const total = await prisma.paper.count({
      where,
    });
    // 获取数据
    const papers = await prisma.paper.findMany({
      where,
      select: {
        id: true,
        title: true,
        lastReadAt: true,
        description: true,
        totalPages: true,
        scrollPosition: true,
        filePath: true,
        originalName: true,
        namespace: true,
        isVectorized: true,
        createdAt: true,
      },
      orderBy: recent
        ? {
            lastReadAt: "desc",
          }
        : undefined,
      skip: limit ? undefined : skip,
      take: limit || pageSize,
    });
    // 计算总页数
    const totalPages = Math.ceil(total / pageSize);
    return NextResponse.json({
      papers,
      pagination: {
        total,
        totalPages,
        currentPage: page,
        pageSize,
      },
    });
  } catch (error) {
    console.error("Error fetching papers:", error);
    return NextResponse.json(
      {
        error: "Failed to fetch papers",
      },
      {
        status: 500,
      },
    );
  }
}
