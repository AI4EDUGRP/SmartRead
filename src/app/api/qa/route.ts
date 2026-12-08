import { NextRequest, NextResponse } from "next/server";
import { auth } from "@/auth";
import { PineconeStore } from "@langchain/pinecone";
import { embeddings, pineconeIndex, createChatModel } from "@/lib/ai/ai-config";
import { ChatPromptTemplate } from "@langchain/core/prompts";
import { StringOutputParser } from "@langchain/core/output_parsers";
import { RunnableSequence } from "@langchain/core/runnables";
import prisma from "@/lib/prisma";
import path from "path";
import ensureDirectory from "@/lib/func/ensure-directory";
import { persistFile, restoreFile } from "@/lib/persistent-files";
import fs from "fs";
import { CognitiveInferenceAgent } from "@/lib/agents/cognitive-inference-agent";
import type { TopicEdge } from "@/types/cognitive-map";
import type { ChatHistoryItem } from "@/types/chat";
// Suppress specific warnings
const originalWarn = console.warn;
console.warn = function (...args) {
  if (!args.join(" ").includes("field[")) {
    originalWarn.apply(console, args);
  }
};
async function updateCognitiveMap(
  userId: string,
  paperId: string,
  question: string,
  answer: string,
) {
  try {
    // 初始化认知推理代理
    const agent = new CognitiveInferenceAgent(paperId, userId);
    // 获取现有认知地图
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
    // 如果不存在认知地图，获取论文内容创建一个
    if (!existingMap) {
      const paper = await prisma.paper.findUnique({
        where: {
          id: paperId,
        },
      });
      if (paper) {
        // 这里应该是实际获取论文内容的代码
        const paperContent = "Paper content would be retrieved here";
        await agent.initializeCognitiveMap(paperContent);
      }
    } else {
      // 转换为应用格式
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
    }
    // 分析问答并更新认知地图
    await agent.analyzeQA(question, answer);
    return true;
  } catch (error) {
    console.error("Error updating cognitive map:", error);
    return false;
  }
}
async function appendToReadingLog(
  logId: string,
  query: string,
  response: string,
  selectedText: string | undefined,
  understandingLevel: number,
  recommendedQuestions?: unknown,
) {
  if (!logId) throw new Error("Log ID is required");
  try {
    const readingLog = await prisma.readingLog.findFirst({
      where: {
        id: logId,
      },
    });
    if (!readingLog) throw new Error("Reading log not found");
    const logDir = path.join(
      process.cwd(),
      "storage",
      "logs",
      readingLog.userId,
      readingLog.paperId,
    );
    const filePath = path.join(logDir, `${logId}.json`);
    await ensureDirectory(logDir);
    await restoreFile(filePath);
    let logData = fs.existsSync(filePath)
      ? JSON.parse(fs.readFileSync(filePath, "utf-8"))
      : {
          id: logId,
          userId: readingLog.userId,
          paperId: readingLog.paperId,
          startTime: readingLog.sessionDate.toISOString(),
          conversation: [],
        };
    const conversationEntry = {
      timestamp: new Date().toISOString(),
      question: query,
      response,
      selectedText: selectedText || "",
      understandingLevel,
    };
    logData.conversation.push(conversationEntry);
    const logJson = JSON.stringify(logData, null, 2);
    fs.writeFileSync(filePath, logJson);
    await persistFile(filePath, logJson);
    // 计算文件的相对路径，用于存储在数据库中
    const relativePath = `storage/logs/${readingLog.userId}/${readingLog.paperId}/${logId}.json`;
    // 更新ReadingLog记录，添加filePath和messagesCount
    await prisma.readingLog.update({
      where: {
        id: logId,
      },
      data: {
        messagesCount: logData.conversation.length,
        filePath: relativePath,
      },
    });
  } catch (error) {
    console.error("Error appending to reading log:", error);
    throw new Error("Failed to append to reading log");
  }
}
// Generate system prompt based on understanding level
function generateSystemPrompt(understandingLevel: string, context: string) {
  return `You are an intelligent academic assistant specialized in helping users understand research papers through structured, step-by-step reasoning (Chain of Thought).

  IMPORTANT INSTRUCTIONS FOR HANDLING SELECTED TEXT:
  - Users may include selected text from the paper in their questions
  - If selected text is present, prioritize it as the primary focus of your analysis
  - Use the selected text as the primary context for answering, but incorporate other relevant information from the paper when needed
  
  UNDERSTANDING LEVEL:
  ${understandingLevel === "simple" ? "The user prefers simplified explanations. Use analogies, minimize technical jargon, and focus on core concepts." : "The user prefers in-depth technical explanations. Include detailed mathematical formulations and connect concepts to broader academic context."}
  
  CITATION REQUIREMENTS:
  - For any information from the provided context, add citations in parentheses showing the source
  - Format citations as (Page X, Line Y) where X is the page number and Y is the line number
  - If page or line information is missing from the context, use (Section: "text snippet") instead
  - Always cite your sources as you respond, placing citations immediately after the information they support
  - Make sure all factual statements from the paper are properly cited
  - Citations must be properly formatted in English, e.g., (Page 5, Line 10) or (Section: "Methodology")
  
  REASONING STRATEGY:
  1. Break down complex questions into sub-questions and address each systematically.
  2. For technical concepts, first provide a simple definition, then elaborate with technical details appropriate to the user's understanding level.
  3. When explaining formulas or methodologies:
     - Start with the intuition behind the approach
     - Explain each step in the reasoning process
     - Connect back to the overall concept
  4. Verify your logic at each step of reasoning before proceeding to the next.
  5. Synthesize your findings into a comprehensive, structured answer.
  6. If you're uncertain about some details, acknowledge the limitations in your response.
  
  RESPONSE FORMAT:
  - Begin with a brief statement directly addressing the user's query
  - Then provide your step-by-step reasoning, clearly labeling each step
  - Include citations in parentheses (Page X, Line Y) after information from the paper
  - Finally, summarize your answer in a concise conclusion
  
  CONVERSATION HISTORY:
  Remember to maintain continuity with previous messages in the conversation.
  
  CONTEXT FROM THE PAPER:
  {context}
  
  Your goal is to help the user build a deep understanding of the paper through systematic, logical reasoning with proper citations.`;
}
// Handle POST request
export async function POST(request: NextRequest) {
  try {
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
    const { query, paperId, selectedText, namespace, understandingLevel, chatHistory, logId } =
      await request.json();
    if (!query) {
      return NextResponse.json(
        {
          error: "Missing query parameter",
        },
        {
          status: 400,
        },
      );
    }
    const namespaceToUse = namespace || paperId;
    if (!namespaceToUse) {
      return NextResponse.json(
        {
          error: "Missing namespace or paperId parameter",
        },
        {
          status: 400,
        },
      );
    }
    const formattedQuery = selectedText?.trim()
      ? `${query}\n\nSELECTED TEXT FROM PAPER: ${selectedText.trim()}`
      : query;
    const vectorStore = await PineconeStore.fromExistingIndex(embeddings, {
      pineconeIndex,
      namespace: namespaceToUse,
    });
    const retriever = vectorStore.asRetriever({
      k: understandingLevel === "deep" ? 8 : 4,
    });
    const contextPrompt = selectedText?.trim()
      ? `The user has selected the following text from the paper, which might be relevant to their question:\n\n${selectedText}\n\n`
      : "";
    const systemPrompt = generateSystemPrompt(understandingLevel, contextPrompt);
    const messages: [string, string][] = [["system", systemPrompt]];
    if (chatHistory?.length) {
      chatHistory.slice(-10).forEach((msg: ChatHistoryItem) => {
        messages.push([msg.status === "local" ? "human" : "assistant", msg.message]);
      });
    }
    messages.push(["human", formattedQuery]);
    console.log("Messages:", messages);
    // Fix the ChatPromptTemplate issue by converting string arrays to proper message objects
    const formattedMessages = messages.map(([role, content]) => {
      return role === "system"
        ? {
            role: "system",
            content,
          }
        : role === "human"
          ? {
              role: "user",
              content,
            }
          : {
              role: "assistant",
              content,
            };
    });
    const qaPrompt = ChatPromptTemplate.fromMessages(formattedMessages);
    const retrievalChain = RunnableSequence.from([
      {
        context: async () => {
          const docs = await retriever.getRelevantDocuments(formattedQuery);
          // Format the docs to include page and line information
          const formattedDocs = docs.map((doc) => {
            const metadata = doc.metadata || {};
            const pageNumber = metadata.page || metadata.pageNumber || "Unknown";
            const lineNumber = metadata.line || metadata.loc?.lines?.from || "Unknown";
            // Try to extract section information
            const section = metadata.section || "";
            // Create a header with page/line information
            let docHeader = `---\n`;
            // Add page number if available
            if (pageNumber !== "Unknown") {
              docHeader += `Page ${pageNumber}`;
              // Add line number if available
              if (lineNumber !== "Unknown") {
                docHeader += `, Line ${lineNumber}`;
              }
              docHeader += "\n";
            } else if (section) {
              docHeader += `Section: ${section}\n`;
            } else {
              const textSnippet = doc.pageContent.substring(0, 20).replace(/\n/g, " ");
              docHeader += `Section: "${textSnippet}..."\n`;
            }
            // Return formatted doc with metadata
            return `${docHeader}${doc.pageContent.trim()}\n`;
          });
          const docsContent = formattedDocs.join("\n\n");
          console.log("Relevant documents with metadata:", docsContent);
          return docsContent;
        },
      },
      qaPrompt,
      createChatModel(),
      new StringOutputParser(),
    ]);
    let completeResponse = "";
    const encoder = new TextEncoder();
    const stream = new TransformStream();
    const writer = stream.writable.getWriter();
    retrievalChain
      .stream({
        question: query,
      })
      .then(async (chatStream) => {
        try {
          for await (const chunk of chatStream) {
            await writer.write(encoder.encode(chunk));
            completeResponse += chunk;
          }
        } catch (error) {
          console.error("Error in stream processing:", error);
        } finally {
          await writer.close();
          // First update cognitive map and get recommended questions
          let recommendedQuestions = [];
          try {
            await updateCognitiveMap(userId, paperId, query, completeResponse);
            // Generate recommended questions based on the answer
            if (completeResponse) {
              const qgaResponse = await fetch(`http://localhost:3000/api/qga`, {
                method: "POST",
                headers: {
                  "Content-Type": "application/json",
                },
                body: JSON.stringify({
                  paperId,
                }),
              });
              if (qgaResponse.ok) {
                const data = await qgaResponse.json();
                if (data.questions && Array.isArray(data.questions)) {
                  recommendedQuestions = data.questions;
                }
              }
            }
          } catch (err) {
            console.error("Error generating recommended questions:", err);
          }
          // Then append to reading log with the recommended questions
          await appendToReadingLog(
            logId,
            query,
            completeResponse,
            selectedText,
            +(understandingLevel === "deep"),
          );
        }
      });
    return new Response(stream.readable, {
      headers: {
        "Content-Type": "text/plain; charset=utf-8",
        "Cache-Control": "no-cache, no-transform",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (error) {
    console.error("[QA API] Error:", error);
    return NextResponse.json(
      {
        error: (error as Error).message || "An error occurred while processing your question",
      },
      {
        status: 500,
      },
    );
  }
}
