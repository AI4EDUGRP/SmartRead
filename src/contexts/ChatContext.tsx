"use client";

/**
 * 聊天上下文模块
 * 该模块提供了管理论文聊天功能的React上下文
 * 包括消息发送、编辑、向量化和问题推荐等功能
 */
import React, {
  createContext,
  useContext,
  useReducer,
  useEffect,
  useCallback,
  useRef,
} from "react";
import { message } from "antd";
import { useSessionManager } from "./SessionManagerContext";
import { useReading } from "./ReadingContext";
import {
  generateQuestions,
  sendChatMessage,
  saveSession,
  vectorizePaper,
  loadSession,
  getDefaultQuestions,
} from "@/lib/chat-api-services";
import type { ChatAction, ChatMessage, ChatState, UnderstandingLevel } from "@/types/chat";
import type { RecommendedQuestion } from "@/types/cognitive-map";

export interface ChatContextValue {
  state: ChatState;
  sendMessage: (questionText: string) => Promise<void>;
  editMessage: (index: number) => void;
  saveEditedMessage: () => Promise<void>;
  cancelEditing: () => void;
  regenerateMessage: (index: number) => Promise<void>;
  cancelGeneration: () => void;
  setInputValue: (value: string) => void;
  setUnderstandingLevel: (level: UnderstandingLevel) => void;
  setAppending: (value: boolean) => void;
  processVector: () => Promise<void>;
  handleSelectedText: (text: string) => void;
  clearSelectedText: () => void;
  selectRecommendedQuestion: (question: string) => void;
  cancelQuestionLoading: () => void;
}

interface ChatProviderProps {
  children: React.ReactNode;
  paperId: string;
  initialVectorized?: boolean;
  namespace?: string;
}
/**
 * 初始聊天状态
 */
const initialChatState: ChatState = {
  messages: [],
  isVectorized: false,
  isVectorizing: false,
  isProcessing: false,
  editingIndex: -1,
  inputValue: "",
  chatSessionId: null,
  understandingLevel: "simple",
  isAppending: false,
  recommendedQuestions: [],
  isLoadingQuestions: false,
};
/**
 * 聊天状态reducer函数
 * 处理所有聊天状态更新操作
 *
 * @param state - 当前状态
 * @param action - 动作对象
 * @returns 新的状态
 */
function chatReducer(state: ChatState, action: ChatAction): ChatState {
  switch (action.type) {
    case "SET_MESSAGES": {
      return {
        ...state,
        messages: [...action.payload],
      };
    }
    case "ADD_MESSAGES": {
      const newMessages = [...state.messages, ...action.payload];
      return {
        ...state,
        messages: newMessages,
      };
    }
    case "UPDATE_MESSAGE": {
      const { index, message } = action.payload;
      // 安全检查
      if (index < 0 || index >= state.messages.length) {
        console.error(`Invalid message index: ${index}, messages length: ${state.messages.length}`);
        return state;
      }
      // 创建消息的一个新副本
      const updatedMessage = {
        ...state.messages[index],
        ...message,
      };
      // 创建消息数组的新副本
      const newMessages = [...state.messages];
      newMessages[index] = updatedMessage;
      return {
        ...state,
        messages: newMessages,
      };
    }
    case "SET_VECTORIZED":
      return {
        ...state,
        isVectorized: action.payload,
      };
    case "SET_VECTORIZING":
      return {
        ...state,
        isVectorizing: action.payload,
      };
    case "SET_PROCESSING":
      return {
        ...state,
        isProcessing: action.payload,
      };
    case "SET_EDITING_INDEX":
      return {
        ...state,
        editingIndex: action.payload,
      };
    case "SET_INPUT_VALUE":
      return {
        ...state,
        inputValue: action.payload,
      };
    case "SET_CHAT_SESSION_ID":
      return {
        ...state,
        chatSessionId: action.payload,
      };
    case "SET_UNDERSTANDING_LEVEL":
      return {
        ...state,
        understandingLevel: action.payload,
      };
    case "SET_APPENDING":
      return {
        ...state,
        isAppending: action.payload,
      };
    case "SET_RECOMMENDED_QUESTIONS":
      return {
        ...state,
        recommendedQuestions: [...action.payload],
      };
    case "SET_LOADING_QUESTIONS":
      return {
        ...state,
        isLoadingQuestions: action.payload,
      };
    default:
      return state;
  }
}
// 创建聊天上下文
const ChatContext = createContext<ChatContextValue | undefined>(undefined);
/**
 * 聊天提供者组件
 * 为子组件提供聊天状态和操作方法
 *
 * @param children - 子组件
 * @param paperId - 论文ID
 * @param initialVectorized - 初始向量化状态
 * @param namespace - 命名空间
 * @returns 包含聊天上下文的提供者组件
 */
