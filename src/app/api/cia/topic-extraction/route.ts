import { NextRequest, NextResponse } from "next/server";
import type { RelationFromPaper, TopicFromPaper } from "@/types/cognitive-map";
import { createChatModel } from "@/lib/ai/ai-config";
import { v4 as uuidv4 } from "uuid";
// 主题提取 Prompt
const TOPIC_EXTRACTION_PROMPT = `You are an expert academic knowledge graph builder. 
Given the following academic paper content, extract:

1. Key topics/concepts in the paper
2. The relationships between these topics

For each topic:
- Create a unique descriptive name
- Write a short description
- Assign an importance score (0-1) based on its centrality to the paper

For each relationship:
- Identify the source and target topics
- Assign a weight (0-1) indicating the strength of the relationship
- Classify the relationship type as one of: prerequisite, related, subtopic

PAPER CONTENT:
{paperContent}

Your output should be a valid JSON object with the following structure:
{
  "topics": [
    {
      "id": "unique-id",
      "name": "Topic Name",
      "description": "Short description of the topic",
      "importance": 0.8
    },
    ...
  ],
  "relations": [
    {
      "sourceId": "source-topic-id",
      "targetId": "target-topic-id",
      "weight": 0.7,
      "type": "prerequisite|related|subtopic"
    },
    ...
  ]
}

Identify approximately 10-15 key topics to create a comprehensive but manageable knowledge graph.`;
export async function POST(req: NextRequest) {
  // 验证用户身份
  const authHeader = req.headers.get("Authorization");
  if (!authHeader || !authHeader.startsWith("Bearer ")) {
    return NextResponse.json(
      {
        error: "Unauthorized",
      },
      {
        status: 401,
      },
    );
  }
  const userId = authHeader.split(" ")[1];
  try {
    const { paperContent, paperId } = await req.json();
    if (!paperContent || !paperId) {
      return NextResponse.json(
        {
          error: "Missing required fields",
        },
        {
          status: 400,
        },
      );
    }
    // 准备发送给 AI 的 prompt
    const prompt = TOPIC_EXTRACTION_PROMPT.replace("{paperContent}", paperContent);
    const chatModel = createChatModel(false);
    const messages = [
      {
        role: "system",
        content: "You are an expert knowledge graph builder for academic papers.",
      },
      {
        role: "user",
        content: prompt,
      },
    ];
    const response = await chatModel.invoke(messages);
    const content = response.content as string;
    // 解析 AI 返回的 JSON
    let extractedData;
    try {
      // 处理潜在的格式问题，只提取 JSON 部分
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        extractedData = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error("No valid JSON found in response");
      }
    } catch (error) {
      console.error("Error parsing AI response:", error);
      return NextResponse.json(
        {
          error: "Failed to parse topic extraction results",
        },
        {
          status: 500,
        },
      );
    }
    // 为每个主题生成唯一ID (如果AI未提供)
    extractedData.topics = extractedData.topics.map((topic: TopicFromPaper) => ({
      ...topic,
      id: topic.id || uuidv4(),
    }));
    // 处理关系数据，确保ID引用正确
    const topicIdMap = new Map<string, string>();
    extractedData.topics.forEach((topic: TopicFromPaper) => {
      topicIdMap.set(topic.name.toLowerCase(), topic.id);
    });
    extractedData.relations = extractedData.relations.map((relation: RelationFromPaper) => {
      // 查找实际主题ID (如果关系使用名称而不是ID)
      const sourceId = topicIdMap.get(relation.sourceId.toLowerCase()) || relation.sourceId;
      const targetId = topicIdMap.get(relation.targetId.toLowerCase()) || relation.targetId;
      return {
        ...relation,
        sourceId,
        targetId,
      };
    });
    return NextResponse.json({
      topics: extractedData.topics,
      relations: extractedData.relations,
    });
  } catch (error) {
    console.error("Error in topic extraction:", error);
    return NextResponse.json(
      {
        error: "Internal server error",
      },
      {
        status: 500,
      },
    );
  }
}
export async function GET(req: NextRequest) {
  return NextResponse.json({
    message: "This is the topic extraction API",
  });
}
