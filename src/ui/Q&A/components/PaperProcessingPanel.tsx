"use client";

/**
 * 论文处理面板组件
 * 当论文需要处理（向量化）时显示的提示面板
 */
import React from "react";
import { Button } from "antd";
/**
 * 论文处理面板组件
 * 显示论文处理状态和处理按钮
 *
 * @param onProcess - 点击处理按钮时触发的函数
 * @param isProcessing - 指示论文是否正在处理中
 * @returns 论文处理面板UI组件
 */
export function PaperProcessingPanel({
  onProcess,
  isProcessing,
}: {
  onProcess: () => void;
  isProcessing: boolean;
}) {
  return (
    <div className="bg-yellow-50 p-4 rounded-md shadow-sm mb-4">
      <h3 className="text-lg font-semibold mb-2">Paper Processing Required</h3>
      <p className="mb-3">
        This paper needs to be processed before you can ask questions about it.
      </p>
      <Button type="primary" onClick={onProcess} loading={isProcessing} className="w-full">
        {isProcessing ? "Processing..." : "Process Paper for Q&A"}
      </Button>
    </div>
  );
}
