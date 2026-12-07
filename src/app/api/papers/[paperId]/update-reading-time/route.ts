import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import prisma from "@/lib/prisma";
// POST: Update the paper's total reading time by calculating from reading logs
export async function POST(
  request: NextRequest,
  { params }: { params: Promise<{ paperId: string }> },
) {
  try {
    // Get paperId from params
    const { paperId } = await params;
    if (!paperId) {
      console.error("[UPDATE-READING-TIME] Missing paperId parameter");
      return NextResponse.json(
        {
          error: "Missing paperId parameter",
        },
        {
          status: 400,
        },
      );
    }
    // Verify user session
    const session = await auth();
    if (!session?.user) {
      console.warn(`[UPDATE-READING-TIME] Unauthorized access attempt for paper: ${paperId}`);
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
    // Verify paper exists and belongs to user
    const paper = await prisma.paper.findUnique({
      where: {
        id: paperId,
        userId: userId,
      },
    });
    if (!paper) {
      console.warn(
        `[UPDATE-READING-TIME] Paper not found or access denied. PaperId: ${paperId}, UserId: ${userId}`,
      );
      return NextResponse.json(
        {
          error: "Paper not found or access denied",
        },
        {
          status: 404,
        },
      );
    }
    // Get all reading logs for this paper and user
    const readingLogs = await prisma.readingLog.findMany({
      where: {
        paperId: paperId,
        userId: userId,
      },
      select: {
        duration: true,
        id: true,
      },
    });
    // Calculate total reading time in seconds
    const totalReadingTime = readingLogs.reduce((total, log) => {
      return total + (log.duration || 0);
    }, 0);
    console.log(
      `[UPDATE-READING-TIME] Paper: ${paperId}, Total Reading Time: ${totalReadingTime} seconds, Logs count: ${readingLogs.length}`,
    );
    // Update the paper with the calculated reading time
    const updatedPaper = await prisma.paper.update({
      where: {
        id: paperId,
      },
      data: {
        readingTime: totalReadingTime,
        lastReadAt: new Date(),
      },
    });
    return NextResponse.json({
      success: true,
      paper: {
        id: updatedPaper.id,
        readingTime: updatedPaper.readingTime,
        formattedReadingTime: formatReadingTime(updatedPaper.readingTime),
        lastReadAt: updatedPaper.lastReadAt,
      },
    });
  } catch (error) {
    const errorMessage = error instanceof Error ? error.message : "Unknown error";
    const { paperId } = await params;
    console.error(`[UPDATE-READING-TIME] Error updating reading time for paper ${paperId}:`, error);
    return NextResponse.json(
      {
        error: "Failed to update reading time",
        details: errorMessage,
      },
      {
        status: 500,
      },
    );
  }
}
// Helper function to format reading time in seconds to a human-readable format
function formatReadingTime(seconds: number) {
  if (!seconds || seconds < 60) return seconds < 30 ? "< 1 min" : "1 min";
  const hours = Math.floor(seconds / 3600);
  const minutes = Math.floor((seconds % 3600) / 60);
  if (hours > 0) {
    return `${hours}h ${minutes > 0 ? minutes + "m" : ""}`;
  } else {
    return `${minutes} min`;
  }
}
