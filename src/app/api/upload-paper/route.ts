import { storeUpload } from "@/lib/persistent-files";
import { NextRequest, NextResponse } from "next/server";
import { writeFile, mkdir } from "fs/promises";
import { join } from "path";
import { v4 as uuidv4 } from "uuid";
import { auth } from "@/auth";
import prisma from "@/lib/prisma";
export async function POST(request: NextRequest) {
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
    // Process form data
    const formData = await request.formData();
    const file = formData.get("file") as File | null;
    if (!file) {
      return NextResponse.json(
        {
          error: "No file uploaded",
        },
        {
          status: 400,
        },
      );
    }
    // Validate file type
    if (file.type !== "application/pdf") {
      return NextResponse.json(
        {
          error: "Only PDF files are allowed",
        },
        {
          status: 400,
        },
      );
    }
    // Create date-based directory structure
    const now = new Date();
    const year = now.getFullYear();
    const month = String(now.getMonth() + 1).padStart(2, "0");
    const day = String(now.getDate()).padStart(2, "0");
    const uploadDir = join(process.cwd(), "uploads", String(year), month, day);
    await mkdir(uploadDir, {
      recursive: true,
    });
    // Generate unique file name
    const fileId = uuidv4();
    const originalName = file.name;
    const fileExtension = originalName.split(".").pop();
    const fileName = `${fileId}.${fileExtension}`;
    const filePath = join(uploadDir, fileName);
    // Save file
    const buffer = Buffer.from(await file.arrayBuffer());
    await writeFile(filePath, buffer);
    // Relative path for database storage
    const relativePath = `/uploads/${year}/${month}/${day}/${fileName}`;
    // Keep a copy in object storage: the server's disk does not survive restarts
    await storeUpload(relativePath, buffer);
    // Create record in database - updated to match the corrected schema
    const paperRecord = await prisma.paper.create({
      data: {
        id: fileId,
        title: originalName.replace(`.${fileExtension}`, ""),
        filePath: relativePath,
        originalName,
        description: "",
        totalPages: 0,
        scrollPosition: 0,
        currentPage: 1,
        readingTime: 0,
        user: {
          connect: {
            id: userId,
          },
        },
      },
    });
    // Only return basic information needed for the next step
    return NextResponse.json({
      success: true,
      paperId: paperRecord.id,
      title: paperRecord.title,
      filePath: paperRecord.filePath,
      originalName: paperRecord.originalName,
      message: "File uploaded successfully",
    });
  } catch (error) {
    console.error("File upload error:", error);
    return NextResponse.json(
      {
        error: "File upload failed",
      },
      {
        status: 500,
      },
    );
  }
}
