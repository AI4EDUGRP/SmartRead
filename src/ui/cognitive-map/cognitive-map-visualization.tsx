"use client";

import { useEffect, useRef, useState } from "react";
import { Tag, Progress, Spin, Card } from "antd";
import ReactECharts from "echarts-for-react";
import type { CognitiveMap, TopicNode } from "@/types/cognitive-map";

/** A topic as /api/cia returns it: the stored node plus its latest assessment scores. */
type VizNode = TopicNode & {
  assessment?: {
    accuracy: number;
    depth: number;
    comprehensiveness: number;
    logicalCoherence: number;
  };
};
type VizMap = Omit<CognitiveMap, "nodes"> & { nodes: VizNode[] };
// 颜色与图例匹配配置 - 使用ECharts默认的调色板
const MASTERY_COLORS = {
  low: "#FF4343",
  medium: "#5470C6",
  high: "#91CC75", // 高掌握度 - 绿色
};
/**
 * 根据掌握度分数获取对应的颜色
 * @param masteryScore 掌握度分数(0-1)
 * @returns 对应的颜色代码
 */
const getColorByMastery = (masteryScore: number) => {
  if (masteryScore <= 0.3) return MASTERY_COLORS.low;
  if (masteryScore <= 0.7) return MASTERY_COLORS.medium;
  return MASTERY_COLORS.high;
};
/**
 * 认知地图可视化主组件
 * @param paperId 论文ID
 * @param autoRefresh 是否自动刷新数据
 */
