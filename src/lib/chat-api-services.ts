/**
 * 聊天API服务模块
 * 该模块提供了与后端聊天API交互的函数和类型定义
 * 包括消息发送、会话管理和问题生成等功能
 */ // 类型定义部分
import type { LoadedSession, SaveSessionParams, SendMessageParams } from "@/types/chat";
import type { RecommendedQuestion } from "@/types/cognitive-map";
/**
 * 发送消息参数接口
 * 定义发送聊天消息所需的参数结构
 */ /**
 * 发送聊天消息
 * 向后端API发送用户查询并获取回复
 *
 * @param params - 发送消息参数
 * @returns 响应对象
 */ export async function sendChatMessage(params: SendMessageParams) {
  const response = await fetch("/api/qa", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      paperId: params.paperId,
      query: params.query,
      selectedText: params.selectedText,
      namespace: params.namespace,
      understandingLevel: params.understandingLevel,
      chatHistory: params.chatHistory,
      logId: params.readingLogId,
    }),
    signal: params.signal,
  });
  if (!response.ok) {
    throw new Error(`获取回答失败: ${response.status}`);
  }
  return response;
}
/**
 * 生成推荐问题
 * 基于论文内容和先前回答生成相关问题
 *
 * @param paperId - 论文ID
 * @param answer - 先前的回答内容
 * @param readingLogId - 阅读日志ID
 * @returns 生成的问题数组
 */ export async function generateQuestions(
  paperId: string,
  answer: string,
  readingLogId?: string,
): Promise<RecommendedQuestion[]> {
  const response = await fetch("/api/qga", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      paperId,
      answer,
      readingLogId,
    }),
  });
  if (!response.ok) {
    throw new Error(`获取推荐问题失败: ${response.status}`);
  }
  const data = await response.json();
  // 如果没有结果则返回默认问题
  if (!data.questions || !Array.isArray(data.questions) || data.questions.length === 0) {
    return getDefaultQuestions();
  }
  return data.questions;
}
/**
 * 保存会话
 * 将当前聊天会话数据保存到服务器
 *
 * @param params - 保存会话参数
 * @returns 包含会话ID和成功状态的对象
 */ export async function saveSession(
  params: SaveSessionParams,
): Promise<{ chatSessionId?: string; success?: boolean }> {
  const response = await fetch("/api/chat-sessions", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify(params),
  });
  if (!response.ok) {
    throw new Error("同步聊天数据失败");
  }
  return await response.json();
}
/**
 * 向量化论文
 * 将论文内容转换为向量形式以便于语义搜索
 *
 * @param paperId - 论文ID
 * @param filePath - 文件路径
 * @param isVectorized - 是否已向量化
 * @returns 包含向量存在状态的对象
 */ export async function vectorizePaper(
  paperId: string,
  filePath: string,
  isVectorized: boolean,
): Promise<{ vectorsExist: boolean }> {
  const response = await fetch("/api/papers/vectorize", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      paperId,
      filePath,
      isVectorized,
    }),
  });
  if (!response.ok) {
    throw new Error("向量化论文失败");
  }
  return await response.json();
}
/**
 * 获取默认推荐问题
 * 当无法生成特定问题时提供的默认问题列表
 *
 * @returns 默认问题数组
 */ export function getDefaultQuestions(): RecommendedQuestion[] {
  return [
    {
      question: "What are the main findings of this paper?",
      type: "clarification",
      relatedTopics: ["research findings", "research results"],
      difficulty: 0.3,
      rationale: "Helps establish a basic understanding of the paper's outcomes.",
    },
    {
      question: "Could you explain the research methodology used in the paper?",
      type: "expansion",
      relatedTopics: ["research methods", "research design"],
      difficulty: 0.5,
      rationale: "Provides deeper insights into how the research was conducted.",
    },
    {
      question: "What are the limitations of this study?",
      type: "connection",
      relatedTopics: ["limitations", "future work"],
      difficulty: 0.7,
      rationale: "Encourages critical thinking about the boundaries of the research.",
    },
  ];
}
/**
 * 加载会话
 * 从服务器加载已保存的聊天会话
 *
 * @param paperId - 论文ID
 * @returns 包含会话数据的对象
 */ export async function loadSession(paperId: string): Promise<LoadedSession> {
  try {
    const response = await fetch(`/api/chat-sessions?paperId=${paperId}`);
    if (!response.ok) {
      // 如果服务器返回错误，返回一个空会话
      return {
        exists: false,
        messages: [],
      };
    }
    const data = await response.json();
    return {
      exists: true,
      messages: data.messages || [],
      chatSessionId: data.chatSessionId,
      userPreferences: data.userPreferences,
      recommendedQuestions: data.recommendedQuestions,
    };
  } catch (error) {
    console.error("从服务器加载聊天会话时出错:", error);
    return {
      exists: false,
      messages: [],
    };
  }
}
