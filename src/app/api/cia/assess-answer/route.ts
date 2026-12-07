import { NextRequest, NextResponse } from "next/server";
import type { TopicAssessmentResult } from "@/types/cognitive-map";
import prisma from "@/lib/prisma";
import { createChatModel } from "@/lib/ai/ai-config";
// 评估回答的 Prompt
const ASSESSMENT_PROMPT = `Evaluate the user's understanding of specific academic topics based on their question and answer.

QUESTION:
{question}

USER'S ANSWER:
{answer}

TOPICS TO ASSESS:
{topics}

For each topic, evaluate the user's understanding across these dimensions:
1. Accuracy (0-1): How factually correct is the information?
2. Depth (0-1): How deep is their understanding of the topic?
3. Comprehensiveness (0-1): How complete is their coverage of the topic?
4. Logical Coherence (0-1): How well do they connect ideas within the topic?

Return your evaluation as a JSON array with one object per topic:
{
  "assessments": [
    {
      "topicId": "topic-id-1",
      "accuracy": 0.8,
      "depth": 0.7,
      "comprehensiveness": 0.6,
      "logicalCoherence": 0.75
    },
    ...
  ]
}

Provide detailed scores for each dimension based on evidence from the answer.`;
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
    const { question, answer, topicIds, paperId } = await req.json();
    if (!question || !answer || !topicIds || !paperId) {
      return NextResponse.json(
        {
          error: "Missing required fields",
        },
        {
          status: 400,
        },
      );
    }
    // 从数据库获取主题详情
    const topics = await prisma.topic.findMany({
      where: {
        id: {
          in: topicIds,
        },
        cognitiveMap: {
          paperId,
        },
      },
    });
    if (topics.length === 0) {
      return NextResponse.json(
        {
          error: "No topics found with the provided IDs",
        },
        {
          status: 404,
        },
      );
    }
    // 格式化主题信息
    const topicsString = topics
      .map(
        (topic) =>
          `ID: ${topic.id}, Name: ${topic.name}, Description: ${topic.description || "N/A"}`,
      )
      .join("\n");
    // 准备发送给 AI 的 prompt
    const prompt = ASSESSMENT_PROMPT.replace("{question}", question)
      .replace("{answer}", answer)
      .replace("{topics}", topicsString);
    const messages = [
      {
        role: "system",
        content: "You are an expert academic assessor evaluating understanding of research topics.",
      },
      {
        role: "user",
        content: prompt,
      },
    ];
    const chatModel = createChatModel(false);
    const response = await chatModel.invoke(messages);
    const content = response.content as string;
    // 解析 AI 返回的 JSON
    let assessmentResult;
    try {
      // 处理潜在的格式问题，只提取 JSON 部分
      const jsonMatch = content.match(/\{[\s\S]*\}/);
      if (jsonMatch) {
        assessmentResult = JSON.parse(jsonMatch[0]);
      } else {
        throw new Error("No valid JSON found in response");
      }
    } catch (error) {
      console.error("Error parsing AI response:", error);
      return NextResponse.json(
        {
          error: "Failed to parse assessment results",
        },
        {
          status: 500,
        },
      );
    }
    // 验证评估结果中的主题ID
    const validAssessments = assessmentResult.assessments.filter(
      (assessment: TopicAssessmentResult) => topicIds.includes(assessment.topicId),
    );
    return NextResponse.json(
      {
        assessments: validAssessments,
      },
      {
        status: 200,
      },
    );
  } catch (error) {
    console.error("Error in answer assessment:", error);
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