export function ChatProvider({
  children,
  paperId,
  initialVectorized = false,
  namespace,
}: ChatProviderProps) {
  // 添加日志，记录传入的paperId
  console.log(`ChatProvider: 初始化 paperId=${paperId}, namespace=${namespace}`);
  const [state, dispatch] = useReducer(chatReducer, {
    ...initialChatState,
    isVectorized: initialVectorized,
  });
  // 使用ref跟踪最新状态，避免闭包问题
  const stateRef = useRef(state);
  useEffect(() => {
    stateRef.current = state;
  }, [state]);
  // 获取当前最新状态的函数
  const getCurrentState = useCallback(() => stateRef.current, []);
  // 引用
  const inputRef = useRef<HTMLTextAreaElement | null>(null);
  const abortControllerRef = useRef<AbortController | null>(null);
  const latestMessageIdRef = useRef<string | null>(null);
  // 集成其他contexts
  const sessionManager = useSessionManager();
  const {
    state: readingState,
    selectText: setReadingSelectedText,
    clearSelectedText: clearReadingSelectedText,
  } = useReading();
  const { readingLogId } = readingState;
  // 在 ChatProvider 组件中，添加一个 hasLoadedFromAnySource 引用
  const hasLoadedFromAnySourceRef = useRef(false);
  /**
   * 添加初始欢迎消息
   * 当聊天首次加载时显示的欢迎消息
   */
  const addInitialWelcomeMessages = useCallback(() => {
    const initialMessages: ChatMessage[] = [
      {
        id: "welcome_1",
        message:
          "Hello! I can help you understand this paper. What would you like to know? You can select your preferred understanding level from the dropdown menu next to the input box.",
        status: "remote",
        avatar: "/chatbot.svg",
        role: "ai",
      },
    ];
    if (state.isVectorized) {
      initialMessages.push({
        id: "welcome_2",
        message: "The paper has been processed. I can now answer your questions about it!",
        status: "remote",
        avatar: "/chatbot.svg",
        role: "ai",
      });
    }
    dispatch({
      type: "SET_MESSAGES",
      payload: initialMessages,
    });
    // 设置默认推荐问题
    const defaultQuestions: RecommendedQuestion[] = [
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
    dispatch({
      type: "SET_RECOMMENDED_QUESTIONS",
      payload: defaultQuestions,
    });
  }, [state.isVectorized]);
  // 保存状态到SessionStorage
  const saveToSessionStorage = useCallback(() => {
    // Read the latest state: sendMessage calls this after awaits, when its captured copy is stale.
    const state = getCurrentState();
    if (!paperId || !sessionManager) return;
    try {
      // 保存用户偏好
      sessionManager.save("understanding_level", state.understandingLevel);
      sessionManager.save("is_appending", state.isAppending.toString());
      // 确保不存储loading状态的消息
      const messagesForStorage = state.messages.map((msg) => {
        // 只有当消息没有内容时才替换为错误信息
        const messageText =
          msg.status === "loading" && !msg.message
            ? "Response was interrupted. You may need to regenerate this message."
            : msg.message;
        // 处理推荐问题 - 确保每条AI消息都有推荐问题
        let recommendedQuestions = msg.recommendedQuestions || [];
        // 创建处理后的消息对象
        const processedMsg: ChatMessage = {
          ...msg,
          // 保持原有状态，除非是空的loading消息
          status: msg.status === "loading" && !msg.message ? "remote" : msg.status,
          message: messageText,
          // 确保推荐问题字段存在
          recommendedQuestions: recommendedQuestions,
        };
        return processedMsg;
      });
      // 创建会话数据
      const sessionData = {
        messages: messagesForStorage,
        timestamp: new Date().toISOString(),
        chatSessionId: state.chatSessionId,
        // 全局推荐问题 - 用于UI显示
        recommendedQuestions: state.recommendedQuestions,
      };
      // 保存到sessionStorage
      sessionManager.save("chat_messages", JSON.stringify(sessionData));
    } catch (error) {
      console.error("Error saving to sessionStorage:", error);
    }
  }, [
    paperId,
    sessionManager,
    state.messages,
    state.chatSessionId,
    state.recommendedQuestions,
    state.understandingLevel,
    state.isAppending,
  ]);
  // 同步到服务器
  const syncToServer = useCallback(async () => {
    // Latest state, for the same reason as saveToSessionStorage: a stale copy would overwrite
    // the saved chat with an older message list.
    const state = getCurrentState();
    if (!paperId || state.messages.length === 0) return;
    try {
      // 确保不存储loading状态的消息
      const messagesForServer = state.messages.map((msg) => {
        // 处理loading状态和空消息
        const processedMessage: ChatMessage = {
          ...msg,
          status: msg.status === "loading" ? "remote" : msg.status,
          message:
            msg.status === "loading" && !msg.message
              ? "Response was interrupted. You may need to regenerate this message."
              : msg.message,
        };
        // 确保每条AI消息都包含推荐问题
        if (processedMessage.role === "ai" && !processedMessage.recommendedQuestions) {
          processedMessage.recommendedQuestions = [];
        }
        return processedMessage;
      });
      // 构建聊天会话数据
      const sessionData = {
        paperId,
        messages: messagesForServer,
        chatSessionId: state.chatSessionId,
        userPreferences: {
          selectedText: readingState.selectedText,
          understandingLevel: state.understandingLevel,
          isAppending: state.isAppending,
        },
        // 保留全局推荐问题，但确保每条AI消息都有自己的推荐问题
        recommendedQuestions: state.recommendedQuestions,
        readingLogId: readingLogId || undefined,
      };
      const result = await saveSession(sessionData);
      if (result.chatSessionId) {
        // 更新会话ID
        dispatch({
          type: "SET_CHAT_SESSION_ID",
          payload: result.chatSessionId,
        });
        // 确保后端的更新也同步到sessionStorage
        await new Promise<void>((resolve) => {
          setTimeout(() => {
            saveToSessionStorage();
            resolve();
          }, 0);
        });
      }
    } catch (error) {
      console.error("Error syncing chat data:", error);
    }
  }, [
    paperId,
    state.messages,
    state.chatSessionId,
    state.recommendedQuestions,
    state.understandingLevel,
    state.isAppending,
    readingState.selectedText,
    readingLogId,
    saveToSessionStorage,
  ]);
  // 新增函数：保存并同步
  const saveAndSync = useCallback(async () => {
    // 先保存到sessionStorage
    saveToSessionStorage();
    // 然后同步到服务器（延迟执行，确保不阻塞UI）
    setTimeout(() => {
      syncToServer();
    }, 0);
  }, [saveToSessionStorage, syncToServer]);
  // 修改初始化逻辑
  // 初始化 - 加载聊天会话
  useEffect(() => {
    if (!paperId || hasLoadedFromAnySourceRef.current) {
      if (!paperId) {
        console.warn("ChatProvider: No paperId provided, cannot load chat data");
      }
      return;
    }
    console.log(`ChatProvider: Loading chat data for paperId=${paperId}`);
    /**
     * 加载聊天数据
     * 按以下顺序尝试加载聊天数据：
     * 1. 从会话存储(sessionStorage)加载
     * 2. 从服务器加载
     * 3. 如果都失败，则创建带有欢迎消息的新会话
     */
    const loadChatData = async () => {
      // 1. 首先尝试从 sessionStorage 加载
      const storedMessages = sessionManager.get("chat_messages");
      if (storedMessages) {
        try {
          console.log("ChatProvider: Found stored messages in sessionStorage");
          const parsedData = JSON.parse(storedMessages);
          if (parsedData.chatSessionId) {
            console.log(`ChatProvider: Setting chatSessionId=${parsedData.chatSessionId}`);
            dispatch({
              type: "SET_CHAT_SESSION_ID",
              payload: parsedData.chatSessionId,
            });
          }
          if (parsedData.messages && parsedData.messages.length > 0) {
            // 确保所有消息都不是loading状态
            const cleanedMessages = parsedData.messages.map((msg: ChatMessage) => ({
              ...msg,
              // 如果消息是loading状态，将其转换为remote状态
              status: msg.status === "loading" ? "remote" : msg.status,
              // 如果是空消息，添加一个提示
              message:
                msg.status === "loading" && !msg.message
                  ? "Response was interrupted. You may need to regenerate this message."
                  : msg.message,
              // 确保保留每条消息的推荐问题
              recommendedQuestions: msg.recommendedQuestions || [],
            }));
            dispatch({
              type: "SET_MESSAGES",
              payload: cleanedMessages,
            });
            if (parsedData.recommendedQuestions && parsedData.recommendedQuestions.length > 0) {
              dispatch({
                type: "SET_RECOMMENDED_QUESTIONS",
                payload: parsedData.recommendedQuestions,
              });
            }
            hasLoadedFromAnySourceRef.current = true;
            return; // 成功从 sessionStorage 加载，终止后续加载过程
          }
        } catch (error) {
          console.error("从sessionStorage解析聊天消息时出错:", error);
          // 如果解析失败，继续尝试从服务器加载
        }
      }
      // 2. 如果 sessionStorage 没有可用数据，尝试从服务器加载
      try {
        const serverSession = await loadSession(paperId);
        if (serverSession.exists && serverSession.messages.length > 0) {
          // 设置会话ID
          if (serverSession.chatSessionId) {
            dispatch({
              type: "SET_CHAT_SESSION_ID",
              payload: serverSession.chatSessionId,
            });
          }
          // 设置消息
          const cleanedMessages = serverSession.messages.map((msg) => ({
            ...msg,
            status: msg.status === "loading" ? "remote" : msg.status,
            // 确保保留每条消息的推荐问题
            recommendedQuestions: msg.recommendedQuestions || [],
          }));
          dispatch({
            type: "SET_MESSAGES",
            payload: cleanedMessages,
          });
          // 设置推荐问题
          if (serverSession.recommendedQuestions && serverSession.recommendedQuestions.length > 0) {
            dispatch({
              type: "SET_RECOMMENDED_QUESTIONS",
              payload: serverSession.recommendedQuestions,
            });
          }
          // 设置用户偏好
          if (serverSession.userPreferences) {
            if (serverSession.userPreferences.understandingLevel) {
              dispatch({
                type: "SET_UNDERSTANDING_LEVEL",
                payload: serverSession.userPreferences.understandingLevel,
              });
            }
            if (typeof serverSession.userPreferences.isAppending === "boolean") {
              dispatch({
                type: "SET_APPENDING",
                payload: serverSession.userPreferences.isAppending,
              });
            }
          }
          hasLoadedFromAnySourceRef.current = true;
          // 同步到 sessionStorage
          saveAndSync();
          return; // 成功从服务器加载，终止后续加载过程
        }
      } catch (error) {
        console.error("从服务器加载聊天会话时出错:", error);
        // 如果从服务器加载失败，继续到下一步
      }
      // 3. 如果前两种方式都失败，使用初始欢迎消息
      addInitialWelcomeMessages();
      hasLoadedFromAnySourceRef.current = true;
    };
    // 启动加载过程
    loadChatData();
  }, [paperId, sessionManager, addInitialWelcomeMessages, saveAndSync]);
  // 加载用户偏好设置，只有不是从服务器加载会话时才从 sessionStorage 加载
  useEffect(() => {
    if (!paperId || hasLoadedFromAnySourceRef.current) return;
    // 加载用户偏好设置
    const storedLevel = sessionManager.get("understanding_level");
    if (storedLevel) {
      dispatch({
        type: "SET_UNDERSTANDING_LEVEL",
        payload: storedLevel === "deep" ? "deep" : "simple",
      });
    }
    const storedAppending = sessionManager.get("is_appending");
    if (storedAppending) {
      dispatch({
        type: "SET_APPENDING",
        payload: storedAppending === "true",
      });
    }
  }, [paperId, sessionManager]);
  // 聊天状态更新时保存
  useEffect(() => {
    // While a reply streams, every chunk changes messages: keep those local and save to the
    // server once the reply has finished (beforeunload still covers a mid-stream close).
    if (state.messages.some((msg) => msg.status === "loading")) saveToSessionStorage();
    else saveAndSync();
  }, [
    state.messages,
    state.chatSessionId,
    state.recommendedQuestions,
    saveAndSync,
    saveToSessionStorage,
  ]);
  // 用户偏好更新时保存
  useEffect(() => {
    if (paperId && sessionManager) {
      sessionManager.save("understanding_level", state.understandingLevel);
      sessionManager.save("is_appending", state.isAppending.toString());
    }
  }, [paperId, sessionManager, state.understandingLevel, state.isAppending]);
  // 页面卸载前同步
  useEffect(() => {
    /**
     * 页面卸载前处理函数
     * 在用户离开页面前保存聊天数据到服务器
     */
    const handleBeforeUnload = () => {
      if (paperId && state.messages.length > 0) {
        // 保存到sessionStorage
        saveToSessionStorage();
        // 处理消息，确保每条AI消息都包含推荐问题
        const processedMessages = state.messages.map((msg) => {
          const processedMsg: ChatMessage = {
            ...msg,
            status: msg.status === "loading" ? "remote" : msg.status,
            message:
              msg.status === "loading" && !msg.message ? "Response was interrupted." : msg.message,
          };
          // 确保每条AI消息都有推荐问题字段
          if (processedMsg.role === "ai" && !processedMsg.recommendedQuestions) {
            processedMsg.recommendedQuestions = [];
          }
          return processedMsg;
        });
        // 使用 sendBeacon API 确保数据在页面卸载前发送
        navigator.sendBeacon(
          "/api/chat-sessions",
          JSON.stringify({
            paperId,
            messages: processedMessages,
            userPreferences: {
              selectedText: readingState.selectedText,
              understandingLevel: state.understandingLevel,
              isAppending: state.isAppending,
            },
            recommendedQuestions: state.recommendedQuestions,
            readingLogId,
          }),
        );
      }
    };
    window.addEventListener("beforeunload", handleBeforeUnload);
    return () => window.removeEventListener("beforeunload", handleBeforeUnload);
  }, [
    paperId,
    state.messages,
    state.chatSessionId,
    state.recommendedQuestions,
    state.understandingLevel,
    state.isAppending,
    readingState.selectedText,
    readingLogId,
    saveToSessionStorage,
  ]);
  /**
   * 处理论文向量化
   * 将论文内容向量化以支持语义搜索和问答功能
   */
  const processVector = useCallback(async () => {
    if (!paperId) return;
    dispatch({
      type: "SET_VECTORIZING",
      payload: true,
    });
    try {
      // 从 URL 参数中获取文件路径
      const urlParams = new URLSearchParams(window.location.search);
      const filePath = urlParams.get("filePath");
      if (!filePath) {
        throw new Error("URL中未找到文件路径");
      }
      const result = await vectorizePaper(paperId, filePath, state.isVectorized);
      dispatch({
        type: "SET_VECTORIZED",
        payload: result.vectorsExist,
      });
      if (result.vectorsExist) {
        message.success("Paper has been processed. You can start asking questions.");
        // 添加初始欢迎消息
        addInitialWelcomeMessages();
      } else {
        message.error("Failed to process paper");
      }
    } catch (error) {
      console.error("向量化论文时出错:", error);
      message.error("处理论文失败: " + (error instanceof Error ? error.message : "未知错误"));
    } finally {
      dispatch({
        type: "SET_VECTORIZING",
        payload: false,
      });
    }
  }, [paperId, state.isVectorized, addInitialWelcomeMessages]);
  // 发送消息
  const sendMessage = useCallback(
    async (questionText: string) => {
      const currentState = getCurrentState();
      // 验证paperId是否有效
      if (!paperId) {
        console.error("sendMessage: No paperId available. Cannot send message.");
        message.error("Cannot send message: Paper ID is missing");
        return;
      }
      console.log(
        `sendMessage: Sending message with paperId=${paperId}, isVectorized=${currentState.isVectorized}`,
      );
      if (!questionText.trim() || !currentState.isVectorized || currentState.isProcessing) {
        if (!questionText.trim()) {
          console.warn("sendMessage: Empty message. Not sending.");
        }
        if (!currentState.isVectorized) {
          console.warn("sendMessage: Paper not vectorized. Cannot send message.");
          message.warning("Paper needs to be processed before sending messages");
        }
        return;
      }
      // 防止重复提交
      dispatch({
        type: "SET_PROCESSING",
        payload: true,
      });
      // 如果当前是追加模式且有选中的文本，将选中的文本追加到消息中
      const finalQuestion =
        currentState.isAppending && readingState.selectedText
          ? `${questionText}\n\nSelected text: ${readingState.selectedText}`
          : questionText;
      // 生成唯一ID
      const userMsgId = `user_${Date.now()}`;
      const botMsgId = `ai_${Date.now() + 1}`; // 确保ID不同
      // 添加用户消息，带上当前的selectedText和understandingLevel
      const userMessage: ChatMessage = {
        id: userMsgId,
        message: finalQuestion,
        status: "local",
        avatar: "/user-avatar.jpg",
        selectedText: readingState.selectedText,
        understandingLevel: currentState.understandingLevel,
        role: "user",
      };
      // 准备AI消息
      const aiMessage: ChatMessage = {
        id: botMsgId,
        message: "",
        status: "loading",
        avatar: "/chatbot.svg",
        role: "ai",
      };
      // 使用Promise来确保状态更新完成
      await new Promise<void>((resolve) => {
        // 添加两条消息
        dispatch({
          type: "ADD_MESSAGES",
          payload: [userMessage, aiMessage],
        });
        // 确保React已经应用状态更新
        setTimeout(() => {
          // 在setState后获取最新状态，验证消息是否已添加
          const messagesAfterAdd = getCurrentState().messages;
          const botMessageAdded = messagesAfterAdd.some((msg) => msg.id === botMsgId);
          if (!botMessageAdded) {
            console.warn(
              "Bot message not found in state after adding! Will attempt to continue...",
            );
          }
          resolve();
        }, 0);
      });
      // 清空输入框
      dispatch({
        type: "SET_INPUT_VALUE",
        payload: "",
      });
      // 设置最新消息ID引用
      latestMessageIdRef.current = botMsgId;
      // 设置请求控制
      abortControllerRef.current = new AbortController();
      const signal = abortControllerRef.current.signal;
      try {
        // 准备聊天历史
        const chatHistoryToSend = getCurrentState()
          .messages.filter((msg) => msg.id !== botMsgId && msg.status !== "loading")
          .map((msg) => ({
            status: msg.status,
            message: msg.message,
          }));
        // 发送API请求
        const response = await sendChatMessage({
          paperId,
          query: finalQuestion,
          selectedText: readingState.selectedText,
          namespace: namespace || paperId,
          understandingLevel: currentState.understandingLevel,
          chatHistory: chatHistoryToSend,
          signal,
          readingLogId: readingLogId || undefined,
        });
        if (!response.ok) {
          throw new Error(`Server responded with status: ${response.status}`);
        }
        // 开始处理流式响应
        let responseText = "";
        const reader = response.body?.getReader();
        const decoder = new TextDecoder();
        if (!reader) {
          throw new Error("Could not get response reader");
        }
        let updateCounter = 0;
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) {
              break;
            }
            const chunk = decoder.decode(value, {
              stream: true,
            });
            responseText += chunk;
            updateCounter++;
            // 获取当前最新状态
            const currentMessages = [...getCurrentState().messages];
            // 即时更新UI - 确保无论如何都更新
            const aiIndex = currentMessages.findIndex((msg) => msg.id === botMsgId);
            if (aiIndex !== -1) {
              // 使用独立dispatch并等待状态更新
              await new Promise((resolve) => {
                dispatch({
                  type: "UPDATE_MESSAGE",
                  payload: {
                    index: aiIndex,
                    message: {
                      message: responseText,
                      status: "loading",
                    },
                  },
                });
                // 确保React已经应用状态更新
                setTimeout(resolve, 0);
              });
            } else {
              console.error(
                "Could not find AI message to update. Current messages:",
                currentMessages.map((m) => `${m.id} (${m.role})`),
              );
              // 尝试通过角色查找
              const aiMessages = currentMessages.filter((m) => m.role === "ai");
              if (aiMessages.length > 0) {
                const lastAiMessage = aiMessages[aiMessages.length - 1];
                // 使用最后一条AI消息更新
                const lastAiIndex = currentMessages.findIndex((m) => m.id === lastAiMessage.id);
                if (lastAiIndex !== -1) {
                  await new Promise((resolve) => {
                    dispatch({
                      type: "UPDATE_MESSAGE",
                      payload: {
                        index: lastAiIndex,
                        message: {
                          message: responseText,
                          status: "loading",
                        },
                      },
                    });
                    setTimeout(resolve, 0);
                  });
                }
              } else {
                console.error("No AI messages found in state!");
              }
            }
          }
          // 完成流式处理后，更新最终状态
          // 获取最新状态
          const finalMessages = [...getCurrentState().messages];
          const aiIndex = finalMessages.findIndex((msg) => msg.id === botMsgId);
          if (aiIndex !== -1) {
            const finalMessage = signal.aborted
              ? responseText + "\n\n*Generation stopped by user.*"
              : responseText;
            await new Promise((resolve) => {
              dispatch({
                type: "UPDATE_MESSAGE",
                payload: {
                  index: aiIndex,
                  message: {
                    message: finalMessage,
                    status: "remote",
                  },
                },
              });
              setTimeout(resolve, 0);
            });
            // 重要改动：将处理状态设置为false，让用户可以继续发送消息
            dispatch({
              type: "SET_PROCESSING",
              payload: false,
            });
            // 完成后，生成推荐问题（异步进行，不阻塞用户操作）
            if (responseText) {
              dispatch({
                type: "SET_LOADING_QUESTIONS",
                payload: true,
              });
              try {
                // 为这条特定的AI回复生成推荐问题
                const questions = await generateQuestions(
                  paperId,
                  responseText,
                  readingLogId || undefined,
                );
                // 确保使用最新状态索引
                const updatedFinalMessages = [...getCurrentState().messages];
                const updatedAiIndex = updatedFinalMessages.findIndex((msg) => msg.id === botMsgId);
                if (updatedAiIndex !== -1) {
                  // 将推荐问题附加到AI消息 - 这确保了每条AI消息都有其生成的推荐问题
                  await new Promise((resolve) => {
                    dispatch({
                      type: "UPDATE_MESSAGE",
                      payload: {
                        index: updatedAiIndex,
                        message: {
                          recommendedQuestions: questions,
                        },
                      },
                    });
                    setTimeout(resolve, 0);
                  });
                  // 同时更新全局推荐问题 - 这些将显示在UI中供用户选择
                  dispatch({
                    type: "SET_RECOMMENDED_QUESTIONS",
                    payload: questions,
                  });
                  // 立即同步到sessionStorage，确保不会丢失数据
                  await new Promise<void>((resolve) => {
                    setTimeout(() => {
                      saveToSessionStorage();
                      resolve();
                    }, 0);
                  });
                  // 同步到服务器，记录这一轮对话及其生成的推荐问题
                  await saveAndSync();
                }
              } catch (error) {
                console.error("Error generating questions:", error);
              } finally {
                dispatch({
                  type: "SET_LOADING_QUESTIONS",
                  payload: false,
                });
              }
            }
          } else {
            console.error(
              "Could not find AI message to finalize in:",
              finalMessages.map((m) => `${m.id} (${m.role})`),
            );
            // 尝试通过角色查找
            const aiMessages = finalMessages.filter((m) => m.role === "ai");
            if (aiMessages.length > 0) {
              const lastAiMessage = aiMessages[aiMessages.length - 1];
              const lastAiIndex = finalMessages.findIndex((m) => m.id === lastAiMessage.id);
              if (lastAiIndex !== -1) {
                const finalMessage = signal.aborted
                  ? responseText + "\n\n*Generation stopped by user.*"
                  : responseText;
                await new Promise((resolve) => {
                  dispatch({
                    type: "UPDATE_MESSAGE",
                    payload: {
                      index: lastAiIndex,
                      message: {
                        message: finalMessage,
                        status: "remote",
                      },
                    },
                  });
                  setTimeout(resolve, 0);
                });
                // 设置处理状态为false，让用户可以继续发送消息
                dispatch({
                  type: "SET_PROCESSING",
                  payload: false,
                });
              }
            }
          }
        } catch (error) {
          if ((error as Error).name === "AbortError") {
            // 静默处理用户取消的情况
          } else {
            console.error("Error during regeneration stream:", error);
            throw error;
          }
        } finally {
          reader.releaseLock();
        }
        // 同步到服务器 - 确保在完成所有处理后进行
        await saveAndSync();
      } catch (error) {
        console.error("Error in chat message processing:", error);
        // 获取最新状态
        const errorMessages = [...getCurrentState().messages];
        // 发生错误时，找到消息并标记为错误
        const aiIndex = errorMessages.findIndex((msg) => msg.id === botMsgId);
        if (aiIndex !== -1) {
          const errorMessage =
            (error as Error).name === "AbortError"
              ? "Generation was cancelled."
              : `Sorry, there was an error: ${(error as Error).message || "Unknown error"}`;
          await new Promise((resolve) => {
            dispatch({
              type: "UPDATE_MESSAGE",
              payload: {
                index: aiIndex,
                message: {
                  message: errorMessage,
                  status: "remote",
                },
              },
            });
            setTimeout(resolve, 0);
          });
        } else {
          console.error("Could not find AI message to set error");
          // 尝试通过角色查找
          const aiMessages = errorMessages.filter((m) => m.role === "ai");
          if (aiMessages.length > 0) {
            const lastAiMessage = aiMessages[aiMessages.length - 1];
            const lastAiIndex = errorMessages.findIndex((m) => m.id === lastAiMessage.id);
            if (lastAiIndex !== -1) {
              const errorMessage =
                (error as Error).name === "AbortError"
                  ? "Generation was cancelled."
                  : `Sorry, there was an error: ${(error as Error).message || "Unknown error"}`;
              await new Promise((resolve) => {
                dispatch({
                  type: "UPDATE_MESSAGE",
                  payload: {
                    index: lastAiIndex,
                    message: {
                      message: errorMessage,
                      status: "remote",
                    },
                  },
                });
                setTimeout(resolve, 0);
              });
            }
          }
        }
        // 同步到服务器
        await saveAndSync();
      } finally {
        // 移除此处的状态设置，因为已经提前设置了
        // dispatch({ type: 'SET_PROCESSING', payload: false });
        abortControllerRef.current = null;
      }
    },
    [paperId, namespace, readingState.selectedText, readingLogId, saveAndSync, getCurrentState],
  );
  // 重新生成AI消息
  const regenerateMessage = useCallback(
    async (index: number) => {
      const currentState = getCurrentState();
      // 首先找到最近的用户问题
      let userQuestionIndex = -1;
      for (let i = index - 1; i >= 0; i--) {
        if (currentState.messages[i].status === "local") {
          userQuestionIndex = i;
          break;
        }
      }
      if (userQuestionIndex === -1) {
        message.error("Could not find the corresponding user message");
        return;
      }
      const userMessage = currentState.messages[userQuestionIndex];
      const userQuestion = userMessage.message;
      const selectedText = userMessage.selectedText || readingState.selectedText;
      const level = userMessage.understandingLevel || currentState.understandingLevel;
      // 检查是否是最新的AI回答
      const isLatest = index === currentState.messages.length - 1;
      if (!isLatest) {
        // 如果不是最新回答，则删除后续所有消息
        dispatch({
          type: "SET_MESSAGES",
          payload: currentState.messages.slice(0, index + 1),
        });
        // 将当前AI消息设为loading状态
        dispatch({
          type: "UPDATE_MESSAGE",
          payload: {
            index,
            message: {
              message: "",
              status: "loading",
            },
          },
        });
        message.info(
          "Subsequent messages have been removed because you regenerated an earlier response.",
        );
      } else {
        // 如果是最新回答，只需切换该AI消息为加载状态
        dispatch({
          type: "UPDATE_MESSAGE",
          payload: {
            index,
            message: {
              message: "",
              status: "loading",
            },
          },
        });
      }
      // 设置处理中状态
      dispatch({
        type: "SET_PROCESSING",
        payload: true,
      });
      // 记录当前消息ID
      const botMessageId = currentState.messages[index].id;
      latestMessageIdRef.current = botMessageId;
      // 设置请求控制
      abortControllerRef.current = new AbortController();
      const signal = abortControllerRef.current.signal;
      try {
        // 准备聊天历史，只包含到用户问题的历史
        const chatHistoryToSend = currentState.messages
          .slice(0, userQuestionIndex)
          .filter((msg) => msg.status !== "loading")
          .map((msg) => ({
            status: msg.status,
            message: msg.message,
          }));
        // 发送API请求
        const response = await sendChatMessage({
          paperId: paperId,
          query: userQuestion,
          selectedText: selectedText || "",
          namespace: namespace || paperId,
          understandingLevel: level,
          chatHistory: chatHistoryToSend,
          signal,
          readingLogId: readingLogId || undefined,
        });
        if (!response.ok) {
          throw new Error(`Server responded with status: ${response.status}`);
        }
        // 处理流式响应
        let responseText = "";
        const reader = response.body?.getReader();
        const decoder = new TextDecoder();
        if (!reader) {
          throw new Error("Could not get response reader");
        }
        let updateCounter = 0;
        try {
          while (true) {
            const { done, value } = await reader.read();
            if (done) break;
            const chunk = decoder.decode(value, {
              stream: true,
            });
            responseText += chunk;
            updateCounter++;
            // 获取最新状态和索引
            const updatedState = getCurrentState();
            const currentIndex = updatedState.messages.findIndex((msg) => msg.id === botMessageId);
            if (currentIndex !== -1) {
              await new Promise((resolve) => {
                dispatch({
                  type: "UPDATE_MESSAGE",
                  payload: {
                    index: currentIndex,
                    message: {
                      message: responseText,
                      status: "loading",
                    },
                  },
                });
                setTimeout(resolve, 0);
              });
            } else {
              console.error("Could not find message to update during regeneration");
            }
          }
          // 最终更新
          const finalState = getCurrentState();
          const finalIndex = finalState.messages.findIndex((msg) => msg.id === botMessageId);
          if (finalIndex !== -1) {
            const finalMessage = signal.aborted
              ? responseText + "\n\n*Generation stopped by user.*"
              : responseText;
            await new Promise((resolve) => {
              dispatch({
                type: "UPDATE_MESSAGE",
                payload: {
                  index: finalIndex,
                  message: {
                    message: finalMessage,
                    status: "remote",
                  },
                },
              });
              setTimeout(resolve, 0);
            });
            // 重要改动：立即设置处理状态为false，使用户可以继续提问
            dispatch({
              type: "SET_PROCESSING",
              payload: false,
            });
            // 生成推荐问题（异步进行，不阻塞用户操作）
            if (responseText) {
              dispatch({
                type: "SET_LOADING_QUESTIONS",
                payload: true,
              });
              try {
                // 为这条特定的AI回复生成推荐问题
                const questions = await generateQuestions(
                  paperId,
                  responseText,
                  readingLogId || undefined,
                );
                // 确保使用最新状态索引
                const updatedFinalState = getCurrentState();
                const updatedFinalIndex = updatedFinalState.messages.findIndex(
                  (msg) => msg.id === botMessageId,
                );
                if (updatedFinalIndex !== -1) {
                  // 将推荐问题附加到AI消息 - 这确保了每条AI消息都有其生成的推荐问题
                  await new Promise((resolve) => {
                    dispatch({
                      type: "UPDATE_MESSAGE",
                      payload: {
                        index: updatedFinalIndex,
                        message: {
                          recommendedQuestions: questions,
                        },
                      },
                    });
                    setTimeout(resolve, 0);
                  });
                  // 同时更新全局推荐问题 - 这些将显示在UI中供用户选择
                  dispatch({
                    type: "SET_RECOMMENDED_QUESTIONS",
                    payload: questions,
                  });
                  // 立即同步到sessionStorage，确保不会丢失数据
                  await new Promise<void>((resolve) => {
                    setTimeout(() => {
                      saveToSessionStorage();
                      resolve();
                    }, 0);
                  });
                  // 同步到服务器，记录这一轮对话及其生成的推荐问题
                  await saveAndSync();
                }
              } catch (error) {
                console.error("Error generating questions:", error);
              } finally {
                dispatch({
                  type: "SET_LOADING_QUESTIONS",
                  payload: false,
                });
              }
            }
          } else {
            console.error("Could not find message to update after regeneration");
          }
        } catch (error) {
          if ((error as Error).name === "AbortError") {
            // 静默处理用户取消的情况
          } else {
            console.error("Error during regeneration stream:", error);
            throw error;
          }
        } finally {
          reader.releaseLock();
        }
        // 同步到服务器
        await saveAndSync();
      } catch (error) {
        console.error("Error regenerating response:", error);
        const errorState = getCurrentState();
        const errorIndex = errorState.messages.findIndex((msg) => msg.id === botMessageId);
        if (errorIndex !== -1) {
          await new Promise((resolve) => {
            dispatch({
              type: "UPDATE_MESSAGE",
              payload: {
                index: errorIndex,
                message: {
                  message:
                    (error as Error).name === "AbortError"
                      ? "Generation was cancelled."
                      : `Sorry, there was an error: ${(error as Error).message || "Unknown error"}`,
                  status: "remote",
                },
              },
            });
            setTimeout(resolve, 0);
          });
        }
        // 同步到服务器
        await saveAndSync();
      } finally {
        // 移除此处的状态设置，因为已经提前设置了
        // dispatch({ type: 'SET_PROCESSING', payload: false });
        abortControllerRef.current = null;
      }
    },
    [paperId, namespace, readingState.selectedText, readingLogId, saveAndSync, getCurrentState],
  );
  // 处理选中文本
  const handleSelectedText = useCallback(
    (text: string) => {
      if (text) {
        setReadingSelectedText(text);
      }
    },
    [setReadingSelectedText],
  );
  // 清除选中文本
  const clearSelectedText = useCallback(() => {
    clearReadingSelectedText();
    message.info("Selected text cleared");
  }, [clearReadingSelectedText]);
  // 取消生成
  const cancelGeneration = useCallback(() => {
    if (abortControllerRef.current) {
      abortControllerRef.current.abort();
      // 更新UI状态
      const currentState = getCurrentState();
      const botMessage = currentState.messages.find((msg) => msg.id === latestMessageIdRef.current);
      if (botMessage) {
        const index = currentState.messages.indexOf(botMessage);
        dispatch({
          type: "UPDATE_MESSAGE",
          payload: {
            index,
            message: {
              status: "remote",
              message: botMessage.message + "\n\n*Generation stopped by user.*",
            },
          },
        });
      } else {
        console.error("Could not find message to cancel for ID:", latestMessageIdRef.current);
      }
      dispatch({
        type: "SET_PROCESSING",
        payload: false,
      });
      // 同步到服务器
      saveAndSync();
    }
  }, [getCurrentState, saveAndSync]);
  // 开始编辑消息
  const editMessage = useCallback(
    (index: number) => {
      const messageToEdit = state.messages[index];
      if (messageToEdit.status !== "local") {
        message.error("Only user messages can be edited");
        return;
      }
      // 检查是否是最新的用户消息
      const isLatest =
        index ===
        state.messages.findIndex(
          (msg, i) => msg.status === "local" && i === state.messages.length - 2,
        );
      // 如果不是最新消息，显示提示
      if (!isLatest) {
        message.info("Editing this message will reset all subsequent conversation when saved.", 3);
      }
      // 将消息内容设置到输入框 - 修复bug
      dispatch({
        type: "SET_INPUT_VALUE",
        payload: messageToEdit.message,
      });
      // 标记为编辑状态
      dispatch({
        type: "SET_EDITING_INDEX",
        payload: index,
      });
      dispatch({
        type: "UPDATE_MESSAGE",
        payload: {
          index,
          message: {
            isBeingEdited: true,
          },
        },
      });
      // 如果有选中的文本，应用到全局状态
      if (messageToEdit.selectedText) {
        handleSelectedText(messageToEdit.selectedText);
      }
      // 如果有理解级别，应用到全局状态
      if (messageToEdit.understandingLevel) {
        dispatch({
          type: "SET_UNDERSTANDING_LEVEL",
          payload: messageToEdit.understandingLevel,
        });
      }
      // 聚焦到输入框并将光标移动到文本末尾
      setTimeout(() => {
        if (inputRef.current) {
          inputRef.current.focus();
          // 将光标定位到文本末尾
          const textLength = messageToEdit.message.length;
          if (inputRef.current.setSelectionRange) {
            inputRef.current.setSelectionRange(textLength, textLength);
          }
        }
      }, 100);
    },
    [state.messages, handleSelectedText],
  );
  // 取消编辑
  const cancelEditing = useCallback(() => {
    if (state.editingIndex === -1) return;
    // 清除编辑状态
    dispatch({
      type: "UPDATE_MESSAGE",
      payload: {
        index: state.editingIndex,
        message: {
          isBeingEdited: false,
        },
      },
    });
    // 重置输入框和编辑状态
    dispatch({
      type: "SET_INPUT_VALUE",
      payload: "",
    });
    dispatch({
      type: "SET_EDITING_INDEX",
      payload: -1,
    });
    message.info("Edit cancelled", 2);
  }, [state.editingIndex]);
  // 保存编辑后的消息
  const saveEditedMessage = useCallback(async () => {
    if (state.editingIndex === -1) return;
    const editedMessage = state.inputValue;
    if (!editedMessage || editedMessage.trim() === "") {
      message.warning("Message cannot be empty");
      return;
    }
    // 检查是否是最新用户消息
    const isLatestUserMessage =
      state.editingIndex ===
      state.messages.findIndex(
        (msg, i) => msg.status === "local" && i === state.messages.length - 2,
      );
    // 更新用户消息
    dispatch({
      type: "UPDATE_MESSAGE",
      payload: {
        index: state.editingIndex,
        message: {
          message: editedMessage,
          isBeingEdited: false,
          selectedText: readingState.selectedText,
          understandingLevel: state.understandingLevel,
        },
      },
    });
    // 如果是最新消息，找到对应的AI回答
    if (isLatestUserMessage) {
      // 找到下一个AI回答索引
      const aiMessageIndex = state.editingIndex + 1;
      if (aiMessageIndex < state.messages.length) {
        // 将AI回答设为loading状态
        dispatch({
          type: "UPDATE_MESSAGE",
          payload: {
            index: aiMessageIndex,
            message: {
              message: "",
              status: "loading",
            },
          },
        });
        // 重置输入框和编辑状态
        dispatch({
          type: "SET_INPUT_VALUE",
          payload: "",
        });
        dispatch({
          type: "SET_EDITING_INDEX",
          payload: -1,
        });
        // 重新生成回答
        await regenerateMessage(aiMessageIndex);
      } else {
        // 没有找到AI回答，直接同步
        dispatch({
          type: "SET_INPUT_VALUE",
          payload: "",
        });
        dispatch({
          type: "SET_EDITING_INDEX",
          payload: -1,
        });
        await saveAndSync();
      }
    } else {
      // 如果不是最新消息，则只保留到当前消息的下一个AI回答
      let nextAiIndex = -1;
      for (let i = state.editingIndex + 1; i < state.messages.length; i++) {
        if (state.messages[i].status !== "local") {
          nextAiIndex = i;
          break;
        }
      }
      if (nextAiIndex !== -1) {
        // 删除所有后续消息
        const updatedMessages = [...state.messages.slice(0, nextAiIndex + 1)];
        // 将下一个AI回答设置为loading状态
        updatedMessages[nextAiIndex] = {
          ...updatedMessages[nextAiIndex],
          message: "",
          status: "loading",
        };
        dispatch({
          type: "SET_MESSAGES",
          payload: updatedMessages,
        });
        // 重置输入框和编辑状态
        dispatch({
          type: "SET_INPUT_VALUE",
          payload: "",
        });
        dispatch({
          type: "SET_EDITING_INDEX",
          payload: -1,
        });
        // 显示通知
        message.info("Subsequent messages have been removed due to this edit.");
        // 重新生成回答
        await regenerateMessage(nextAiIndex);
      } else {
        // 没有找到后续AI回答，只保留到当前消息
        dispatch({
          type: "SET_MESSAGES",
          payload: state.messages.slice(0, state.editingIndex + 1),
        });
        // 重置输入框和编辑状态
        dispatch({
          type: "SET_INPUT_VALUE",
          payload: "",
        });
        dispatch({
          type: "SET_EDITING_INDEX",
          payload: -1,
        });
        await saveAndSync();
      }
    }
  }, [
    state.editingIndex,
    state.messages,
    state.inputValue,
    state.understandingLevel,
    readingState.selectedText,
    regenerateMessage,
    saveAndSync,
  ]);
  // 选择推荐问题
  const selectRecommendedQuestion = useCallback((question: string) => {
    dispatch({
      type: "SET_INPUT_VALUE",
      payload: question,
    });
    // 聚焦到输入框并将光标移动到文本末尾
    setTimeout(() => {
      if (inputRef.current) {
        inputRef.current.focus();
        // 将光标定位到文本末尾
        const textLength = question.length;
        if (inputRef.current.setSelectionRange) {
          inputRef.current.setSelectionRange(textLength, textLength);
        }
      }
    }, 100);
  }, []);
  // 设置输入值
  const setInputValue = useCallback((value: string) => {
    dispatch({
      type: "SET_INPUT_VALUE",
      payload: value,
    });
  }, []);
  // 设置理解级别
  const setUnderstandingLevel = useCallback(
    (level: UnderstandingLevel) => {
      dispatch({
        type: "SET_UNDERSTANDING_LEVEL",
        payload: level,
      });
      if (paperId && sessionManager) {
        sessionManager.save("understanding_level", level);
      }
      message.success(`Understanding level changed to ${level === "simple" ? "Simple" : "Deep"}`);
    },
    [paperId, sessionManager],
  );
  // 设置追加模式
  const setAppending = useCallback(
    (value: boolean) => {
      dispatch({
        type: "SET_APPENDING",
        payload: value,
      });
      if (paperId && sessionManager) {
        sessionManager.save("is_appending", value.toString());
      }
      message.success(`Mode changed to ${value ? "Appending" : "Selection"}`);
    },
    [paperId, sessionManager],
  );
  // 取消推荐问题加载
  const cancelQuestionLoading = useCallback(() => {
    if (state.isLoadingQuestions) {
      dispatch({
        type: "SET_LOADING_QUESTIONS",
        payload: false,
      });
      // 如果没有推荐问题，设置默认问题
      if (state.recommendedQuestions.length === 0) {
        const defaultQuestions = getDefaultQuestions();
        dispatch({
          type: "SET_RECOMMENDED_QUESTIONS",
          payload: defaultQuestions,
        });
      }
      message.info("Recommendations loading cancelled");
    }
  }, [state.isLoadingQuestions, state.recommendedQuestions]);
  const contextValue: ChatContextValue = {
    state,
    sendMessage,
    editMessage,
    saveEditedMessage,
    cancelEditing,
    regenerateMessage,
    cancelGeneration,
    setInputValue,
    setUnderstandingLevel,
    setAppending,
    processVector,
    handleSelectedText,
    clearSelectedText,
    selectRecommendedQuestion,
    cancelQuestionLoading,
  };
  return <ChatContext.Provider value={contextValue}>{children}</ChatContext.Provider>;
}
/**
 * 聊天Hook
 * 用于在函数组件中获取聊天上下文，提供聊天状态和操作方法
 *
 * @returns 聊天上下文对象，包含状态和操作方法
 * @throws 如果在ChatProvider外部使用则抛出错误
 */
export function useChat() {
  const context = useContext(ChatContext);
  if (context === undefined) {
    throw new Error("useChat必须在ChatProvider内部使用");
  }
  return context;
}
