import { restoreFile } from "@/lib/persistent-files";
import type { ChatMessage } from "@/types/chat";
import type { TopicNode } from "@/types/cognitive-map";
import { NextRequest, NextResponse } from "next/server";
import { createChatModel } from "@/lib/ai/ai-config";
import path from "path";
import fs from "fs";
export async function POST(request: NextRequest) {
  try {
    const authHeader = request.headers.get("Authorization");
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
    const { paperId, cognitiveState, count = 3 } = await request.json();
    if (!paperId || !cognitiveState) {
      return NextResponse.json(
        {
          error: "Paper ID and Cognitive State are required",
        },
        {
          status: 400,
        },
      );
    }
    // 获取之前的问题
    const previousQuestions = await getPreviousQuestions(userId, paperId);
    // 构建 prompt
    const prompt = `You are an intelligent academic assistant specialized in generating questions to help users better understand research papers.

COGNITIVE STATE:
Weak Topics: ${JSON.stringify(cognitiveState.weakTopics)}
Strong Topics: ${JSON.stringify(cognitiveState.strongTopics)}
Unexplored Topics: ${JSON.stringify(cognitiveState.unexploredTopics)}
Important Connections: ${JSON.stringify(cognitiveState.topicConnections)}
Overall Mastery: ${cognitiveState.overallMastery}

PREVIOUS QUESTIONS:
${previousQuestions.join("\n")}

INSTRUCTIONS:
1. Generate ${count} questions that will help the user improve their understanding of the paper.
2. For topics with low mastery scores:
   - Generate clarifying questions to address potential misconceptions
   - Break down complex concepts into simpler components
3. For well-understood topics:
   - Create questions that connect these topics to less understood areas
   - Encourage deeper exploration and application
4. For unexplored topics:
   - Generate introductory questions that build on existing knowledge
   - Highlight connections to familiar concepts
5. Each question should include:
   - The question text
   - Question type (clarification/expansion/connection/application)
   - Related topics from the cognitive state
   - Difficulty level (0-1, where 0 is easiest and 1 is hardest)
   - Brief rationale for why this question would benefit the user

RESPONSE FORMAT:
Return a JSON array with exactly ${count} questions, each with the properties:
{
  "question": "question text",
  "type": "clarification|expansion|connection|application",
  "relatedTopics": ["topic1", "topic2"],
  "difficulty": 0.x,
  "rationale": "rationale text"
}`;
    // 调用 LLM 生成问题
    const messages = [
      {
        role: "system",
        content: prompt,
      },
    ];
    const model = createChatModel(false);
    const response = await model.invoke(messages);
    const content = response.content as string;
    if (!content) {
      throw new Error("Empty response from AI service");
    }
    let parsedResponse;
    try {
      const jsonBlockMatch = content.match(/```(?:json)?\s*([\s\S]*?)\s*```/);
      let jsonString;
      if (jsonBlockMatch && jsonBlockMatch[1]) {
        // 如果找到代码块，使用代码块中的内容
        jsonString = jsonBlockMatch[1].trim();
      } else {
        // 否则使用整个内容，并尝试找出 JSON 对象或数组
        const jsonMatch = content.match(/(\[[\s\S]*\]|\{[\s\S]*\})/);
        jsonString = jsonMatch ? jsonMatch[1] : content;
      }
      // 解析 JSON
      console.log("JSON string:", jsonString);
      parsedResponse = JSON.parse(jsonString);
      // 确保响应格式正确
      if (!parsedResponse.questions && Array.isArray(parsedResponse)) {
        parsedResponse = {
          questions: parsedResponse,
        };
      } else if (!parsedResponse.questions) {
        parsedResponse = {
          questions: [],
        };
      }
    } catch (error) {
      console.error("Error parsing AI response:", error);
      parsedResponse = {
        questions: [],
      };
    }
    // Smaller models sometimes answer with topic ids instead of names: show names either way.
    const topicNames = new Map<string, string>();
    const topicNodes: TopicNode[] = [
      ...(cognitiveState.weakTopics ?? []),
      ...(cognitiveState.strongTopics ?? []),
      ...(cognitiveState.unexploredTopics ?? []),
      ...(cognitiveState.topicConnections ?? []).flatMap(
        (conn: { source: TopicNode; target: TopicNode }) => [conn.source, conn.target],
      ),
    ];
    topicNodes.forEach((node) => topicNames.set(node.id, node.name));
    for (const question of parsedResponse.questions) {
      if (Array.isArray(question.relatedTopics)) {
        question.relatedTopics = question.relatedTopics.map(
          (topic: string) => topicNames.get(topic) ?? topic,
        );
      }
    }
    return NextResponse.json(parsedResponse);
  } catch (error) {
    console.error("Error generating questions:", error);
    return NextResponse.json(
      {
        error: "Failed to generate questions",
      },
      {
        status: 500,
      },
    );
  }
}
/**
 * 获取之前的问题历史
 */ async function getPreviousQuestions(userId: string, paperId: string) {
  try {
    // 构建文件路径
    const userDir = path.join(process.cwd(), "storage", "chat-sessions", userId);
    const chatFile = await restoreFile(path.join(userDir, paperId, "chat.json"));
    // 检查文件是否存在
    if (!fs.existsSync(chatFile)) {
      return [];
    }
    // 读取聊天记录文件
    const chatData = await fs.promises.readFile(chatFile, "utf-8");
    const chatHistory = JSON.parse(chatData);
    // 过滤出用户的问题，并获取最近的5个
    return chatHistory.messages
      .filter((msg: ChatMessage) => msg.status === "local")
      .map((msg: ChatMessage) => msg.message)
      .slice(-5);
  } catch (error) {
    console.error("Error reading chat history:", error);
    return [];
  }
}
