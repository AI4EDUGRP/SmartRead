import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { processPdfAndStoreVectors } from "@/lib/agents/pdf-processor";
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
    const { paperId, filePath, isVectorized } = await request.json();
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
    if (isVectorized) {
      return NextResponse.json({
        success: true,
        message: "Vectors already exist for this paper",
        vectorsExist: true,
      });
    }
    // 处理 PDF 并存储向量
    const result = await processPdfAndStoreVectors(filePath, paperId);
    return NextResponse.json({
      success: result.success,
      message: result.message,
      vectorsExist: result.success,
    });
  } catch (error) {
    console.error("Error vectorizing paper:", error);
    return NextResponse.json(
      {
        error: "Failed to vectorize paper",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      {
        status: 500,
      },
    );
  }
}
