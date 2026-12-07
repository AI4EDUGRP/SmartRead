import { NextRequest, NextResponse } from "next/server";
import type { TopicNode } from "@/types/cognitive-map";
import { createChatModel } from "@/lib/ai/ai-config";
// 将问题映射到主题的 Prompt
const MAPPING_PROMPT = `Given the user's question and a knowledge graph of topics from an academic paper, identify which topics in the graph are most relevant to the question.

USER QUESTION:
{question}

KNOWLEDGE GRAPH TOPICS:
{topics}

Return a JSON array of topic IDs that are relevant to the question, ordered by relevance:
{
  "topicIds": ["id1", "id2", "id3"]
}

Include only topics that are directly relevant to answering the question. If no topics are relevant, return an empty array.`;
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
  try {
    const { question, cognitiveMap } = await req.json();
    if (!question || !cognitiveMap) {
      return NextResponse.json(
        {
          error: "Missing required fields",
        },
        {
          status: 400,
        },
      );
    }
    // 格式化主题信息
    const topicsString = cognitiveMap.nodes
      .map(
        (node: TopicNode) =>
          `ID: ${node.id}, Name: ${node.name}, Description: ${node.description || "N/A"}`,
      )
      .join("\n");
    // 准备发送给 AI 的 prompt
    const prompt = MAPPING_PROMPT.replace("{question}", question).replace("{topics}", topicsString);
    const messages = [
      {
        role: "system",
        content: "You are an expert at matching questions to relevant topics in academic papers.",
      },
      {
        role: "user",
        content: prompt,
      },
    ];
    const chatModel = createChatModel(false);
    const response = await chatModel.invoke(messages);
    const content = response.content as string;
    console.log("AI response:", content);
    // 解析 AI 返回的 JSON
    let mappingResult;
    try {
      // 处理潜在的格式问题，只提取 JSON 部分
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        mappingResult = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error("No valid JSON found in response");
      }
    } catch (error) {
      console.error("Error parsing AI response:", error);
      return NextResponse.json(
        {
          error: "Failed to parse mapping results",
        },
        {
          status: 500,
        },
      );
    }
    // 验证主题ID是否存在于认知地图中
    const validTopicIds = mappingResult.topicIds.filter((id: string) =>
      cognitiveMap.nodes.some((node: TopicNode) => node.id === id),
    );
    return NextResponse.json({
      topicIds: validTopicIds,
    });
  } catch (error) {
    console.error("Error in question-topic mapping:", error);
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
