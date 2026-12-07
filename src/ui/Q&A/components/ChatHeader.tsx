"use client";

/**
 * 聊天头部组件
 * 展示应用Logo、认知地图链接和阅读进度
 */
import React from "react";
import { Button } from "antd";
import Link from "next/link";
/**
 * 聊天头部组件
 * 显示应用Logo、指向认知地图的链接以及当前阅读进度
 *
 * @param logo - 显示的Logo组件
 * @param progress - 当前阅读进度（百分比）
 * @param paperId - 当前论文ID，用于构建认知地图链接
 * @returns 聊天头部UI组件
 */
export function ChatHeader({
  logo,
  progress,
  paperId,
}: {
  logo: React.ReactNode;
  progress: number;
  paperId: string;
}) {
  console.log(`ChatHeader: Rendering with paperId=${paperId}`);
  return (
    <div className="flex justify-between items-center mb-8">
      <div className="flex items-center">
        {logo}
        {paperId ? (
          <Link
            href={`/cognitive-map?paperId=${paperId}`}
            className="ml-4 px-4 py-2 bg-blue-600 text-white text-sm rounded hover:bg-blue-700"
          >
            View Cognitive Map
          </Link>
        ) : (
          <Button disabled={true} className="ml-4" size="small">
            Cognitive Map Not Available
          </Button>
        )}
      </div>
      <div className="text-gray-700 font-semibold">
        {"Current Reading Progress: "}
        <span id="show-progress">{progress}</span>%
      </div>
    </div>
  );
}
