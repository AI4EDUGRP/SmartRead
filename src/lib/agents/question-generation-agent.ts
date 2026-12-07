import { auth } from "@/auth";
import type { CognitiveMap, RecommendedQuestion } from "@/types/cognitive-map";
/**
 * 问题生成代理类
 *
 * 分析用户认知地图，生成针对性问题以促进论文理解深化
 * 根据用户的掌握情况，关注弱点区域和知识连接
 */ export class QuestionGenerationAgent {
  private cognitiveMap: CognitiveMap;
  private paperId: string;
  private userId: string;

  /**
   * 构造函数
   * @param cognitiveMap 用户认知地图
   * @param paperId 论文ID
   * @param userId 用户ID
   */ constructor(cognitiveMap: CognitiveMap, paperId: string, userId: string) {
    this.cognitiveMap = cognitiveMap;
    this.paperId = paperId;
    this.userId = userId;
  }
  /**
   * 生成下一步学习的问题
   *
   * 基于认知状态分析生成针对性问题，引导用户深化论文理解
   *
   * @param count 需要生成的问题数量
   * @returns 生成的问题列表
   */ async generateNextQuestions(count: number): Promise<RecommendedQuestion[]> {
    try {
      const session = await auth();
      if (!session?.user) {
        throw new Error("Unauthorized");
      }
      // 获取认知状态分析
      const cognitiveState = this.analyzeCognitiveState();
      // 构建问题生成请求
      const requestBody = {
        paperId: this.paperId,
        cognitiveState,
        count,
      };
      // 调用问题生成API
      const baseUrl = typeof window === "undefined" ? "http://localhost:3000" : "";
      const response = await fetch(`${baseUrl}/api/qga/generate-questions`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.user.id}`,
        },
        body: JSON.stringify(requestBody),
      });
      const { questions } = await response.json();
      return questions;
    } catch (error) {
      console.error("Error generating questions:", error);
      // 出错时返回默认问题
      return getDefaultQuestions();
    }
  }
  /**
   * 分析认知状态，为问题生成提供指导
   *
   * 综合分析认知地图中的主题掌握情况，识别弱项和强项
   *
   * @returns 包含认知状态分析结果的对象
   */ analyzeCognitiveState() {
    const weakTopics = this.findWeakTopics();
    const strongTopics = this.findStrongTopics();
    const unexploredTopics = this.findUnexploredTopics();
    const topicConnections = this.findImportantConnections();
    return {
      weakTopics,
      strongTopics,
      unexploredTopics,
      topicConnections,
      overallMastery: this.calculateOverallMastery(),
    };
  }
  /**
   * 查找掌握度较低的主题
   *
   * 筛选出重要性高但掌握度低的主题，作为问题生成的重点
   *
   * @returns 掌握度低的主题节点数组
   */ findWeakTopics() {
    return this.cognitiveMap.nodes
      .filter((node) => node.masteryScore < 0.4 && node.importance > 0.5)
      .sort((a, b) => a.masteryScore - b.masteryScore)
      .slice(0, 3);
  }
  /**
   * 查找掌握度较高的主题
   *
   * 筛选出用户已较好掌握的主题，可用于连接新知识
   *
   * @returns 掌握度高的主题节点数组
   */ findStrongTopics() {
    return this.cognitiveMap.nodes
      .filter((node) => node.masteryScore > 0.7)
      .sort((a, b) => b.masteryScore - a.masteryScore)
      .slice(0, 3);
  }
  /**
   * 查找未充分探索的主题
   *
   * 筛选出尚未充分学习但具有一定重要性的主题
   *
   * @returns 未充分探索的主题节点数组
   */ findUnexploredTopics() {
    return this.cognitiveMap.nodes
      .filter((node) => node.masteryScore < 0.3 && node.importance > 0.3)
      .sort((a, b) => b.importance - a.importance);
  }
  /**
   * 查找重要的主题连接
   *
   * 识别认知地图中权重较高的边，表示主题间的重要关联
   *
   * @returns 重要主题连接数组
   */ findImportantConnections() {
    return this.cognitiveMap.edges
      .filter((edge) => edge.weight > 0.6)
      .map((edge) => ({
        source: this.cognitiveMap.nodes.find((n) => n.id === edge.source),
        target: this.cognitiveMap.nodes.find((n) => n.id === edge.target),
        weight: edge.weight,
        type: edge.type,
      }))
      .filter((conn) => conn.source && conn.target);
  }
  /**
   * 计算整体掌握度
   *
   * 根据各主题的重要性和掌握度计算加权平均的整体掌握水平
   *
   * @returns 整体掌握度得分(0-1)
   */ calculateOverallMastery() {
    const weightedSum = this.cognitiveMap.nodes.reduce(
      (sum, node) => sum + node.masteryScore * node.importance,
      0,
    );
    const totalWeight = this.cognitiveMap.nodes.reduce((sum, node) => sum + node.importance, 0);
    return weightedSum / totalWeight;
  }
}
/**
 * 提供默认问题的辅助函数
 *
 * 当无法生成个性化问题时，提供通用的论文理解问题作为备选
 *
 * @returns 默认问题数组
 */ function getDefaultQuestions() {
  return [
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
}
