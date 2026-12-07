"use client";

import { useEffect, useState } from "react";
import { Spin } from "antd";
import dynamic from "next/dynamic";
// 动态导入认知地图可视化组件，避免SSR
const CognitiveMapVisualization = dynamic(
  () => import("@/ui/cognitive-map/cognitive-map-visualization"),
  {
    ssr: false,
    loading: () => (
      <div className="flex justify-center items-center h-[600px] bg-white rounded-lg shadow-sm">
        <Spin size="large" tip="Loading visualization..." />
      </div>
    ),
  },
);
export default function CognitiveMapClient({ paperId }: { paperId: string }) {
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [apiResponse, setApiResponse] = useState<any>(null);
  useEffect(() => {
    // 输出调试信息
    console.log(`CognitiveMapClient: Initializing with paperId=${paperId}`);
    if (!paperId) {
      setError("No paper ID provided");
      setIsLoading(false);
      return;
    }
    // 初始加载检查
    const checkInitialization = async () => {
      try {
        console.log(`Checking cognitive map existence for paperId=${paperId}`);
        const response = await fetch(`/api/cia?paperId=${paperId}`);
        // 记录API响应状态
        console.log(`API response status: ${response.status}`);
        if (!response.ok) {
          const errorData = await response.json().catch(() => ({}));
          console.error("API error response:", errorData);
          throw new Error(
            `Failed to load cognitive map data: ${response.status} ${response.statusText}`,
          );
        }
        const data = await response.json();
        setApiResponse(data); // 保存API响应以便调试
        console.log("API response data:", data);
        if (!data.exists) {
          // 如果认知地图不存在，触发初始化
          console.log("Cognitive map does not exist, initializing...");
          await initializeCognitiveMap();
        } else {
          console.log("Cognitive map exists, loading visualization");
        }
        setIsLoading(false);
      } catch (error) {
        console.error("Error during cognitive map initialization:", error);
        setError(error instanceof Error ? error.message : "Failed to initialize cognitive map");
        setIsLoading(false);
      }
    };
    checkInitialization();
  }, [paperId]);
  const initializeCognitiveMap = async () => {
    try {
      console.log(`Initializing cognitive map for paperId=${paperId}`);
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
      // 记录初始化响应状态
      console.log(`Initialization API response status: ${response.status}`);
      if (!response.ok) {
        const errorData = await response.json().catch(() => ({}));
        console.error("Initialization API error:", errorData);
        throw new Error(
          `Failed to initialize cognitive map: ${response.status} ${response.statusText}`,
        );
      }
      const data = await response.json();
      console.log("Initialization successful:", data);
    } catch (error) {
      console.error("Error during map initialization:", error);
      throw new Error(error instanceof Error ? error.message : "Initialization failed");
    }
  };
  if (error) {
    return (
      <div className="bg-white rounded-lg shadow-sm p-6">
        <div className="text-center text-red-500">
          <h3 className="text-lg font-medium">Error</h3>
          <p>{error}</p>
          <div className="mt-2 p-4 bg-gray-100 rounded text-left text-xs overflow-auto max-h-32">
            <pre>{apiResponse ? JSON.stringify(apiResponse, null, 2) : "No API response data"}</pre>
          </div>
          <button
            onClick={() => window.location.reload()}
            className="mt-4 px-4 py-2 bg-blue-500 text-white rounded hover:bg-blue-600"
          >
            Try Again
          </button>
        </div>
      </div>
    );
  }
  if (isLoading) {
    return (
      <div className="flex justify-center items-center h-[600px] bg-white rounded-lg shadow-sm">
        <Spin size="large" tip="Initializing cognitive map..." />
      </div>
    );
  }
  return (
    <div className="bg-white rounded-lg shadow-sm">
      <CognitiveMapVisualization paperId={paperId} />
    </div>
  );
}
