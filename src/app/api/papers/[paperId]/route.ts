import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import prisma from "@/lib/prisma";
// GET: Retrieve paper information
export async function GET(
  request: NextRequest,
  { params }: { params: Promise<{ paperId: string }> },
) {
  try {
    // Verify user session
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
    const userId = session.user.id;
    const { paperId } = await params;
    // Retrieve paper information
    const paper = await prisma.paper.findUnique({
      where: {
        id: paperId,
        userId: userId,
      },
    });
    if (!paper) {
      return NextResponse.json(
        {
          error: "Paper not found or access denied",
        },
        {
          status: 404,
        },
      );
    }
    return NextResponse.json({
      paper,
    });
  } catch (error) {
    console.error("Error fetching paper:", error);
    return NextResponse.json(
      {
        error: "Failed to fetch paper",
      },
      {
        status: 500,
      },
    );
  }
}
// PATCH: Update paper information
export async function PATCH(
  request: NextRequest,
  { params }: { params: Promise<{ paperId: string }> },
) {
  try {
    // Verify user session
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
    const { paperId } = await params;
    // Parse request body
    const updateData = await request.json();
    // Verify paper ownership
    const paper = await prisma.paper.findUnique({
      where: {
        id: paperId,
      },
    });
    if (!paper) {
      return NextResponse.json(
        {
          error: "Paper not found or access denied",
        },
        {
          status: 404,
        },
      );
    }
    // Update paper information - only update provided fields
    const updatedPaper = await prisma.paper.update({
      where: {
        id: paperId,
      },
      data: updateData,
    });
    return NextResponse.json({
      success: true,
      paper: updatedPaper,
    });
  } catch (error) {
    console.error("Error updating paper:", error);
    return NextResponse.json(
      {
        error: "Failed to update paper",
      },
      {
        status: 500,
      },
    );
  }
}
