import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import prisma from "@/lib/prisma";
import { ensureLocalUpload } from "@/lib/persistent-files";
import { PDFLoader } from "@langchain/community/document_loaders/fs/pdf";
import { RecursiveCharacterTextSplitter } from "langchain/text_splitter";
import { calculateContentHash, createChatModel } from "@/lib/ai/ai-config";
export async function POST(request: NextRequest) {
  try {
    // 验证用户会话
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
    // 解析请求体
    const { paperId, pdfUrl } = await request.json();
    if (!paperId || !pdfUrl) {
      return NextResponse.json(
        {
          error: "Missing required fields",
        },
        {
          status: 400,
        },
      );
    }
    // 验证论文所有权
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
    // 加载 PDF 内容
    const fullPdfPath = await ensureLocalUpload(pdfUrl);
    const loader = new PDFLoader(fullPdfPath);
    const docs = await loader.load();
    // 提取前几页内容用于分析
    const textSplitter = new RecursiveCharacterTextSplitter({
      chunkSize: 1000,
      chunkOverlap: 200,
    });
    const splitDocs = await textSplitter.splitDocuments(docs);
    const fullContent = splitDocs.map((doc) => doc.pageContent).join("\n");
    const contentHash = calculateContentHash(fullContent);
    // 检查是否存在具有相同内容哈希值的论文（排除当前论文）
    const existingMapping = await prisma.paper.findFirst({
      where: {
        contentHash,
        NOT: {
          id: paperId,
        }, // 排除当前论文自身
      },
    });
    if (existingMapping) {
      // 找到了具有相同内容的不同论文，复用其元数据
      await prisma.paper.update({
        where: {
          id: paperId,
        },
        data: {
          title: existingMapping.title,
          description: existingMapping.description,
          contentHash: contentHash,
        },
      });
      return NextResponse.json({
        success: true,
        title: existingMapping.title,
        description: existingMapping.description,
      });
    }
    // 检查当前论文是否已有有效元数据
    const currentPaper = await prisma.paper.findUnique({
      where: {
        id: paperId,
      },
    });
    // 判断是否使用默认标题（文件名）
    const isDefaultTitle =
      currentPaper?.title === currentPaper?.originalName?.replace(/\.[^/.]+$/, "");
    // 如果当前论文已经有了非默认标题和描述，则不需要提取
    if (currentPaper?.title && currentPaper.description && !isDefaultTitle) {
      // 只更新contentHash用于未来复用
      await prisma.paper.update({
        where: {
          id: paperId,
        },
        data: {
          contentHash,
        },
      });
      return NextResponse.json({
        success: true,
        title: currentPaper.title,
        description: currentPaper.description,
        message: "Paper already has metadata, only updated content hash",
      });
    }
    // 获取前 3 个文本块用于分析
    const firstFewChunks = splitDocs
      .slice(0, 3)
      .map((doc) => doc.pageContent)
      .join("\n");
    // 初始化 OpenAI 模型 (使用较为经济的模型)
    const model = createChatModel(false);
    // 提取论文标题和描述
    const prompt = `
    You are an academic assistant. Based on the following text from a research paper, please:
    1. Extract the paper's title
    2. Generate a brief description (2-3 sentences) summarizing what the paper is about
    
    Format your response as JSON with "title" and "description" fields.
    
    Text from paper:
    ${firstFewChunks}
    `;
    const result = await model.invoke([
      {
        role: "user",
        content: prompt,
      },
    ]);
    const content = result.content as string;
    let metadata;
    try {
      metadata = JSON.parse(content);
    } catch (e) {
      // 如果解析失败，尝试提取结构化数据
      const titleMatch = content.match(/title["\s:]+([^"]+)/i);
      const descriptionMatch = content.match(/description["\s:]+([^"]+)/i);
      metadata = {
        title: titleMatch ? titleMatch[1].trim() : paper.title,
        description: descriptionMatch ? descriptionMatch[1].trim() : "No description available.",
      };
    }
    // 使用通用 API 更新论文标题和描述
    const updatedPaper = await prisma.paper.update({
      where: {
        id: paperId,
      },
      data: {
        title: metadata.title,
        description: metadata.description,
        contentHash: contentHash, // 保存内容哈希值以便将来复用
      },
    });
    return NextResponse.json({
      success: true,
      title: metadata.title,
      description: metadata.description,
    });
  } catch (error) {
    console.error("Error extracting paper metadata:", error);
    return NextResponse.json(
      {
        error: "Failed to extract paper metadata",
      },
      {
        status: 500,
      },
    );
  }
}
