"use client";

/**
 * 推荐问题组件
 * 显示系统生成的推荐问题列表，供用户选择提问
 */
import React from "react";
import { Button } from "antd";
import type { RecommendedQuestion } from "@/types/cognitive-map";
/**
 * 推荐问题组件
 * 显示系统生成的相关问题建议，并允许用户点击选择
 *
 * @param questions - 生成的推荐问题列表
 * @param isLoading - 是否正在加载推荐问题
 * @param onSelectQuestion - 用户选择问题时的回调函数
 * @param isVectorized - 指示论文是否已向量化
 * @param onCancelLoading - 取消加载推荐问题的回调函数
 * @returns 推荐问题UI组件
 */
export function RecommendedQuestions({
  questions,
  isLoading,
  onSelectQuestion,
  isVectorized,
  onCancelLoading,
}: {
  questions: RecommendedQuestion[];
  isLoading: boolean;
  onSelectQuestion: (question: string) => void;
  isVectorized: boolean;
  onCancelLoading: () => void;
}) {
  if (!questions.length && !isLoading) return null;
  /**
   * 渲染问题列表
   * 展示问题及其类型、相关主题和难度等标签
   */
  const renderQuestionsList = () => {
    return (
      <ul className="list-disc pl-5">
        {questions.map((question, index) => (
          <li key={index} className="mb-3">
            <div>
              <Button
                type="link"
                onClick={() => onSelectQuestion(question.question)}
                disabled={!isVectorized}
                className="p-0 text-left flex items-start"
              >
                <span className="underline">{question.question}</span>
              </Button>
              <div className="flex flex-wrap gap-1 mt-1 ml-1">
                <span className="text-xs px-2 py-0.5 bg-blue-100 rounded-full">
                  {question.type}
                </span>
                {question.relatedTopics.slice(0, 2).map((topic, i) => (
                  <span key={i} className="text-xs px-2 py-0.5 bg-green-100 rounded-full">
                    {topic}
                  </span>
                ))}
                <span className="text-xs px-2 py-0.5 bg-yellow-100 rounded-full">
                  {"Difficulty: "}
                  {Math.round(question.difficulty * 10) / 10}
                </span>
              </div>
              <div className="text-xs text-gray-500 mt-1 ml-1">{question.rationale}</div>
            </div>
          </li>
        ))}
      </ul>
    );
  };
  /**
   * 渲染加载状态
   * 显示加载动画和取消加载按钮
   */
  const renderLoadingState = () => {
    return (
      <div className="flex flex-col items-center py-4">
        <div className="flex justify-center mb-3">
          <div className="w-2 h-2 bg-gray-500 rounded-full animate-bounce mr-1" />
          <div
            className="w-2 h-2 bg-gray-500 rounded-full animate-bounce mr-1"
            style={{
              animationDelay: "0.2s",
            }}
          />
          <div
            className="w-2 h-2 bg-gray-500 rounded-full animate-bounce"
            style={{
              animationDelay: "0.4s",
            }}
          />
        </div>
        {onCancelLoading && (
          <Button size="small" onClick={onCancelLoading} className="mt-2">
            Skip loading recommendations
          </Button>
        )}
      </div>
    );
  };
  return (
    <div className="bg-white p-4 rounded-md shadow-sm">
      <h3 className="text-lg font-semibold mb-2">Recommended Questions</h3>
      {isLoading ? renderLoadingState() : renderQuestionsList()}
    </div>
  );
}
