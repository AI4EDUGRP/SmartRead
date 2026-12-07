"use client";

/**
 * 聊天输入区域组件
 * 包含输入框、发送按钮和理解级别选择器
 */
import React, { forwardRef } from "react";
import { Input, Button, Select } from "antd";
import { SendOutlined, EditOutlined, CloseOutlined } from "@ant-design/icons";
import type { TextAreaRef } from "antd/es/input/TextArea";
import type { UnderstandingLevel } from "@/types/chat";

export interface ChatInputAreaProps {
  inputValue: string;
  onInputChange: (value: string) => void;
  understandingLevel: UnderstandingLevel;
  onLevelChange: (level: UnderstandingLevel) => void;
  onSend: () => void;
  onCancelGeneration: () => void;
  onSaveEdit: () => void;
  onCancelEdit: () => void;
  isVectorized: boolean;
  isProcessing: boolean;
  isEditing: boolean;
  onKeyDown: (e: React.KeyboardEvent<HTMLTextAreaElement>) => void;
}
/**
 * 聊天输入区域组件
 * 提供消息输入、发送功能，以及理解级别选择
 *
 * @param props - 组件属性
 * @param ref - 输入框的引用
 * @returns 聊天输入区域UI组件
 */
export const ChatInputArea = forwardRef<TextAreaRef, ChatInputAreaProps>(
  (
    {
      inputValue,
      onInputChange,
      understandingLevel,
      onLevelChange,
      onSend,
      onCancelGeneration,
      onSaveEdit,
      onCancelEdit,
      isVectorized,
      isProcessing,
      isEditing,
      onKeyDown,
    },
    ref,
  ) => {
    return (
      <div className="flex space-x-2 items-center chat-input-area">
        <div className="flex flex-col">
          <label className="text-xs text-gray-500 mb-1">Understanding Level</label>
          <Select
            value={understandingLevel}
            style={{
              width: 100,
            }}
            onChange={(value) => onLevelChange(value)}
            disabled={!isVectorized || isProcessing}
            size="middle"
          >
            <Select.Option value="simple">Simple</Select.Option>
            <Select.Option value="deep">Deep</Select.Option>
          </Select>
        </div>
        <div className="flex-1">
          <div className="flex items-center w-full">
            <Input.TextArea
              ref={ref}
              value={inputValue}
              onChange={(e) => onInputChange(e.target.value)}
              onKeyDown={onKeyDown}
              placeholder={
                isEditing
                  ? "Edit your message..."
                  : isVectorized
                    ? "Ask a question about the paper..."
                    : "Process the paper to enable Q&A"
              }
              autoSize={{
                minRows: 1,
                maxRows: 5,
              }}
              disabled={!isVectorized || isProcessing}
              className="flex-1 rounded-r-none"
            />
            <Button
              type="primary"
              onClick={isEditing ? onSaveEdit : onSend}
              disabled={!isVectorized || isProcessing || !inputValue.trim()}
              className="rounded-l-none h-auto"
              icon={isEditing ? <EditOutlined /> : <SendOutlined />}
            />
            {isProcessing && onCancelGeneration && (
              <Button
                type="default"
                onClick={onCancelGeneration}
                className="ml-1"
                icon={<CloseOutlined />}
              >
                Stop
              </Button>
            )}
            {isEditing && onCancelEdit && (
              <Button
                type="default"
                onClick={onCancelEdit}
                className="ml-1"
                icon={<CloseOutlined />}
              >
                Cancel
              </Button>
            )}
          </div>
          {isEditing && (
            <div className="flex items-center text-xs text-blue-600 mt-1">
              <EditOutlined className="mr-1" />
              {" Editing message"}
            </div>
          )}
        </div>
      </div>
    );
  },
);
ChatInputArea.displayName = "ChatInputArea";
