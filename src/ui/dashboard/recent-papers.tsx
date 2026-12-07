"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import type { PaperListItem } from "@/types/paper";
/**
 * 最近阅读论文组件
 *
 * @returns 显示最近阅读的论文列表
 */
export default function RecentPapers() {
  // 最近论文列表状态
  const [recentPapers, setRecentPapers] = useState<PaperListItem[]>([]);
  // 加载状态
  const [isLoading, setIsLoading] = useState(true);
  // 获取最近阅读的论文数据
  useEffect(() => {
    const fetchRecentPapers = async () => {
      try {
        const response = await fetch("/api/papers?recent=true&limit=3");
        if (!response.ok) {
          throw new Error("Failed to fetch recent papers");
        }
        const data = await response.json();
        setRecentPapers(data.papers);
      } catch (error) {
        console.error("Error fetching recent papers:", error);
      } finally {
        setIsLoading(false);
      }
    };
    fetchRecentPapers();
  }, []);
  // 加载状态显示骨架屏
  if (isLoading) {
    return (
      <div className="bg-white shadow-md rounded-lg p-6">
        <h2 className="text-2xl font-semibold mb-4">Recently Read</h2>
        <div className="animate-pulse space-y-3">
          <div className="h-4 bg-gray-200 rounded w-3/4" />
          <div className="h-4 bg-gray-200 rounded w-2/3" />
          <div className="h-4 bg-gray-200 rounded w-3/4" />
        </div>
      </div>
    );
  }
  // 没有最近阅读的论文时返回空
  if (recentPapers.length === 0) {
    return null;
  }
  return (
    <div className="bg-white shadow-md rounded-lg p-6">
      <h2 className="text-2xl font-semibold mb-4">Recently Read</h2>
      <ul className="list-disc pl-5">
        {recentPapers.map((paper) => (
          <li key={paper.id}>
            <Link
              href={`/Q&A?paperId=${paper.id}&filePath=${paper.filePath}&fileName=${paper.originalName}&title=${paper.title}&progress=${Math.round(paper.scrollPosition)}&isVectorized=${paper.isVectorized}&namespace=${paper.namespace}`}
              className="text-blue-500 hover:underline"
            >
              <>
                <span>{paper.title}</span>
                <br />
                <span className="text-sm text-gray-500">{`Last read: ${new Date(paper.lastReadAt).toLocaleString()}`}</span>
                <span className="text-sm text-gray-500 ml-4">{`Created: ${new Date(paper.createdAt).toLocaleString()}`}</span>
                <span className="text-sm text-gray-700 font-semibold ml-4">{`Progress: ${Math.round(paper.scrollPosition)}%`}</span>
              </>
            </Link>
          </li>
        ))}
      </ul>
      <div className="mt-4">
        <Link href="/dashboard/read-history" className="text-blue-500 hover:underline">
          More
        </Link>
      </div>
    </div>
  );
}
