import { ensureLocalUpload } from "@/lib/persistent-files";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { CognitiveInferenceAgent } from "@/lib/agents/cognitive-inference-agent";
import { QuestionGenerationAgent } from "@/lib/agents/question-generation-agent";
import { PDFLoader } from "@langchain/community/document_loaders/fs/pdf";
import prisma from "@/lib/prisma";
export async function POST(req: NextRequest) {
  try {
    // 验证用户身份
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
    const { paperId, answer } = await req.json();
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
    // 在后端创建 CIA agent 和获取认知地图
    const paper = await prisma.paper.findUnique({
      where: {
        id: paperId,
      },
    });
    const ciaAgent = new CognitiveInferenceAgent(paperId, userId);
    const paperContent = await fetchPaperContent(paper!.filePath);
    const cognitiveMap = await ciaAgent.initializeCognitiveMap(paperContent);
    if (!cognitiveMap) {
      return NextResponse.json(
        {
          error: "Failed to get cognitive map",
          questions: getDefaultQuestions(),
        },
        {
          status: 200,
        },
      );
    }
    // If an answer was provided, analyze it first to update the cognitive map
    if (answer) {
      try {
        // Use a fake question if we only have the answer
        const fakeQuestion = "What can you tell me about this paper?";
        await ciaAgent.analyzeQA(fakeQuestion, answer);
        // Wait a moment to ensure the cognitive map is updated
        await new Promise((resolve) => setTimeout(resolve, 500));
      } catch (err) {
        console.error("Error analyzing answer for cognitive map update:", err);
        // Continue even if analysis fails
      }
    }
    // 在后端创建 QGA agent 生成问题
    const qgaAgent = new QuestionGenerationAgent(cognitiveMap, paperId, userId);
    const questions = await qgaAgent.generateNextQuestions(3);
    return NextResponse.json({
      questions: questions || getDefaultQuestions(),
    });
  } catch (error) {
    console.error("Error generating questions:", error);
    return NextResponse.json(
      {
        error: "Failed to generate questions",
        questions: getDefaultQuestions(),
      },
      {
        status: 200,
      }, // 即使出错也返回默认问题
    );
  }
}
// 提供默认问题的辅助函数
function getDefaultQuestions() {
  return [
    {
      question: "What are the key findings of the paper?",
      type: "clarification",
      relatedTopics: ["research findings", "results"],
      difficulty: 0.3,
      rationale: "Helps establish basic understanding of the paper outcomes.",
    },
    {
      question: "Can you explain the methodology used in the paper?",
      type: "expansion",
      relatedTopics: ["methodology", "research design"],
      difficulty: 0.5,
      rationale: "Provides insight into how the research was conducted.",
    },
    {
      question: "What are the limitations of the study?",
      type: "connection",
      relatedTopics: ["limitations", "future work"],
      difficulty: 0.7,
      rationale: "Encourages critical thinking about the research boundaries.",
    },
  ];
}
// 辅助函数：从文件路径获取论文内容
async function fetchPaperContent(filePath: string) {
  // 实际实现中，这里应该是从存储系统获取PDF内容并转换为文本
  // 简化示例返回模拟内容
  try {
    const loader = new PDFLoader(await ensureLocalUpload(filePath));
    const rawDocs = await loader.load();
    // 模拟返回
    return rawDocs.map((doc) => doc.pageContent).join("\n");
  } catch (error) {
    console.error("Error fetching paper content:", error);
    throw new Error("Failed to fetch paper content");
  }
}
