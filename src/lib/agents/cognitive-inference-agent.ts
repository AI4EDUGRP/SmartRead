import prisma from "@/lib/prisma";
import { auth } from "@/auth";
import type { Prisma } from "@prisma/client";
import type {
  CognitiveMap,
  TopicEdge,
  TopicsAndRelations,
  TopicAssessmentResult,
} from "@/types/cognitive-map";

type DbCognitiveMap = Prisma.CognitiveMapGetPayload<{
  include: { topics: { include: { outgoingRelations: true; incomingRelations: true } } };
}>;
/**
 * 认知推理代理
 * Cognitive Inference Agent
 */ export class CognitiveInferenceAgent {
  private cognitiveMap: CognitiveMap | null;
  private paperId: string;
  private userId: string;

  constructor(paperId: string, userId: string) {
    this.cognitiveMap = null;
    this.paperId = paperId;
    this.userId = userId;
  }
  /**
   * 初始化认知地图 - 从论文内容中提取主题和关系
   */ async initializeCognitiveMap(paperContent: string): Promise<CognitiveMap> {
    try {
      // 检查数据中是否已有该用户对该论文的认知地图
      const existingMap = await prisma.cognitiveMap.findFirst({
        where: {
          paperId: this.paperId,
          userId: this.userId,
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
      if (existingMap) {
        // 如果存在，转换为应用格式
        const appMap = this.convertDbMapToAppFormat(existingMap);
        this.cognitiveMap = appMap;
        return appMap;
      }
      // 如果不存在，从论文内容提取主题
      const topicsAndRelations = await this.extractTopicsFromPaper(paperContent);
      // 创建新的认知地图并保存到数据库
      const newMap = await this.saveMapToDatabase(topicsAndRelations);
      this.cognitiveMap = newMap;
      return newMap;
    } catch (error) {
      console.error("Error initializing cognitive map:", error);
      throw new Error("Failed to initialize cognitive map");
    }
  }
  /**
   * 提取论文中的主题和关系(使用 AI 分析)
   */ async extractTopicsFromPaper(paperContent: string): Promise<TopicsAndRelations> {
    try {
      const session = await auth();
      if (!session?.user) {
        throw new Error("Unauthorized");
      }
      // 在服务器端环境中需要使用完整的 URL
      const baseUrl =
        typeof window === "undefined"
          ? "http://localhost:3000" // 服务器端
          : ""; // 客户端可以使用相对路径
      const url = `${baseUrl}/api/cia/topic-extraction`;
      // 使用 AI 服务提取主题
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.user.id}`,
        },
        body: JSON.stringify({
          paperContent,
          paperId: this.paperId,
        }),
      });
      if (!response.ok) {
        throw new Error("Failed to extract topics");
      }
      const data = await response.json();
      return {
        topics: data.topics,
        relations: data.relations,
      };
    } catch (error) {
      console.error("Error extracting topics:", error);
      throw error;
    }
  }
  /**
   * 将从数据库获取的格式转换为应用格式
   */ convertDbMapToAppFormat(dbMap: DbCognitiveMap): CognitiveMap {
    const nodes = dbMap.topics.map((topic) => ({
      id: topic.id,
      name: topic.name,
      description: topic.description,
      importance: topic.importance,
      masteryScore: topic.masteryScore,
    }));
    const edges: TopicEdge[] = [];
    // 处理所有主题关系
    dbMap.topics.forEach((topic) => {
      topic.outgoingRelations.forEach((relation) => {
        edges.push({
          source: topic.id,
          target: relation.targetTopicId,
          weight: relation.weight,
          type: relation.type,
        });
      });
    });
    return {
      nodes,
      edges,
      paperId: dbMap.paperId,
      userId: dbMap.userId,
      lastUpdated: dbMap.updatedAt,
    };
  }
  /**
   * 保存认知地图到数据库
   */ async saveMapToDatabase(topicsAndRelations: TopicsAndRelations): Promise<CognitiveMap> {
    const { topics, relations } = topicsAndRelations;
    // 使用事务确保数据一致性
    return await prisma.$transaction(async (tx) => {
      // 查找已存在的认知地图，如不存在则创建
      let cognitiveMap = await tx.cognitiveMap.findUnique({
        where: {
          paperId_userId: {
            paperId: this.paperId,
            userId: this.userId,
          },
        },
      });
      // 如果不存在则创建，如存在则更新
      if (!cognitiveMap) {
        cognitiveMap = await tx.cognitiveMap.create({
          data: {
            paperId: this.paperId,
            userId: this.userId,
            createdAt: new Date(),
            updatedAt: new Date(),
          },
        });
      } else {
        // 如果已存在，清除旧的主题和关系
        await tx.topic.deleteMany({
          where: {
            cognitiveMapId: cognitiveMap.id,
          },
        });
        // 更新时间戳
        cognitiveMap = await tx.cognitiveMap.update({
          where: {
            id: cognitiveMap.id,
          },
          data: {
            updatedAt: new Date(),
          },
        });
      }
      // 创建所有主题
      const createdTopics = await Promise.all(
        topics.map(async (topic) => {
          return await tx.topic.create({
            data: {
              cognitiveMapId: cognitiveMap.id,
              name: topic.name,
              description: topic.description || "",
              importance: topic.importance,
              masteryScore: 0, // 初始掌握程度为0
            },
          });
        }),
      );
      // 创建主题间关系
      const topicIdMap = new Map<string, string>();
      createdTopics.forEach((topic, index) => {
        // 将原始topic.id映射到新创建的主题ID
        topicIdMap.set(topics[index].id, topic.id);
      });
      // 处理关系，这些关系是RelationFromPaper类型，带有sourceId和targetId
      for (const relation of relations) {
        const sourceId = topicIdMap.get(relation.sourceId);
        const targetId = topicIdMap.get(relation.targetId);
        if (sourceId && targetId) {
          await tx.topicRelation.create({
            data: {
              sourceTopicId: sourceId,
              targetTopicId: targetId,
              weight: relation.weight,
              type: relation.type,
            },
          });
        }
      }
      // 构建返回的认知地图结构
      const nodes = createdTopics.map((topic) => ({
        id: topic.id,
        name: topic.name,
        description: topic.description || undefined,
        importance: topic.importance,
        masteryScore: topic.masteryScore,
      }));
      const edges: TopicEdge[] = [];
      // 需要重新查询以获取关系
      const topicsWithRelations = await tx.topic.findMany({
        where: {
          cognitiveMapId: cognitiveMap.id,
        },
        include: {
          outgoingRelations: true,
        },
      });
      topicsWithRelations.forEach((topic) => {
        topic.outgoingRelations.forEach((relation) => {
          edges.push({
            source: topic.id,
            target: relation.targetTopicId,
            weight: relation.weight,
            type: relation.type,
          });
        });
      });
      return {
        nodes,
        edges,
        paperId: this.paperId,
        userId: this.userId,
        lastUpdated: cognitiveMap.updatedAt,
      };
    });
  }
  /**
   * 分析用户问答，更新认知地图
   */ async analyzeQA(question: string, answer: string, topics?: string[]) {
    try {
      if (!this.cognitiveMap) {
        throw new Error("Cognitive map not initialized");
      }
      // 获取问题相关的主题
      const relatedTopics = topics || (await this.mapQuestionToTopics(question));
      if (!relatedTopics || relatedTopics.length === 0) {
        return this.cognitiveMap;
      }
      // 分析回答质量
      const assessments = await this.assessAnswer(question, answer, relatedTopics);
      // 更新认知地图
      if (!assessments) {
        return this.cognitiveMap;
      }
      await this.updateCognitiveMap(assessments);
      // 应用图拉普拉斯学习更新相关主题间的掌握度传播
      await this.applyGraphLaplacianLearning();
      return this.cognitiveMap;
    } catch (error) {
      console.error("Error analyzing QA:", error);
      throw error;
    }
  }
  /**
   * 将问题映射到主题中的节点
   */ async mapQuestionToTopics(question: string): Promise<string[]> {
    try {
      const session = await auth();
      if (!session?.user) {
        throw new Error("Unauthorized");
      }
      const baseUrl =
        typeof window === "undefined"
          ? "http://localhost:3000" // 服务器端
          : ""; // 客户端可以使用相对路径
      const url = `${baseUrl}/api/cia/map-question-to-topics`;
      // 调用 AI 服务映射问题到主题
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.user.id}`,
        },
        body: JSON.stringify({
          question,
          paperId: this.paperId,
          cognitiveMap: this.cognitiveMap,
        }),
      });
      if (!response.ok) {
        throw new Error("Failed to map question to topics");
      }
      const { topicIds } = await response.json();
      return topicIds;
    } catch (error) {
      console.error("Error mapping question to topics:", error);
      throw error;
    }
  }
  /**
   *  评估用户对相关主题的掌握情况
   */ async assessAnswer(
    question: string,
    answer: string,
    topicIds: string[],
  ): Promise<TopicAssessmentResult[] | undefined> {
    try {
      const session = await auth();
      if (!session?.user) {
        throw new Error("Unauthorized");
      }
      const baseUrl =
        typeof window === "undefined"
          ? "http://localhost:3000" // 服务器端
          : ""; // 客户端可以使用相对路径
      const url = `${baseUrl}/api/cia/assess-answer`;
      // 调用 AI 服务评估回答
      const response = await fetch(url, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.user.id}`,
        },
        body: JSON.stringify({
          question,
          answer,
          topicIds,
          paperId: this.paperId,
        }),
      });
      const { assessments } = await response.json();
      return assessments;
    } catch (error) {
      console.error("Error assessing answer:", error);
      throw error;
    }
  }
  /**
   * 更新认知地图中的掌握分数
   */ async updateCognitiveMap(assessments: TopicAssessmentResult[]) {
    try {
      if (!this.cognitiveMap) return;
      // 使用事务更新数据库
      await prisma.$transaction(async (tx) => {
        for (const assessment of assessments) {
          // 更新数据库中的主题掌握度
          await tx.topic.update({
            where: {
              id: assessment.topicId,
            },
            data: {
              // 使用加权平均更新掌握度
              masteryScore: {
                set: this.calculateNewMasteryScore(assessment),
              },
              // 记录评估记录
              assessments: {
                create: {
                  accuracy: assessment.accuracy,
                  depth: assessment.depth,
                  comprehensiveness: assessment.comprehensiveness,
                  logicalCoherence: assessment.logicalCoherence,
                  timestamp: new Date(),
                },
              },
            },
          });
          // 同时更新内存中的认知地图
          const topicIndex = this.cognitiveMap!.nodes.findIndex(
            (node) => node.id === assessment.topicId,
          );
          if (topicIndex !== -1) {
            this.cognitiveMap!.nodes[topicIndex].masteryScore =
              this.calculateNewMasteryScore(assessment);
          }
        }
        // 更新认知地图的最后更新时间
        await tx.cognitiveMap.update({
          where: {
            paperId_userId: {
              paperId: this.paperId,
              userId: this.userId,
            },
          },
          data: {
            updatedAt: new Date(),
          },
        });
        this.cognitiveMap!.lastUpdated = new Date();
      });
    } catch (error) {
      console.error("Error updating cognitive map:", error);
      throw error;
    }
  }
  /**
   * 计算新的掌握度
   */ calculateNewMasteryScore(assessment: TopicAssessmentResult): number {
    if (!this.cognitiveMap) return 0;
    // 找到当前主题
    const topic = this.cognitiveMap.nodes.find((node) => node.id === assessment.topicId);
    if (!topic) return 0;
    // 计算加权评估分数
    const weightedAssessmentScore =
      assessment.accuracy * 0.3 +
      assessment.depth * 0.3 +
      assessment.comprehensiveness * 0.2 +
      assessment.logicalCoherence * 0.2;
    // 如果是第一次评估（掌握度为0），直接使用评估分数
    if (topic.masteryScore === 0) {
      return weightedAssessmentScore;
    }
    // 否则使用加权平均更新掌握度（旧分数权重70%，新评估权重30%）
    return topic.masteryScore * 0.7 + weightedAssessmentScore * 0.3;
  }
  /**
   * 应用图拉普拉斯学习，传播掌握度
   */ async applyGraphLaplacianLearning() {
    if (!this.cognitiveMap) return;
    // 构建拉普拉斯矩阵
    const laplacianMatrix = this.buildLaplacianMatrix();
    // 当前掌握度向量
    const masteryVector = this.cognitiveMap.nodes.map((node) => node.masteryScore);
    // 应用图拉普拉斯传播 (简化版)
    const alpha = 0.2; // 扩散系数
    const iterations = 3; // 迭代次数
    let newMasteryVector = [...masteryVector];
    for (let i = 0; i < iterations; i++) {
      newMasteryVector = this.propagateMastery(
        laplacianMatrix,
        newMasteryVector,
        masteryVector,
        alpha,
      );
    }
    // 更新认知地图中的掌握度
    for (let i = 0; i < this.cognitiveMap.nodes.length; i++) {
      this.cognitiveMap.nodes[i].masteryScore = newMasteryVector[i];
      // 更新数据库
      await prisma.topic.update({
        where: {
          id: this.cognitiveMap.nodes[i].id,
        },
        data: {
          masteryScore: newMasteryVector[i],
        },
      });
    }
  }
  /**
   * 构建拉普拉斯矩阵
   */ buildLaplacianMatrix(): number[][] {
    if (!this.cognitiveMap) return [];
    const n = this.cognitiveMap.nodes.length;
    const adjacencyMatrix: number[][] = Array(n)
      .fill(0)
      .map(() => Array(n).fill(0));
    const degreeMatrix: number[][] = Array(n)
      .fill(0)
      .map(() => Array(n).fill(0));
    // 填充邻接矩阵
    const { nodes } = this.cognitiveMap;
    this.cognitiveMap.edges.forEach((edge) => {
      const sourceIndex = nodes.findIndex((node) => node.id === edge.source);
      const targetIndex = nodes.findIndex((node) => node.id === edge.target);
      if (sourceIndex !== -1 && targetIndex !== -1) {
        adjacencyMatrix[sourceIndex][targetIndex] = edge.weight;
        adjacencyMatrix[targetIndex][sourceIndex] = edge.weight; // 确保矩阵对称
      }
    });
    // 计算度矩阵
    for (let i = 0; i < n; i++) {
      degreeMatrix[i][i] = adjacencyMatrix[i].reduce((sum, val) => sum + val, 0);
    }
    // 计算拉普拉斯矩阵 L = D - A
    const laplacianMatrix: number[][] = Array(n)
      .fill(0)
      .map(() => Array(n).fill(0));
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        laplacianMatrix[i][j] = degreeMatrix[i][j] - adjacencyMatrix[i][j];
      }
    }
    return laplacianMatrix;
  }
  /**
   * 传播掌握度
   */ propagateMastery(
    laplacianMatrix: number[][],
    currentMastery: number[],
    originalMastery: number[],
    alpha: number,
  ): number[] {
    const n = currentMastery.length;
    const newMastery: number[] = Array(n).fill(0);
    for (let i = 0; i < n; i++) {
      let diffusion = 0;
      for (let j = 0; j < n; j++) {
        diffusion += laplacianMatrix[i][j] * currentMastery[j];
      }
      // 新掌握度 = 原始掌握度 - alpha * 扩散项
      newMastery[i] = (1 - alpha) * originalMastery[i] + alpha * (originalMastery[i] - diffusion);
      // 确保掌握度在 [0, 1] 范围内
      newMastery[i] = Math.max(0, Math.min(1, newMastery[i]));
    }
    return newMastery;
  }
  /**
   * 获取当前认知地图
   **/ getCognitiveMap() {
    return this.cognitiveMap;
  }
  /**
   * 计算用户对整篇论文的总体掌握程度(加权平均)
   **/ calculateOverallMastery() {
    if (!this.cognitiveMap || this.cognitiveMap.nodes.length === 0) {
      return 0;
    }
    let weightedSum = 0;
    let totalWeight = 0;
    for (const node of this.cognitiveMap.nodes) {
      weightedSum += node.masteryScore * node.importance;
      totalWeight += node.importance;
    }
    return totalWeight > 0 ? weightedSum / totalWeight : 0;
  }
  /**
   * 识别掌握度最低的主题
   */ identifyWeakestTopics(limit = 3) {
    if (!this.cognitiveMap) return [];
    return [...this.cognitiveMap.nodes]
      .filter((node) => node.importance > 0.3) // 只考虑重要性较高的主题
      .sort((a, b) => a.masteryScore - b.masteryScore)
      .slice(0, limit);
  }
  /**
   * 识别掌握度最高的主题
   */ identifyStrongestTopics(limit = 3) {
    if (!this.cognitiveMap) return [];
    return [...this.cognitiveMap.nodes]
      .sort((a, b) => b.masteryScore - a.masteryScore)
      .slice(0, limit);
  }
}
