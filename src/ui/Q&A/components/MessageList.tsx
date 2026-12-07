"use client";

import type { ChatMessage } from "@/types/chat";
/**
 * 消息列表组件
 * 显示聊天对话中的所有消息，包括用户和AI回复
 */
import React, { useEffect, useRef } from "react";
import { Bubble } from "@ant-design/x";
import { Button, Popconfirm, Avatar } from "antd";
import { EditOutlined, RedoOutlined } from "@ant-design/icons";
import MarkdownContent from "./MarkdownContent";
/**
 * 渲染用户消息内容
 * 包括消息文本、理解级别和选中文本标签
 *
 * @param message - 用户消息对象
 * @param setSelectedText - 设置选中文本的回调函数
 * @returns 格式化的用户消息内容
 */
const renderUserContent = (message: ChatMessage, setSelectedText: (text: string) => void) => {
  return (
    <div className={message.isBeingEdited ? "border-l-4 border-blue-500 pl-2" : ""}>
      {message.message}
      {(message.selectedText || message.understandingLevel) && (
        <div className="mt-2 text-xs text-gray-500 border-t border-gray-200 pt-1">
          {message.understandingLevel && (
            <span className="mr-2 px-1.5 py-0.5 bg-gray-200 rounded-sm">
              {message.understandingLevel === "simple" ? "Simple" : "Deep"}
            </span>
          )}
          {message.selectedText && message.selectedText.length > 0 && (
            <span
              className="px-1.5 py-0.5 bg-blue-100 rounded-sm cursor-pointer"
              onClick={(e) => {
                e.stopPropagation();
                setSelectedText(message.selectedText || "");
              }}
              title="Click to use this selected text"
            >
              Selected text (
              {message.selectedText.length > 20
                ? message.selectedText.substring(0, 20) + "..."
                : message.selectedText}
              )
            </span>
          )}
        </div>
      )}
    </div>
  );
};
/**
 * 消息列表组件
 * 显示聊天对话中的消息，并处理消息滚动、编辑和重新生成功能
 *
 * @param messages - 消息数组
 * @param onEditMessage - 编辑消息的回调函数
 * @param onRegenerateMessage - 重新生成消息的回调函数
 * @param isProcessing - 是否正在处理消息
 * @param setSelectedText - 设置选中文本的回调函数
 * @returns 消息列表UI组件
 */
