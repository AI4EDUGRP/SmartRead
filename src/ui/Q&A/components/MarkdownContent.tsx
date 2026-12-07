"use client";

/**
 * Markdown内容组件
 * 提供高级Markdown渲染能力，支持代码高亮、KaTeX公式和引用标记
 */
import React from "react";
import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";
import remarkMath from "remark-math";
import rehypeKatex from "rehype-katex";
import { PrismLight as SyntaxHighlighter } from "react-syntax-highlighter";
import { vscDarkPlus } from "react-syntax-highlighter/dist/cjs/styles/prism";
import rehypeRaw from "rehype-raw";
import "katex/dist/katex.min.css";
/**
 * 处理引用标记
 * 识别并为文本中的引用添加特殊样式标记
 *
 * @param content - 原始内容文本
 * @returns 处理后带有引用标记的内容
 */
const processCitations = (content: string) => {
  // 正则表达式匹配英文格式的引用:
  // - (Page X, Line Y)
  // - (Section: "text snippet")
  // - 也匹配页码范围如 (Pages 5-7)
  const citationRegex =
    /\((?:Page\s+\d+(?:[,-]\s*\d+)?(?:,\s+Line\s+\d+(?:[,-]\s*\d+)?)?|Pages\s+\d+(?:[,-]\s*\d+)?|Section:\s+"[^)"]+")\)/g;
  // 为引用添加特殊标记，以便在组件中设置样式
  return content.replace(citationRegex, (match: string) => {
    return `<span class="citation">${match}</span>`;
  });
};
/**
 * Markdown内容组件
 * 使用ReactMarkdown渲染Markdown文本，提供丰富的格式化和样式
 *
 * @param content - 要渲染的Markdown文本
 * @returns 样式化的Markdown渲染组件
 */
const MarkdownContent = ({ content }: { content: string }) => {
  // 处理内容以高亮引用
  const processedContent = processCitations(content);
  return (
    <div className="markdown-body prose dark:prose-invert max-w-none">
      <ReactMarkdown
        remarkPlugins={[remarkGfm, remarkMath]}
        rehypePlugins={[rehypeKatex, rehypeRaw]}
        components={{
          // 代码块渲染
          code({ node, className, children, ...props }) {
            const match = /language-(\w+)/.exec(className || "");
            return match ? (
              <SyntaxHighlighter
                style={vscDarkPlus}
                language={match[1]}
                PreTag="div"
                {...(props as object)}
              >
                {String(children).replace(/\n$/, "")}
              </SyntaxHighlighter>
            ) : (
              <code className={`${className} p-1 rounded bg-gray-100 dark:bg-gray-800`} {...props}>
                {children}
              </code>
            );
          },
          // 自定义span组件处理引用
          span({ node, className, children, ...props }) {
            if (className === "citation") {
              return (
                <span
                  className="inline-block px-1.5 py-0.5 mx-0.5 bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200 rounded text-xs font-mono border border-blue-200 dark:border-blue-800 hover:bg-blue-200 dark:hover:bg-blue-800 transition-colors cursor-help"
                  title="Source citation from paper"
                  {...props}
                >
                  {children}
                </span>
              );
            }
            return (
              <span className={className} {...props}>
                {children}
              </span>
            );
          },
          // 表格样式
          table({ node, ...props }) {
            return (
              <div className="overflow-x-auto my-4">
                <table
                  className="min-w-full divide-y divide-gray-300 border border-gray-300"
                  {...props}
                />
              </div>
            );
          },
          // 表头样式
          thead({ node, ...props }) {
            return <thead className="bg-gray-50 dark:bg-gray-700" {...props} />;
          },
          // 表体样式
          tbody({ node, ...props }) {
            return <tbody className="divide-y divide-gray-200 dark:divide-gray-700" {...props} />;
          },
          // 表格行样式
          tr({ node, ...props }) {
            return <tr className="hover:bg-gray-50 dark:hover:bg-gray-800" {...props} />;
          },
          // 表头单元格样式
          th({ node, ...props }) {
            return (
              <th
                className="py-3.5 px-4 text-left text-sm font-semibold text-gray-900 dark:text-gray-100"
                {...props}
              />
            );
          },
          // 表格单元格样式
          td({ node, ...props }) {
            return (
              <td
                className="whitespace-nowrap py-2 px-4 text-sm text-gray-500 dark:text-gray-400"
                {...props}
              />
            );
          },
          // 段落样式
          p({ node, ...props }) {
            return <p className="my-4 leading-7 text-base" {...props} />;
          },
          // 一级标题样式
          h1({ node, ...props }) {
            return (
              <h1
                className="text-3xl font-bold mt-8 mb-4 pb-2 border-b border-gray-200 dark:border-gray-700"
                {...props}
              />
            );
          },
          // 二级标题样式
          h2({ node, ...props }) {
            return <h2 className="text-2xl font-bold mt-8 mb-3" {...props} />;
          },
          // 三级标题样式
          h3({ node, ...props }) {
            return <h3 className="text-xl font-bold mt-6 mb-3" {...props} />;
          },
          // 无序列表样式
          ul({ node, ...props }) {
            return <ul className="list-disc pl-6 my-4" {...props} />;
          },
          // 有序列表样式
          ol({ node, ...props }) {
            return <ol className="list-decimal pl-6 my-4" {...props} />;
          },
          // 列表项样式
          li({ node, ...props }) {
            return <li className="my-1" {...props} />;
          },
          // 引用块样式
          blockquote({ node, ...props }) {
            return (
              <blockquote
                className="border-l-4 border-gray-300 dark:border-gray-700 pl-4 py-1 my-4 text-gray-600 dark:text-gray-400 italic"
                {...props}
              />
            );
          },
          // 链接样式
          a({ node, ...props }) {
            return (
              <a
                className="text-blue-600 hover:underline"
                target="_blank"
                rel="noopener noreferrer"
                {...props}
              />
            );
          },
          // 图片样式
          img({ node, ...props }) {
            return (
              <div className="flex justify-center my-4">
                <img className="max-w-full rounded" alt="" {...props} />
              </div>
            );
          },
        }}
      >
        {processedContent}
      </ReactMarkdown>
    </div>
  );
};
export default MarkdownContent;
