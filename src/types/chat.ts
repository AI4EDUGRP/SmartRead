// Chat types shared by ChatContext, the Q&A UI and chat-api-services. Reconstructed from usage:
// the original type-only module never reached the build output.
import type { RecommendedQuestion } from "./cognitive-map";

/** local = the user's message, remote = a finished AI reply, loading = an AI reply still streaming */
export type MessageStatus = "local" | "remote" | "loading";
export type UnderstandingLevel = "simple" | "deep";

export interface ChatMessage {
  id: string;
  message: string;
  status: MessageStatus;
  role: "user" | "ai";
  avatar?: string;
  selectedText?: string | null;
  understandingLevel?: UnderstandingLevel;
  recommendedQuestions?: RecommendedQuestion[];
  isBeingEdited?: boolean;
}

/** What the Q&A API receives as conversation history. */
export interface ChatHistoryItem {
  status: MessageStatus;
  message: string;
}

export interface UserPreferences {
  selectedText?: string | null;
  understandingLevel?: UnderstandingLevel;
  isAppending?: boolean;
}

export interface ChatState {
  messages: ChatMessage[];
  isVectorized: boolean;
  isVectorizing: boolean;
  isProcessing: boolean;
  editingIndex: number;
  inputValue: string;
  chatSessionId: string | null;
  understandingLevel: UnderstandingLevel;
  isAppending: boolean;
  recommendedQuestions: RecommendedQuestion[];
  isLoadingQuestions: boolean;
}

export type ChatAction =
  | { type: "SET_MESSAGES"; payload: ChatMessage[] }
  | { type: "ADD_MESSAGES"; payload: ChatMessage[] }
  | { type: "UPDATE_MESSAGE"; payload: { index: number; message: Partial<ChatMessage> } }
  | { type: "SET_VECTORIZED"; payload: boolean }
  | { type: "SET_VECTORIZING"; payload: boolean }
  | { type: "SET_PROCESSING"; payload: boolean }
  | { type: "SET_EDITING_INDEX"; payload: number }
  | { type: "SET_INPUT_VALUE"; payload: string }
  | { type: "SET_CHAT_SESSION_ID"; payload: string | null }
  | { type: "SET_UNDERSTANDING_LEVEL"; payload: UnderstandingLevel }
  | { type: "SET_APPENDING"; payload: boolean }
  | { type: "SET_RECOMMENDED_QUESTIONS"; payload: RecommendedQuestion[] }
  | { type: "SET_LOADING_QUESTIONS"; payload: boolean };

/** 发送消息参数接口 */
export interface SendMessageParams {
  paperId: string;
  query: string;
  selectedText?: string | null;
  namespace: string;
  understandingLevel: UnderstandingLevel;
  chatHistory: ChatHistoryItem[];
  signal?: AbortSignal;
  readingLogId?: string;
}

/** 保存会话参数接口 */
export interface SaveSessionParams {
  paperId: string;
  messages: ChatMessage[];
  chatSessionId?: string | null;
  userPreferences?: UserPreferences;
  recommendedQuestions?: RecommendedQuestion[];
  readingLogId?: string;
}

export interface LoadedSession {
  exists: boolean;
  messages: ChatMessage[];
  chatSessionId?: string;
  userPreferences?: UserPreferences;
  recommendedQuestions?: RecommendedQuestion[];
}
