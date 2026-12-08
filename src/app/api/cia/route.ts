import { ensureLocalUpload } from "@/lib/persistent-files";
import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import prisma from "@/lib/prisma";
import { CognitiveInferenceAgent } from "@/lib/agents/cognitive-inference-agent";
import { PDFLoader } from "@langchain/community/document_loaders/fs/pdf";
import type { TopicEdge } from "@/types/cognitive-map";

type AssessmentScores = {
  accuracy: number;
  depth: number;
  comprehensiveness: number;
  logicalCoherence: number;
};
// 添加获取评估数据的函数
const getTopicAssessments = async (
  userId: string,
  topicIds: string[],
): Promise<Record<string, AssessmentScores>> => {
  try {
    // 从数据库获取最新的问答评估
    const assessments = await prisma.topicAssessment.findMany({
      where: {
        topicId: {
          in: topicIds,
        },
      },
      orderBy: {
        timestamp: "desc",
      },
    });
    // 按主题ID分组，每个主题只取最新的评估
    const latestAssessments: Record<string, AssessmentScores> = {};
    for (const assessment of assessments) {
      if (!latestAssessments[assessment.topicId]) {
        latestAssessments[assessment.topicId] = {
          accuracy: assessment.accuracy,
          depth: assessment.depth,
          comprehensiveness: assessment.comprehensiveness,
          logicalCoherence: assessment.logicalCoherence,
        };
      }
    }
    return latestAssessments;
  } catch (error) {
    console.error("Error getting topic assessments:", error);
    return {};
  }
};
export async function GET(req: NextRequest) {
  // 验证用户身份
  const session = await auth();
  console.log("GET /api/cia - Session:", session ? "Authenticated" : "Not authenticated");
  if (!session?.user) {
    console.log("GET /api/cia - Unauthorized access attempt");
    return NextResponse.json(
      {
        error: "Unauthorized",
      },
      {
        status: 401,
      },
    );
  }
  const userId = session.user.id; // 确保userId是字符串类型
  const { searchParams } = new URL(req.url);
  const paperId = searchParams.get("paperId");
  console.log(`GET /api/cia - Request params: paperId=${paperId}, userId=${userId}`);
  if (!paperId) {
    console.log("GET /api/cia - Missing paperId parameter");
    return NextResponse.json(
      {
        error: "Missing paper ID",
      },
      {
        status: 400,
      },
    );
  }
  try {
    // 验证论文属于当前用户
    const paper = await prisma.paper.findUnique({
      where: {
        id: paperId,
        userId,
      },
    });
    if (!paper) {
      console.log(
        `GET /api/cia - Paper not found or not owned by user: paperId=${paperId}, userId=${userId}`,
      );
      return NextResponse.json(
        {
          error: "Paper not found or not owned by user",
        },
        {
          status: 404,
        },
      );
    }
    // 查询认知地图
    console.log(`GET /api/cia - Querying cognitive map for paperId=${paperId}, userId=${userId}`);
    const cognitiveMap = await prisma.cognitiveMap.findFirst({
      where: {
        userId,
        paperId,
      },
      include: {
        topics: {
          include: {
            outgoingRelations: true,
            incomingRelations: true,
          },
        },
      },
    });
    console.log(`GET /api/cia - Cognitive map query result:`, cognitiveMap ? "Found" : "Not found");
    if (!cognitiveMap) {
      console.log(`GET /api/cia - No cognitive map found for paperId=${paperId}, userId=${userId}`);
      return NextResponse.json({
        exists: false,
      });
    }
    // 转换为前端需要的格式
    const nodes = cognitiveMap.topics.map((topic) => ({
      id: topic.id,
      name: topic.name,
      description: topic.description,
      importance: topic.importance,
      masteryScore: topic.masteryScore,
    }));
    // 处理关系
    const edges: TopicEdge[] = [];
    cognitiveMap.topics.forEach((topic) => {
      topic.outgoingRelations.forEach((relation) => {
        edges.push({
          source: topic.id,
          target: relation.targetTopicId,
          weight: relation.weight,
          type: relation.type,
        });
      });
    });
    console.log(
      `GET /api/cia - Successfully processed cognitive map data: ${nodes.length} nodes, ${edges.length} edges`,
    );
    // 获取主题评估数据
    const topicIds = nodes.map((node) => node.id);
    const assessments = await getTopicAssessments(userId, topicIds);
    // 将评估数据添加到节点中
    const nodesWithAssessments = nodes.map((node) => {
      // 如果有评估数据，添加到节点中
      if (assessments[node.id]) {
        return {
          ...node,
          assessment: assessments[node.id],
        };
      }
      // 如果没有评估数据，使用默认值
      return {
        ...node,
        assessment: {
          accuracy: node.masteryScore * 0.8,
          depth: node.masteryScore * 0.9,
          comprehensiveness: node.masteryScore * 0.7,
          logicalCoherence: node.masteryScore * 0.85, // 默认值：整体掌握度的85%
        },
      };
    });
    return NextResponse.json({
      exists: true,
      nodes: nodesWithAssessments,
      edges,
      lastUpdated: cognitiveMap.updatedAt,
    });
  } catch (error) {
    console.error("GET /api/cia - Error fetching cognitive map:", error);
    return NextResponse.json(
      {
        error: "Failed to fetch cognitive map",
      },
      {
        status: 500,
      },
    );
  }
}
export async function POST(req: NextRequest) {
  // 验证用户身份
  const session = await auth();
  console.log("POST /api/cia - Session:", session ? "Authenticated" : "Not authenticated");
  if (!session?.user) {
    console.log("POST /api/cia - Unauthorized access attempt");
    return NextResponse.json(
      {
        error: "Unauthorized",
      },
      {
        status: 401,
      },
    );
  }
  const userId = session.user.id; // 确保userId是字符串类型
  try {
    const body = await req.json();
    const { paperId, question, answer, action } = body;
    console.log(`POST /api/cia - Request body: paperId=${paperId}, action=${action}`);
    if (!paperId) {
      console.log("POST /api/cia - Missing paperId in request body");
      return NextResponse.json(
        {
          error: "Missing paper ID",
        },
        {
          status: 400,
        },
      );
    }
    // 获取论文内容
    console.log(`POST /api/cia - Fetching paper: paperId=${paperId}, userId=${userId}`);
    const paper = await prisma.paper.findUnique({
      where: {
        id: paperId,
        userId,
      },
    });
    if (!paper) {
      console.log(
        `POST /api/cia - Paper not found or not owned by user: paperId=${paperId}, userId=${userId}`,
      );
      return NextResponse.json(
        {
          error: "Paper not found",
        },
        {
          status: 404,
        },
      );
    }
    console.log(`POST /api/cia - Paper found: ${paper.title}`);
    // 初始化认知推理代理
    const agent = new CognitiveInferenceAgent(paperId, userId);
    if (action === "initialize") {
      console.log(`POST /api/cia - Initializing cognitive map for paper: ${paper.title}`);
      // 先检查是否已存在认知地图
      const existingMap = await prisma.cognitiveMap.findFirst({
        where: {
          userId,
          paperId,
        },
      });
      if (existingMap) {
        console.log(`POST /api/cia - Cognitive map already exists for paperId=${paperId}`);
        return NextResponse.json({
          success: true,
          message: "Cognitive map already exists",
          exists: true,
        });
      }
      // 获取或创建认知地图
      try {
        console.log(`POST /api/cia - Fetching paper content from: ${paper.filePath}`);
        const paperContent = await fetchPaperContent(paper.filePath);
        console.log(`POST /api/cia - Paper content fetched, length: ${paperContent.length} chars`);
        console.log(`POST /api/cia - Initializing cognitive map with agent`);
        const cognitiveMap = await agent.initializeCognitiveMap(paperContent);
        console.log(`POST /api/cia - Cognitive map initialized successfully`);
        return NextResponse.json({
          success: true,
          cognitiveMap,
        });
      } catch (error) {
        console.error(`POST /api/cia - Error initializing cognitive map:`, error);
        return NextResponse.json(
          {
            error: "Failed to initialize cognitive map",
            details: error instanceof Error ? error.message : "Unknown error",
          },
          {
            status: 500,
          },
        );
      }
    } else if (action === "analyze" && question && answer) {
      // 首先获取认知地图
      console.log(`POST /api/cia - Analyzing Q&A for cognitive map: paperId=${paperId}`);
      const existingMap = await prisma.cognitiveMap.findFirst({
        where: {
          userId,
          paperId,
        },
        include: {
          topics: {
            include: {
              outgoingRelations: true,
              incomingRelations: true,
            },
          },
        },
      });
      if (!existingMap) {
        console.log(`POST /api/cia - Cognitive map not found for analysis: paperId=${paperId}`);
        return NextResponse.json(
          {
            error: "Cognitive map not found, please initialize first",
          },
          {
            status: 404,
          },
        );
      }
      console.log(
        `POST /api/cia - Found existing cognitive map with ${existingMap.topics.length} topics`,
      );
      // 将数据库格式转换为应用格式
      const nodes = existingMap.topics.map((topic) => ({
        id: topic.id,
        name: topic.name,
        description: topic.description,
        importance: topic.importance,
        masteryScore: topic.masteryScore,
      }));
      const edges: TopicEdge[] = [];
      existingMap.topics.forEach((topic) => {
        topic.outgoingRelations.forEach((relation) => {
          edges.push({
            source: topic.id,
            target: relation.targetTopicId,
            weight: relation.weight,
            type: relation.type,
          });
        });
      });
      // 手动设置认知地图
      Object.defineProperty(agent, "cognitiveMap", {
        value: {
          nodes,
          edges,
          paperId,
          userId,
          lastUpdated: existingMap.updatedAt,
        },
        writable: true,
      });
      // 分析问答并更新认知地图
      console.log(`POST /api/cia - Analyzing Q&A with agent`);
      try {
        const updatedMap = await agent.analyzeQA(question, answer);
        console.log(`POST /api/cia - Q&A analysis completed successfully`);
        return NextResponse.json({
          success: true,
          cognitiveMap: updatedMap,
        });
      } catch (error) {
        console.error(`POST /api/cia - Error analyzing Q&A:`, error);
        return NextResponse.json(
          {
            error: "Failed to analyze Q&A",
            details: error instanceof Error ? error.message : "Unknown error",
          },
          {
            status: 500,
          },
        );
      }
    } else {
      console.log(`POST /api/cia - Invalid action or missing parameters: action=${action}`);
      return NextResponse.json(
        {
          error: "Invalid action or missing required parameters",
        },
        {
          status: 400,
        },
      );
    }
  } catch (error) {
    console.error("POST /api/cia - Error processing cognitive map request:", error);
    return NextResponse.json(
      {
        error: "Internal server error",
        details: error instanceof Error ? error.message : "Unknown error",
      },
      {
        status: 500,
      },
    );
  }
}
// 辅助函数：从文件路径获取论文内容
async function fetchPaperContent(filePath: string) {
  // 实际实现中，这里应该是从存储系统获取PDF内容并转换为文本
  // 简化示例返回模拟内容
  try {
    console.log(`fetchPaperContent - Loading PDF from: ${filePath}`);
    const loader = new PDFLoader(await ensureLocalUpload(filePath));
    const rawDocs = await loader.load();
    const combinedContent = rawDocs.map((doc) => doc.pageContent).join("\n");
    console.log(
      `fetchPaperContent - PDF loaded successfully, extracted ${rawDocs.length} pages, ${combinedContent.length} chars`,
    );
    return combinedContent;
  } catch (error) {
    console.error("fetchPaperContent - Error loading paper content:", error);
    throw new Error(
      `Failed to fetch paper content: ${error instanceof Error ? error.message : "Unknown error"}`,
    );
  }
}
