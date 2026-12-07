"use client";

/**
 * 聊天机器人组件
 * 提供与论文内容交互的AI聊天界面
 */
import React, { useRef, useEffect } from "react";
import { useReading } from "@/contexts/ReadingContext";
import { ChatProvider, useChat } from "@/contexts/ChatContext";
// 组件导入
import { ChatHeader } from "./components/ChatHeader";
import { PaperProcessingPanel } from "./components/PaperProcessingPanel";
import { MessageList } from "./components/MessageList";
import { SelectedTextPanel } from "./components/SelectedTextPanel";
import { ChatInputArea } from "./components/ChatInputArea";
import { RecommendedQuestions } from "./components/RecommendedQuestions";
import type { TextAreaRef } from "antd/es/input/TextArea";
/**
 * 内部聊天组件
 * 使用上下文提供的状态和功能实现聊天界面
 *
 * @param paperId - 论文ID
 */
function ChatBotInner({ paperId }: { paperId: string }) {
  // DOM引用
  const inputRef = useRef<TextAreaRef>(null);
  const chatContainerRef = useRef<HTMLDivElement>(null);
  // 使用阅读上下文
  const { state: readingState } = useReading();
  const { progress, selectedText } = readingState;
  // 使用聊天上下文
  const {
    state,
    sendMessage,
    editMessage,
    saveEditedMessage,
    cancelEditing,
    regenerateMessage,
    cancelGeneration,
    setInputValue,
    setUnderstandingLevel,
    setAppending,
    processVector,
    handleSelectedText,
    clearSelectedText,
    selectRecommendedQuestion,
    cancelQuestionLoading,
  } = useChat();
  /**
   * 处理键盘事件
   * 支持Enter发送消息和Escape取消编辑
   */
  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === "Enter" && !e.shiftKey) {
      e.preventDefault();
      if (state.editingIndex !== -1) {
        saveEditedMessage();
      } else if (state.inputValue.trim()) {
        sendMessage(state.inputValue);
      }
    } else if (e.key === "Escape") {
      if (state.editingIndex !== -1) {
        cancelEditing();
      }
    }
  };
  /**
   * 聚焦到输入框
   * 当编辑状态变化时自动聚焦
   */
  useEffect(() => {
    const timer = setTimeout(() => {
      if (inputRef.current) {
        inputRef.current.focus();
      }
    }, 100);
    return () => clearTimeout(timer);
  }, [state.editingIndex]);
  /**
   * 确保消息列表保持在底部
   * 当消息更新时自动滚动到底部
   */
  useEffect(() => {
    if (chatContainerRef.current) {
      const container = chatContainerRef.current;
      const chatContainer = container.querySelector(".chat-container");
      if (chatContainer && chatContainer instanceof HTMLElement) {
        console.log("Scrolling chat container to bottom on message update");
        try {
          chatContainer.scrollTo({
            top: chatContainer.scrollHeight,
            behavior: "smooth",
          });
        } catch (e) {
          chatContainer.scrollTop = chatContainer.scrollHeight;
        }
      }
    }
  }, [state.messages]);
  console.log(state);
  return (
    <>
      <ChatHeader
        logo={
          <div className="flex items-center">
            <img src="/logo.svg" alt="SmartRead" className="h-8 mr-2" />
          </div>
        }
        progress={progress}
        paperId={paperId}
      />
      {!state.isVectorized && (
        <PaperProcessingPanel onProcess={processVector} isProcessing={state.isVectorizing} />
      )}
      <div ref={chatContainerRef} className="flex flex-col flex-1 space-y-4 h-full overflow-hidden">
        <MessageList
          messages={state.messages}
          onEditMessage={editMessage}
          onRegenerateMessage={regenerateMessage}
          isProcessing={state.isProcessing}
          setSelectedText={handleSelectedText}
        />
        {selectedText && (
          <SelectedTextPanel
            value={selectedText}
            onChange={handleSelectedText}
            isAppending={state.isAppending}
            onModeToggle={() => setAppending(!state.isAppending)}
            onClear={clearSelectedText}
          />
        )}
        <ChatInputArea
          ref={inputRef}
          inputValue={state.inputValue}
          onInputChange={setInputValue}
          understandingLevel={state.understandingLevel}
          onLevelChange={(level) => setUnderstandingLevel(level)}
          onSend={() => sendMessage(state.inputValue)}
          onCancelGeneration={cancelGeneration}
          onSaveEdit={saveEditedMessage}
          onCancelEdit={cancelEditing}
          isVectorized={state.isVectorized}
          isProcessing={state.isProcessing}
          isEditing={state.editingIndex !== -1}
          onKeyDown={handleKeyDown}
        />
        {(state.isLoadingQuestions || state.recommendedQuestions.length > 0) && (
          <RecommendedQuestions
            questions={state.recommendedQuestions}
            isLoading={state.isLoadingQuestions}
            onSelectQuestion={selectRecommendedQuestion}
            isVectorized={state.isVectorized}
            onCancelLoading={cancelQuestionLoading}
          />
        )}
      </div>
    </>
  );
}
/**
 * 聊天机器人外层组件
 * 提供ChatProvider上下文，包装内部聊天组件
 *
 * @param props - 聊天机器人属性
 * @returns 聊天机器人组件
 */
export default function ChatBot({
  logo,
  paperId,
  vectorized,
  namespace,
}: {
  logo?: React.ReactNode;
  paperId: string;
  vectorized?: boolean;
  namespace?: string;
}) {
  return (
    <ChatProvider paperId={paperId} initialVectorized={vectorized} namespace={namespace}>
      <ChatBotInner paperId={paperId} />
    </ChatProvider>
  );
}