export function MessageList({
  messages,
  onEditMessage,
  onRegenerateMessage,
  isProcessing,
  setSelectedText,
}: {
  messages: ChatMessage[];
  onEditMessage: (index: number) => void;
  onRegenerateMessage: (index: number) => void;
  isProcessing: boolean;
  setSelectedText: (text: string) => void;
}) {
  const containerRef = useRef<HTMLDivElement>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  // 保存前一次消息长度，用于检测新消息添加
  const prevMessagesLengthRef = useRef(messages.length);
  // 保存最新AI消息的ID和内容长度，用于检测消息内容更新
  const lastAiMessageRef = useRef({
    id: "",
    contentLength: 0,
  });
  // 追踪用户是否已经滚动查看历史消息
  const userHasScrolledUpRef = useRef(false);
  // 追踪是否是初始加载
  const isInitialLoadRef = useRef(true);
  /**
   * 判断是否是最新的用户消息
   * @param index - 消息索引
   * @returns 是否是最新用户消息
   */
  const isLatestUserMessage = (index: number) => {
    const userMessages = messages.filter((msg) => msg.status === "local");
    return (
      userMessages.length > 0 &&
      index === messages.findIndex((msg) => msg.id === userMessages[userMessages.length - 1].id)
    );
  };
  /**
   * 判断是否是最新的AI消息
   * @param index - 消息索引
   * @returns 是否是最新AI消息
   */
  const isLatestAiMessage = (index: number) => {
    return index === messages.length - 1 && messages[index].status === "remote";
  };
  /**
   * 检查是否已滚动到底部
   * @returns 是否在底部位置
   */
  const isAtBottom = () => {
    if (!containerRef.current) return true;
    const { scrollTop, scrollHeight, clientHeight } = containerRef.current;
    // 允许一点误差，如果在底部30px范围内就认为是在底部
    return Math.abs(scrollHeight - scrollTop - clientHeight) < 30;
  };
  /**
   * 滚动到底部
   * @param smooth - 是否使用平滑滚动
   */
  const scrollToBottom = (smooth = true) => {
    // 只有用户没有向上滚动或者初始加载时才滚动到底部
    if (!userHasScrolledUpRef.current || isInitialLoadRef.current) {
      if (containerRef.current) {
        try {
          containerRef.current.scrollTo({
            top: containerRef.current.scrollHeight,
            behavior: smooth ? "smooth" : "auto",
          });
        } catch (e) {
          // 如果smooth滚动不支持，使用普通滚动
          containerRef.current.scrollTop = containerRef.current.scrollHeight;
        }
      }
      // 也尝试使用messagesEndRef滚动
      if (messagesEndRef.current) {
        messagesEndRef.current.scrollIntoView({
          behavior: smooth ? "smooth" : "auto",
          block: "end",
        });
      }
    }
  };
  /**
   * 处理滚动事件
   * 追踪用户是否向上滚动查看历史消息
   */
  const handleScroll = () => {
    if (containerRef.current) {
      // 如果不在底部，设置用户已向上滚动标志
      if (!isAtBottom()) {
        userHasScrolledUpRef.current = true;
      } else {
        // 如果回到底部，重置标志
        userHasScrolledUpRef.current = false;
      }
    }
  };
  // 构建Bubble.List需要的items
  const bubbleItems = messages.map((message, index) => {
    const isUser = message.status === "local";
    const avatarSrc = message.avatar || (isUser ? "/user-avatar.jpg" : "/chatbot.svg");
    // 避免使用key属性，将id作为Bubble组件的其他属性
    const item = {
      role: isUser ? "user" : "ai",
      content:
        message.status === "loading" && !message.message ? (
          <div className="flex items-center">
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
        ) : isUser ? (
          renderUserContent(message, setSelectedText)
        ) : (
          <MarkdownContent content={message.message} />
        ),
      avatar: <Avatar src={avatarSrc} alt={isUser ? "User avatar" : "AI avatar"} size={32} />,
      placement: (isUser ? "end" : "start") as "end" | "start",
      variant: "filled" as const,
      shape: "round" as const,
      loading: message.status === "loading" && !message.message,
      footer: isUser ? (
        <div className="flex justify-end space-x-2">
          {isLatestUserMessage(index) ? (
            <Button
              type="text"
              size="small"
              icon={<EditOutlined />}
              onClick={() => onEditMessage(index)}
              disabled={isProcessing}
              className="text-xs px-1 py-0 h-5 hover:bg-gray-100"
            />
          ) : (
            <Popconfirm
              title="This will reset subsequent conversation. Continue?"
              onConfirm={() => onEditMessage(index)}
              okText="Yes"
              cancelText="No"
            >
              <Button
                type="text"
                size="small"
                icon={<EditOutlined />}
                disabled={isProcessing}
                className="text-xs px-1 py-0 h-5 hover:bg-gray-100"
              />
            </Popconfirm>
          )}
        </div>
      ) : (
        message.status === "remote" &&
        index > 1 && (
          <div className="flex space-x-2">
            {isLatestAiMessage(index) ? (
              <Button
                type="text"
                size="small"
                icon={<RedoOutlined />}
                onClick={() => onRegenerateMessage(index)}
                disabled={isProcessing}
                className="text-xs px-1 py-0 h-5 hover:bg-gray-100"
                title="Regenerate"
              />
            ) : (
              <Popconfirm
                title="This will reset subsequent conversation. Continue?"
                onConfirm={() => onRegenerateMessage(index)}
                okText="Yes"
                cancelText="No"
              >
                <Button
                  type="text"
                  size="small"
                  icon={<RedoOutlined />}
                  disabled={isProcessing}
                  className="text-xs px-1 py-0 h-5 hover:bg-gray-100"
                  title="Regenerate"
                />
              </Popconfirm>
            )}
          </div>
        )
      ),
      className: `${message.isBeingEdited ? "bubble-editing" : ""}`,
    };
    return item;
  });
  /**
   * 检查消息更新并自动滚动
   * 当有新消息或AI回复更新时，根据用户滚动状态决定是否滚动到底部
   */
  useEffect(() => {
    // 检测是否有新消息添加
    const hasNewMessage = messages.length > prevMessagesLengthRef.current;
    if (hasNewMessage) {
      // 新消息来时，检查是否在底部或用户发送的消息
      const newMessageIsFromUser = messages[messages.length - 1]?.status === "local";
      // 如果是用户发送的新消息，或者用户正在查看底部，则滚动到底部
      if (newMessageIsFromUser || !userHasScrolledUpRef.current) {
        scrollToBottom();
      }
    }
    prevMessagesLengthRef.current = messages.length;
    // 检查最后一条AI消息是否有内容更新
    const aiMessages = messages.filter((msg) => msg.role === "ai");
    if (aiMessages.length > 0) {
      const lastAiMessage = aiMessages[aiMessages.length - 1];
      if (lastAiMessage) {
        const messageChanged =
          lastAiMessageRef.current.id !== lastAiMessage.id ||
          lastAiMessageRef.current.contentLength !== lastAiMessage.message.length;
        // 只有当用户没有向上滚动时，才在AI消息更新时滚动到底部
        if (messageChanged && !userHasScrolledUpRef.current) {
          scrollToBottom();
          // 更新引用
          lastAiMessageRef.current = {
            id: lastAiMessage.id,
            contentLength: lastAiMessage.message.length,
          };
        } else if (messageChanged) {
          // 如果用户已滚动，只更新引用但不滚动
          lastAiMessageRef.current = {
            id: lastAiMessage.id,
            contentLength: lastAiMessage.message.length,
          };
        }
      }
    }
  }, [messages]);
  /**
   * 初始加载时滚动到底部
   * 确保组件首次渲染时消息显示在底部
   */
  useEffect(() => {
    // 使用a RAF和setTimeout确保DOM已完全渲染
    requestAnimationFrame(() => {
      isInitialLoadRef.current = true;
      scrollToBottom(false);
      // 再次尝试滚动，确保所有内容都已加载
      setTimeout(() => {
        scrollToBottom(false);
        // 初始加载完成后设置标志
        isInitialLoadRef.current = false;
      }, 300);
    });
    // 不再需要定时检查和滚动
    return () => {};
  }, []);
  return (
    <div
      className="chat-container flex-1 overflow-y-auto px-4 pt-4"
      ref={containerRef}
      onScroll={handleScroll}
    >
      {messages.length === 0 ? (
        <div className="flex justify-center items-center h-full text-gray-400">No messages yet</div>
      ) : (
        <>
          <Bubble.List items={bubbleItems} />
          <div
            ref={messagesEndRef}
            style={{
              height: 1,
              width: "100%",
            }}
          />
        </>
      )}
    </div>
  );
}
