import { createHash } from "crypto";
import { Pinecone } from "@pinecone-database/pinecone";
import { ChatOpenAI, OpenAIEmbeddings } from "@langchain/openai";
/**
 * 计算文档内容的哈希值
 * @param content
 * @returns 哈希字符串
 */ export function calculateContentHash(content: string) {
  return createHash("sha256").update(content).digest("hex");
}
/**
 * 初始化 Pinecone 实例
 * @returns Pinecone
 */ function initPinecone() {
  return new Pinecone({
    apiKey: process.env.PINECONE_API_KEY!,
  });
}
// 初始化 Pinecone
const pinecone = initPinecone();
export const pineconeIndex = pinecone.Index(process.env.PINECONE_INDEX!);
/**
 * Asymmetric embedding models (e.g. NVIDIA nemotron) need `input_type` on every request:
 * "passage" when indexing documents, "query" when searching. Set EMBEDDING_INPUT_TYPE=off
 * for providers that reject the extra fields (SiliconFlow bge-m3, OpenAI).
 */
function embeddingFetch(inputType: "passage" | "query"): typeof fetch {
  return (url, init) => {
    if (
      process.env.EMBEDDING_INPUT_TYPE !== "off" &&
      typeof init?.body === "string" &&
      String(url).includes("/embeddings")
    ) {
      const body = { ...JSON.parse(init.body), input_type: inputType, truncate: "END" };
      // the body length changes, so a stale content-length would make the request hang
      const headers = new Headers(init.headers);
      headers.delete("content-length");
      init = { ...init, headers, body: JSON.stringify(body) };
    }
    return fetch(url, init);
  };
}

function createEmbeddings(inputType: "passage" | "query") {
  return new OpenAIEmbeddings({
    modelName: process.env.EMBEDDING_MODEL || "Pro/BAAI/bge-m3",
    openAIApiKey: process.env.SILICONFLOW_API_KEY,
    apiKey: process.env.SILICONFLOW_API_KEY,
    configuration: {
      baseURL: process.env.SILICONFLOW_BASE_URL,
      defaultHeaders: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.SILICONFLOW_API_KEY}`,
      },
      apiKey: process.env.SILICONFLOW_API_KEY,
      fetch: embeddingFetch(inputType),
    },
  });
}

// 获取 embeddings 实例: documents are embedded as passages, searches as queries
const queryEmbeddings = createEmbeddings("query");
export const embeddings = createEmbeddings("passage");
embeddings.embedQuery = (text: string) => queryEmbeddings.embedQuery(text);
/**
 * 创建聊天模型实例
 * @param streaming 是否启用流式响应
 * @returns ChatOpenAI实例
 *
 * Non-streaming calls are the agents' JSON work (topic extraction, assessment, question
 * generation); SILICONFLOW_MODEL_FAST lets them use a quicker model than the chat answers.
 */ export function createChatModel(streaming = true) {
  const model = streaming
    ? process.env.SILICONFLOW_MODEL_CHAT
    : process.env.SILICONFLOW_MODEL_FAST || process.env.SILICONFLOW_MODEL_CHAT;
  return new ChatOpenAI({
    model,
    modelName: model,
    temperature: 0.2,
    openAIApiKey: process.env.SILICONFLOW_API_KEY,
    apiKey: process.env.SILICONFLOW_API_KEY,
    streaming: streaming,
    configuration: {
      baseURL: process.env.SILICONFLOW_BASE_URL,
      defaultHeaders: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${process.env.SILICONFLOW_API_KEY}`,
      },
      apiKey: process.env.SILICONFLOW_API_KEY,
    },
  });
}
