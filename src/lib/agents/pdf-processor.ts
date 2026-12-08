import { ensureLocalUpload } from "@/lib/persistent-files";
import { PDFLoader } from "@langchain/community/document_loaders/fs/pdf";
import { RecursiveCharacterTextSplitter } from "langchain/text_splitter";
import { PineconeStore } from "@langchain/pinecone";
import { Document } from "langchain/document";
import prisma from "@/lib/prisma";
import { calculateContentHash, pineconeIndex, embeddings } from "../ai/ai-config";
/**
 * PDF处理与向量存储模块
 *
 * 本模块负责处理上传的PDF论文，将其拆分为文本块并转换为向量表示
 * 支持内容去重和批量处理，优化存储效率和向量化性能
 */ /**
 * 处理PDF文件并存储其向量表示
 *
 * 加载PDF文件，分割为适当大小的文本块，转换为向量并存储到Pinecone
 * 通过内容哈希检测重复论文，避免重复向量化处理
 *
 * @param filePath PDF文件的相对路径
 * @param paperId 论文ID，用作向量存储的命名空间
 * @returns 处理结果对象，包含成功状态和消息
 */ export async function processPdfAndStoreVectors(filePath: string, paperId: string) {
  try {
    // 加载PDF文件
    const loader = new PDFLoader(await ensureLocalUpload(filePath));
    const rawDocs = await loader.load();
    // 将PDF内容分割为适当大小的文本块
    const textSplitter = new RecursiveCharacterTextSplitter({
      chunkSize: 1000,
      chunkOverlap: 200,
    });
    const docs = await textSplitter.splitDocuments(rawDocs);
    // 计算完整内容的哈希值，用于检测重复
    const fullContent = docs.map((doc) => doc.pageContent).join("\n");
    const contentHash = calculateContentHash(fullContent);
    // 检查是否存在相同内容的论文
    const existingMapping = await prisma.paper.findFirst({
      where: {
        contentHash,
      },
    });
    // 如果找到相同内容的论文，直接链接到已有向量
    if (existingMapping) {
      await prisma.paper.update({
        where: {
          id: paperId,
        },
        data: {
          contentHash,
          isVectorized: true,
          vectorizedAt: new Date(),
          namespace: existingMapping.namespace,
        },
      });
      return {
        success: true,
        message: "Paper linked to existing vectors successfully",
      };
    }
    // 如果不存在相同内容，继续进行向量化处理
    // 为每个文本块添加元数据
    const docsWithMetadata = docs.map((doc) => {
      return new Document({
        pageContent: doc.pageContent,
        metadata: {
          ...doc.metadata,
          paperId: paperId,
        },
      });
    });
    // 创建Pinecone向量存储连接
    const vectorStore = await PineconeStore.fromExistingIndex(embeddings, {
      pineconeIndex,
      namespace: paperId,
    });
    // 将文档分批处理，每批次最多处理20个文档，避免请求过大
    const batchSize = 20;
    const totalBatches = Math.ceil(docsWithMetadata.length / batchSize);
    for (let i = 0; i < totalBatches; i++) {
      const start = i * batchSize;
      const end = Math.min(start + batchSize, docsWithMetadata.length);
      const batch = docsWithMetadata.slice(start, end);
      // 为每个批次的文档创建唯一ID
      const ids = batch.map((_, idx) => `${paperId}-${start + idx}`);
      // 将当前批次的文档添加到向量存储
      await vectorStore.addDocuments(batch, {
        ids,
      });
      // 添加延迟，避免API请求过于频繁而被限制
      if (i < totalBatches - 1) {
        const delay = 500; // 500毫秒延迟
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }
    // 更新数据库中论文的向量化状态
    await prisma.paper.update({
      where: {
        id: paperId,
      },
      data: {
        isVectorized: true,
        vectorizedAt: new Date(),
        contentHash,
        namespace: paperId,
      },
    });
    return {
      success: true,
      message: "PDF processed and vectors stored successfully",
    };
  } catch (error) {
    console.error("Error processing PDF:", error);
    return {
      success: false,
      message: "Failed to process PDF",
      error: error instanceof Error ? error.message : String(error),
    };
  }
}