export default function CognitiveMapVisualization({
  paperId,
  autoRefresh = false,
}: {
  paperId: string;
  autoRefresh?: boolean;
}) {
  const [cognitiveMap, setCognitiveMap] = useState<VizMap | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [selectedNode, setSelectedNode] = useState<VizNode | null>(null);
  // ECharts option objects are built dynamically below
  const [chartOptions, setChartOptions] = useState<any>(null);
  const [paperInfo, setPaperInfo] = useState<any>(null);
  const echartsRef = useRef<ReactECharts>(null);
  /**
   * 处理主题条形图点击事件
   * @param node 被点击的主题节点
   */
  const handleTopicBarClick = (node: VizNode) => {
    setSelectedNode(node);
  };
  /**
   * 获取按重要性排序的主题列表
   * @returns 排序后的主题节点数组
   */
  const getSortedTopics = () => {
    if (!cognitiveMap) return [];
    // 按重要性排序
    return [...cognitiveMap.nodes].sort((a, b) => b.importance - a.importance); // 重要性从高到低，不再限制为前10个
  };
  /**
   * 获取认知地图数据
   */
  const fetchCognitiveMap = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch(`/api/cia?paperId=${paperId}`);
      if (!response.ok) {
        throw new Error(`Failed to fetch cognitive map: ${response.status} ${response.statusText}`);
      }
      const data = await response.json();
      if (data.exists) {
        // API现在已经返回包含评估数据的节点，无需再生成模拟数据
        const map: VizMap = {
          nodes: data.nodes,
          edges: data.edges,
          paperId,
          userId: "current-user",
          lastUpdated: new Date(data.lastUpdated),
        };
        setCognitiveMap(map);
        generateChartOptions(map);
      } else {
        // 如果认知地图不存在，触发创建
        await initializeCognitiveMap();
      }
    } catch (error) {
      console.error("Error fetching cognitive map:", error);
      setError(
        `Failed to load cognitive map: ${error instanceof Error ? error.message : String(error)}`,
      );
    } finally {
      setLoading(false);
    }
  };
  /**
   * 初始化认知地图
   */
  const initializeCognitiveMap = async () => {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch("/api/cia", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          paperId,
          action: "initialize",
        }),
      });
      if (!response.ok) {
        const errorText = await response.text();
        throw new Error(
          `Failed to initialize cognitive map: ${response.status} ${response.statusText} - ${errorText}`,
        );
      }
      const data = await response.json();
      if (data.success) {
        setCognitiveMap(data.cognitiveMap);
        generateChartOptions(data.cognitiveMap);
      } else {
        throw new Error(data.error || "Unknown error initializing cognitive map");
      }
    } catch (error) {
      console.error("Error initializing cognitive map:", error);
      setError(
        `Failed to initialize cognitive map: ${error instanceof Error ? error.message : String(error)}`,
      );
    } finally {
      setLoading(false);
    }
  };
  /**
   * 获取论文信息，包括阅读时间
   */
  const fetchPaperInfo = async () => {
    try {
      const response = await fetch(`/api/papers/${paperId}`);
      if (!response.ok) {
        console.warn(`Failed to fetch paper info: ${response.status} ${response.statusText}`);
        return;
      }
      const data = await response.json();
      if (data.paper) {
        setPaperInfo(data.paper);
      }
    } catch (error) {
      console.error("Error fetching paper info:", error);
    }
  };
  /**
   * 将秒数格式化为人类可读的时间格式
   * @param seconds 秒数
   * @returns 格式化后的时间字符串
   */
  const formatReadingTime = (seconds: number) => {
    if (!seconds) return "0 min";
    const hours = Math.floor(seconds / 3600);
    const minutes = Math.floor((seconds % 3600) / 60);
    if (hours > 0) {
      return `${hours}h ${minutes}m`;
    } else {
      return `${minutes} min`;
    }
  };
  // 初始加载
  useEffect(() => {
    fetchCognitiveMap();
    fetchPaperInfo();
  }, [paperId]);
  // 自动刷新
  useEffect(() => {
    if (!autoRefresh) return;
    const intervalId = setInterval(() => {
      fetchCognitiveMap();
    }, 60000); // 每分钟刷新一次
    return () => clearInterval(intervalId);
  }, [autoRefresh, paperId]);
  /**
   * 生成ECharts配置选项
   * @param map 认知地图数据
   */
  const generateChartOptions = (map: VizMap) => {
    if (!map) return;
    // 定义关系类型样式，具有明显的视觉区分
    const relationshipStyles = {
      prerequisite: {
        color: "#FF6B6B",
        width: 6,
        type: "solid",
        curveness: 0.3,
        opacity: 1.0,
        arrowSize: 12,
        name: "前置知识",
      },
      related: {
        color: "#845EC2",
        width: 5,
        type: "dashed",
        curveness: 0.2,
        opacity: 1.0,
        arrowSize: 10,
        name: "相关主题",
      },
      subtopic: {
        color: "#00C9A7",
        width: 5,
        type: "solid",
        curveness: 0.4,
        opacity: 1.0,
        arrowSize: 10,
        name: "子主题",
      },
    };
    // 创建关系类型图例数据
    const relationshipCategories = [
      {
        name: "前置知识",
        itemStyle: {
          color: relationshipStyles.prerequisite.color,
        },
      },
      {
        name: "相关主题",
        itemStyle: {
          color: relationshipStyles.related.color,
        },
      },
      {
        name: "子主题",
        itemStyle: {
          color: relationshipStyles.subtopic.color,
        },
      },
    ];
    // 准备节点数据并增强样式
    const nodes = map.nodes.map((node): any => {
      const color = getColorByMastery(node.masteryScore);
      // 根据重要性设置不同的样式，但都使用圆形
      return {
        ...node,
        symbolSize: Math.max(30, node.importance * 50),
        symbol: "circle",
        itemStyle: {
          color: color,
          // 高重要性节点使用金色边框
          borderColor: node.importance > 0.7 ? "#FFD700" : "#ffffff",
          borderWidth: 2,
          shadowBlur: 10,
          shadowColor: node.importance > 0.7 ? "rgba(255, 215, 0, 0.5)" : "rgba(0, 0, 0, 0.3)",
        },
        label: {
          show: true,
          position: "right",
          formatter: (params: any) => {
            // 高重要性节点加星号，其他节点正常显示
            const label = params.data.name;
            return node.importance > 0.7 ? `⭐ ${label}` : label;
          },
          fontSize: 14,
          fontWeight: node.masteryScore > 0.5 ? "bold" : "normal",
          backgroundColor: node.importance > 0.7 ? "rgba(255, 250, 205, 0.7)" : undefined,
          borderRadius: 4,
          padding: [4, 8],
          color: "#333",
        },
      };
    });
    // 检查边数据的有效性
    const validEdges = map.edges.filter((edge) => {
      // 确保source和target是有效的节点ID
      const sourceExists = map.nodes.some((node) => node.id === edge.source);
      if (!sourceExists) {
        return false;
      }
      const targetExists = map.nodes.some((node) => node.id === edge.target);
      if (!targetExists) {
        return false;
      }
      // 验证边的类型是否有效
      if (!Object.keys(relationshipStyles).includes(edge.type)) {
        return false;
      }
      return true;
    });
    // 准备连接线数据，使用高可见度样式突出关系类型
    const links = validEdges.map((edge) => {
      const edgeType = edge.type;
      const style = relationshipStyles[edgeType as keyof typeof relationshipStyles];
      // 根据关系权重调整线宽
      const actualWidth = style.width + edge.weight * 3;
      return {
        ...edge,
        name: style.name,
        lineStyle: {
          color: style.color,
          width: actualWidth,
          type: style.type,
          curveness: style.curveness,
          opacity: style.opacity,
          shadowBlur: 10,
          shadowColor: "rgba(0, 0, 0, 0.3)",
        },
        emphasis: {
          lineStyle: {
            width: actualWidth + 4,
            shadowBlur: 20,
          },
        },
        symbol: ["none", "arrow"],
        symbolSize: [0, style.arrowSize],
        tooltip: {
          formatter: `<strong>${style.name} relationship</strong><br>Strength: ${(edge.weight * 100).toFixed(0)}%`,
        },
      };
    });
    // Create categories for mastery levels with matching colors
    const categories = [
      {
        name: "Low Mastery (≤30%)",
        itemStyle: {
          color: MASTERY_COLORS.low,
        },
      },
      {
        name: "Medium Mastery (31-70%)",
        itemStyle: {
          color: MASTERY_COLORS.medium,
        },
      },
      {
        name: "High Mastery (>70%)",
        itemStyle: {
          color: MASTERY_COLORS.high,
        },
      },
    ];
    // Assign categories based on mastery level
    nodes.forEach((node) => {
      if (node.masteryScore <= 0.3) node.category = 0;
      else if (node.masteryScore <= 0.7) node.category = 1;
      else node.category = 2;
    });
    // Configure ECharts options with optimized settings for relationship visualization
    const options = {
      title: {
        text: "Cognitive Map",
        subtext: "Drag nodes to adjust position, use scroll wheel or pinch gesture to zoom",
        left: "center",
        top: 10,
        textStyle: {
          fontSize: 20,
          fontWeight: "bold",
          color: "#333",
        },
        subtextStyle: {
          fontSize: 13,
          color: "#666",
        },
      },
      tooltip: {
        trigger: "item",
        backgroundColor: "rgba(255, 255, 255, 0.95)",
        borderColor: "#ddd",
        borderWidth: 1,
        padding: 12,
        textStyle: {
          color: "#333",
        },
        confine: true,
        position: function (point: number[], params: any, dom: any, rect: any, size: any) {
          const viewWidth = size.viewSize[0];
          const viewHeight = size.viewSize[1];
          const contentWidth = size.contentSize[0];
          const contentHeight = size.contentSize[1];
          let posX = point[0];
          let posY = point[1];
          if (posX + contentWidth > viewWidth) {
            posX = posX - contentWidth - 20;
          }
          if (posY + contentHeight > viewHeight) {
            posY = posY - contentHeight - 20;
          }
          return [Math.max(0, posX), Math.max(0, posY)];
        },
        formatter: function (params: any) {
          if (params.dataType === "node") {
            const node = params.data;
            // 格式化评估数据显示
            let assessmentHtml = "";
            if (node.assessment) {
              const formatPercent = (value: number) => `${Math.round(value * 100)}%`;
              assessmentHtml = `
                <div style="margin-top:10px;border-top:1px solid #eee;padding-top:8px;">
                  <div style="font-weight:bold;margin-bottom:5px;">Mastery Components:</div>
                  <div style="display:flex;justify-content:space-between;margin-bottom:2px;">
                    <span style="color:#666;font-size:12px;">Accuracy:</span>
                    <span style="font-size:12px;">${formatPercent(node.assessment.accuracy)}</span>
                  </div>
                  <div style="display:flex;justify-content:space-between;margin-bottom:2px;">
                    <span style="color:#666;font-size:12px;">Depth:</span>
                    <span style="font-size:12px;">${formatPercent(node.assessment.depth)}</span>
                  </div>
                  <div style="display:flex;justify-content:space-between;margin-bottom:2px;">
                    <span style="color:#666;font-size:12px;">Comprehensiveness:</span>
                    <span style="font-size:12px;">${formatPercent(node.assessment.comprehensiveness)}</span>
                  </div>
                  <div style="display:flex;justify-content:space-between;">
                    <span style="color:#666;font-size:12px;">Logical Coherence:</span>
                    <span style="font-size:12px;">${formatPercent(node.assessment.logicalCoherence)}</span>
                  </div>
                  <div style="margin-top:5px;font-size:11px;color:#999;font-style:italic;">
                    Weighted formula: 30% Accuracy + 30% Depth + 20% Comprehensiveness + 20% Logical Coherence
                  </div>
                </div>
              `;
            }
            return `
              <div style="font-weight:bold;margin-bottom:8px;font-size:15px;">${node.name}</div>
              <div style="margin-bottom:5px;">${node.description || "No description"}</div>
              <div style="margin-top:8px;"><b>Importance:</b> ${(node.importance * 100).toFixed(0)}% ${node.importance > 0.7 ? "⭐" : ""}</div>
              <div><b>Mastery level:</b> ${(node.masteryScore * 100).toFixed(0)}%</div>
              ${assessmentHtml}
            `;
          } else if (params.dataType === "edge") {
            return params.data.tooltip?.formatter;
          }
          return "";
        },
      },
      legend: [
        {
          data: categories.map((a) => a.name),
          orient: "horizontal",
          left: "left",
          top: "bottom",
          backgroundColor: "rgba(255, 255, 255, 0.9)",
          padding: [8, 15],
          borderRadius: 8,
          itemGap: 15,
          textStyle: {
            fontSize: 13,
          },
          itemWidth: 20,
          itemHeight: 14,
          selectedMode: false,
          emphasis: {
            selectorLabel: {
              fontSize: 15,
              fontWeight: "bold",
            },
          },
        },
        {
          data: [
            {
              name: relationshipStyles.prerequisite.name,
              itemStyle: {
                color: relationshipStyles.prerequisite.color,
              },
            },
            {
              name: relationshipStyles.related.name,
              itemStyle: {
                color: relationshipStyles.related.color,
              },
            },
            {
              name: relationshipStyles.subtopic.name,
              itemStyle: {
                color: relationshipStyles.subtopic.color,
              },
            },
          ],
          orient: "horizontal",
          right: "right",
          bottom: 30,
          show: true,
          backgroundColor: "rgba(255, 255, 255, 0.9)",
          padding: [8, 15],
          borderRadius: 8,
          itemGap: 25,
          textStyle: {
            fontSize: 13,
            fontWeight: "bold",
          },
          lineStyle: {
            width: 6,
            shadowBlur: 5,
            shadowColor: "rgba(0,0,0,0.3)",
          },
          itemWidth: 30,
          itemHeight: 3,
          icon: "line",
          selectedMode: false,
          emphasis: {
            selectorLabel: {
              fontSize: 15,
              fontWeight: "bold",
            },
          },
        },
        {
          data: [
            {
              name: "High Importance",
              icon: "circle",
              itemStyle: {
                color: "#f1f1f1",
                borderColor: "#FFD700",
                borderWidth: 2,
              },
            },
            {
              name: "Regular Importance",
              icon: "circle",
              itemStyle: {
                color: "#f1f1f1",
                borderColor: "#ffffff",
                borderWidth: 2,
              },
            },
          ],
          orient: "horizontal",
          top: "bottom",
          left: "center",
          backgroundColor: "rgba(255, 255, 255, 0.9)",
          padding: [8, 15],
          borderRadius: 8,
          itemGap: 15,
          textStyle: {
            fontSize: 13,
          },
          itemWidth: 15,
          itemHeight: 15,
          selectedMode: false,
          emphasis: {
            selectorLabel: {
              fontSize: 15,
              fontWeight: "bold",
            },
          },
        },
      ],
      series: [
        {
          type: "graph",
          layout: "force",
          data: nodes,
          links: links,
          categories: categories,
          roam: true,
          draggable: true,
          label: {
            position: "top",
            show: true,
          },
          edgeLabel: {
            show: false,
          },
          // Edge line style (default, will be overridden by individual settings)
          lineStyle: {
            color: "source",
            curveness: 0.3,
            width: 3,
          },
          // Highlight effect when hovering
          emphasis: {
            focus: "adjacency",
            lineStyle: {
              width: 8,
            },
            label: {
              fontSize: 16,
            },
            edgeLabel: {
              fontSize: 14,
            },
            itemStyle: {
              shadowBlur: 20,
              shadowColor: "rgba(0, 0, 0, 0.4)",
            },
          },
          // Force layout options for better distribution
          force: {
            repulsion: [1000, 1500],
            gravity: 0.15,
            edgeLength: [200, 350],
            layoutAnimation: true,
            friction: 0.3, // 减小摩擦力，使节点更容易移动到合适位置
          },

          // Arrow settings
          edgeSymbol: ["none", "arrow"],
          edgeSymbolSize: [0, 12],
          autoCurveness: false,
          // 添加图例悬停高亮效果
          legendHoverLink: true,
        },
      ],
      backgroundColor: "#f8f9fa",
      animation: true,
      animationDuration: 1000,
      animationEasingUpdate: "quinticInOut",
    };
    setChartOptions(options);
  };
  // Event handlers
  const handleChartEvents = {
    click: function (params: any) {
      if (params.dataType === "node") {
        const node = params.data;
        setSelectedNode(node);
      } else {
        setSelectedNode(null);
      }
    },
  };
  // Calculate overall mastery
  const calculateOverallMastery = () => {
    if (!cognitiveMap || cognitiveMap.nodes.length === 0) return 0;
    let weightedSum = 0;
    let totalWeight = 0;
    for (const node of cognitiveMap.nodes) {
      weightedSum += node.masteryScore * node.importance;
      totalWeight += node.importance;
    }
    return totalWeight > 0 ? (weightedSum / totalWeight) * 100 : 0;
  };
  // Identify weakest topics
  const identifyWeakestTopics = (limit = 3) => {
    if (!cognitiveMap) return [];
    return [...cognitiveMap.nodes]
      .filter((node) => node.importance > 0.3) // Only consider relatively important topics
      .sort((a, b) => a.masteryScore - b.masteryScore)
      .slice(0, limit);
  };
  // 生成关系类型图例面板
  const renderRelationshipLegend = () => {
    if (!cognitiveMap) return null;
    return (
      <div className="flex justify-between items-center mb-4">
        <div className="flex items-center bg-white px-4 py-2 rounded-lg shadow border border-gray-200">
          <span className="text-sm font-semibold mr-4">Topic Connections:</span>
          <div className="flex flex-wrap gap-x-6 gap-y-2">
            <div className="flex items-center">
              <div
                className="w-8 h-1.5 mr-2 rounded-sm"
                style={{
                  backgroundColor: "#FF6B6B",
                }}
              />
              <span className="text-sm">Prerequisites</span>
            </div>
            <div className="flex items-center">
              <div
                className="w-8 h-1.5 mr-2 rounded-sm border-t-2 border-dashed"
                style={{
                  borderColor: "#845EC2",
                }}
              />
              <span className="text-sm">Related Topics</span>
            </div>
            <div className="flex items-center">
              <div
                className="w-8 h-1.5 mr-2 rounded-sm"
                style={{
                  backgroundColor: "#00C9A7",
                }}
              />
              <span className="text-sm">Subtopics</span>
            </div>
          </div>
        </div>
        <div
          style={{
            height: "66px",
          }}
          className="flex ml-4 items-center bg-white px-4 py-2 rounded-lg shadow border border-gray-200"
        >
          <span className="text-sm font-semibold mr-4">Mastery Formula:</span>
          <div className="flex gap-x-2 items-center text-xs text-gray-600">
            <span>30% Accuracy + 30% Depth + 20% Comprehensiveness + 20% Logical Coherence</span>
          </div>
        </div>
      </div>
    );
  };
  // 添加格式化函数，用于显示评估分数
  const formatScore = (score: number) => `${Math.round(score * 100)}%`;
  if (loading) {
    return (
      <div className="flex justify-center items-center h-96">
        <Spin size="large" tip="Loading cognitive map..." />
      </div>
    );
  }
  if (error) {
    return (
      <div className="text-center p-8 text-red-500">
        <h3>Error loading cognitive map</h3>
        <p>{error}</p>
        <button
          onClick={fetchCognitiveMap}
          className="mt-4 px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
        >
          Retry
        </button>
      </div>
    );
  }
  return (
    <div className="cognitive-map p-6 bg-white rounded-lg shadow-lg">
      <div className="mb-4">
        <div className="flex justify-between items-center mb-3 border-b pb-2">
          <h2 className="text-2xl font-bold text-gray-800">Cognitive Map</h2>
        </div>
        <p className="text-gray-600 mb-4">
          This visualization shows your understanding of key topics in the paper.
        </p>
        <div className="overall-mastery mb-6">
          <h3 className="text-lg font-semibold mb-2 text-gray-700">Overall Mastery Level</h3>
          <Progress
            percent={Math.round(calculateOverallMastery())}
            status="active"
            strokeColor={{
              "0%": MASTERY_COLORS.low,
              "50%": MASTERY_COLORS.medium,
              "100%": MASTERY_COLORS.high,
            }}
          />
        </div>
      </div>
      {renderRelationshipLegend()}
      <div className="grid grid-cols-1 md:grid-cols-4 gap-6">
        <div className="md:col-span-1">
          <Card
            title="Topics Mastery"
            className="shadow-sm"
            extra={<span className="text-xs text-gray-500">Click for details</span>}
          >
            <div className="mb-4 pb-3 border-b border-gray-100">
              <h4 className="text-sm font-medium text-gray-700 mb-2">Topics Needing Attention:</h4>
              <div className="flex flex-wrap gap-2">
                {identifyWeakestTopics().map((topic) => (
                  <Tag
                    key={topic.id}
                    color="red"
                    className="px-3 py-1 text-sm hover:bg-red-500 hover:text-white transition-colors"
                    onClick={() => handleTopicBarClick(topic)}
                    style={{
                      cursor: "pointer",
                    }}
                  >
                    {topic.name}
                  </Tag>
                ))}
                {identifyWeakestTopics().length === 0 && (
                  <span className="text-gray-500 italic text-sm">All topics are well mastered</span>
                )}
              </div>
            </div>
            <div className="space-y-3">
              {getSortedTopics().map((topic) => (
                <div
                  key={topic.id}
                  className="cursor-pointer hover:bg-gray-50 p-2 rounded-md transition-colors"
                  onClick={() => handleTopicBarClick(topic)}
                >
                  <div className="flex justify-between mb-1">
                    <span className="text-sm font-medium text-gray-800 truncate" title={topic.name}>
                      {topic.importance > 0.7 && <span className="text-yellow-500 mr-1">⭐</span>}
                      {topic.name}
                    </span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <div className="flex items-center space-x-1 w-20">
                      <span className="text-xs text-gray-500">Imp:</span>
                      <Progress
                        percent={Math.round(topic.importance * 100)}
                        size="small"
                        showInfo={false}
                        strokeColor="#1677ff"
                      />
                    </div>
                    <div className="flex-1">
                      <Progress
                        percent={Math.round(topic.masteryScore * 100)}
                        size="small"
                        format={(percent) => `${percent}%`}
                        strokeColor={getColorByMastery(topic.masteryScore)}
                      />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </Card>
        </div>
        <div className="md:col-span-3 relative">
          <div
            className="map-container relative border border-gray-200 rounded-lg overflow-hidden bg-gray-50 shadow-inner"
            style={{
              minHeight: "600px",
              height: "100%",
            }}
          >
            {chartOptions ? (
              <ReactECharts
                ref={echartsRef}
                option={chartOptions}
                style={{
                  height: "100%",
                  width: "100%",
                }}
                onEvents={handleChartEvents}
                notMerge={true}
                lazyUpdate={true}
                opts={{
                  renderer: "canvas",
                }}
              />
            ) : (
              <div className="h-full w-full flex items-center justify-center">
                <Spin size="large" tip="Initializing visualization..." />
              </div>
            )}
            {selectedNode && (
              <div className="absolute top-4 right-4 w-80 bg-white p-5 rounded-lg shadow-xl border border-gray-200 z-10">
                <h3 className="text-lg font-bold text-gray-800 mb-1">{selectedNode.name}</h3>
                <p className="text-sm text-gray-600 mb-3">
                  {selectedNode.description || "No description available"}
                </p>
                <div className="grid grid-cols-2 gap-4 mt-4">
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-sm font-medium text-gray-700">Topic Importance</span>
                      <span className="text-sm font-medium">
                        {Math.round(selectedNode.importance * 100)}%
                      </span>
                    </div>
                    <Progress
                      percent={Math.round(selectedNode.importance * 100)}
                      size="small"
                      strokeColor="#1677ff"
                    />
                  </div>
                  <div>
                    <div className="flex justify-between mb-1">
                      <span className="text-sm font-medium text-gray-700">Overall Mastery</span>
                      <span className="text-sm font-medium">
                        {Math.round(selectedNode.masteryScore * 100)}%
                      </span>
                    </div>
                    <Progress
                      percent={Math.round(selectedNode.masteryScore * 100)}
                      size="small"
                      strokeColor={getColorByMastery(selectedNode.masteryScore)}
                    />
                  </div>
                </div>
                <div className="mt-4 border-t pt-3 border-gray-100">
                  <h4 className="text-sm font-semibold mb-2 text-gray-700">Mastery Components:</h4>
                  <div className="space-y-3">
                    {selectedNode.assessment && (
                      <>
                        <div>
                          <div className="flex justify-between text-xs mb-1">
                            <span className="text-gray-600">Accuracy</span>
                            <span>{formatScore(selectedNode.assessment.accuracy)}</span>
                          </div>
                          <Progress
                            percent={Math.round(selectedNode.assessment.accuracy * 100)}
                            size="small"
                            showInfo={false}
                            strokeColor="#1677ff"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-xs mb-1">
                            <span className="text-gray-600">Depth</span>
                            <span>{formatScore(selectedNode.assessment.depth)}</span>
                          </div>
                          <Progress
                            percent={Math.round(selectedNode.assessment.depth * 100)}
                            size="small"
                            showInfo={false}
                            strokeColor="#52c41a"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-xs mb-1">
                            <span className="text-gray-600">Comprehensiveness</span>
                            <span>{formatScore(selectedNode.assessment.comprehensiveness)}</span>
                          </div>
                          <Progress
                            percent={Math.round(selectedNode.assessment.comprehensiveness * 100)}
                            size="small"
                            showInfo={false}
                            strokeColor="#fa8c16"
                          />
                        </div>
                        <div>
                          <div className="flex justify-between text-xs mb-1">
                            <span className="text-gray-600">Logical Coherence</span>
                            <span>{formatScore(selectedNode.assessment.logicalCoherence)}</span>
                          </div>
                          <Progress
                            percent={Math.round(selectedNode.assessment.logicalCoherence * 100)}
                            size="small"
                            showInfo={false}
                            strokeColor="#722ed1"
                          />
                        </div>
                      </>
                    )}
                  </div>
                </div>
                <button
                  onClick={() => setSelectedNode(null)}
                  className="mt-4 w-full px-3 py-1.5 text-sm bg-gray-100 hover:bg-gray-200 rounded transition-colors"
                >
                  Close
                </button>
              </div>
            )}
          </div>
        </div>
      </div>
      <div className="flex justify-between items-center mt-5">
        <div className="flex gap-2">
          <button
            onClick={fetchCognitiveMap}
            className="px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600 transition-colors shadow"
          >
            Refresh Map
          </button>
          <button
            onClick={() => {
              if (echartsRef.current && cognitiveMap) {
                generateChartOptions(cognitiveMap);
                echartsRef.current.getEchartsInstance().setOption(chartOptions, true);
              }
            }}
            className="px-4 py-2 bg-gray-500 text-white rounded hover:bg-gray-600 transition-colors shadow"
          >
            Reset Layout
          </button>
        </div>
        <div className="text-xs text-gray-500">
          {"Last updated: "}
          {cognitiveMap?.lastUpdated
            ? new Date(cognitiveMap.lastUpdated).toLocaleString()
            : "Not available"}
        </div>
      </div>
    </div>
  );
}
