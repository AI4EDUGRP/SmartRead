"use client";

/**
 * 选中文本面板组件
 * 显示从论文中选中的文本，并提供编辑和模式切换功能
 */
import React from "react";
import { Input, Button } from "antd";
/**
 * 选中文本面板组件
 * 允许用户查看、编辑从论文中选中的文本，并在追加/选择模式间切换
 *
 * @param value - 选中的文本内容
 * @param onChange - 当文本内容变化时的处理函数
 * @param isAppending - 当前是否处于追加模式
 * @param onModeToggle - 切换追加/选择模式的处理函数
 * @param onClear - 清除选中文本的处理函数
 * @returns 选中文本面板UI组件
 */
export function SelectedTextPanel({
  value,
  onChange,
  isAppending,
  onModeToggle,
  onClear,
}: {
  value: string;
  onChange: (text: string) => void;
  isAppending: boolean;
  onModeToggle: () => void;
  onClear: () => void;
}) {
  if (!value) return null;
  return (
    <div className="bg-white p-4 rounded-md shadow-sm" data-selected-text-area="true">
      <h3 className="text-lg font-semibold mb-2">Selected Text</h3>
      <div className="h-32 flex flex-col">
        <Input.TextArea
          value={value}
          onChange={(e) => onChange(e.target.value)}
          rows={4}
          className="flex-1"
          placeholder="Selected text from the paper..."
          autoSize={{
            minRows: 4,
            maxRows: 8,
          }}
          style={{
            resize: "vertical",
          }}
          onClick={(e) => e.stopPropagation()}
          onMouseDown={(e) => e.stopPropagation()}
        />
        <div className="flex justify-between items-center mt-2">
          <Button type="link" onClick={onClear} className="self-end">
            Clear
          </Button>
          <Button type="link" onClick={onModeToggle}>
            <span
              style={{
                color: isAppending ? "red" : "",
              }}
            >
              {isAppending ? "Appending Mode" : "Selection Mode"}
            </span>
          </Button>
        </div>
      </div>
    </div>
  );
}
