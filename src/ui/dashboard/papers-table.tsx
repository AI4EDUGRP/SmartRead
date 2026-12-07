"use client";

import { useEffect, useState } from "react";
import { Table, Pagination, Spin, Typography, Tag, Button } from "antd";
import { FileTextOutlined, ClockCircleOutlined } from "@ant-design/icons";
import Link from "next/link";
import type { TableColumnsType } from "antd";
import type { PaperListItem, Pagination as PaginationData } from "@/types/paper";
/**
 * 论文表格组件
 *
 * 展示用户所有论文的列表，提供分页、进度显示和继续阅读功能
 * 支持数据加载状态、空数据处理和分页请求
 */
const { Text } = Typography;
/**
 * 论文表格组件
 *
 * @param initialPapers - 初始论文数据
 * @param initialPagination - 初始分页数据
 * @returns 论文列表表格组件
 */
export default function PapersTable({
  initialPapers,
  initialPagination,
}: {
  initialPapers: PaperListItem[];
  initialPagination: PaginationData;
}) {
  // 论文列表状态
  const [papers, setPapers] = useState(initialPapers);
  // 分页信息状态
  const [pagination, setPagination] = useState(initialPagination);
  // 加载状态
  const [loading, setLoading] = useState(false);
  // Dates are formatted in the browser's locale/timezone, which the server can't know:
  // render them only after hydration to avoid a server/client text mismatch.
  const [mounted, setMounted] = useState(false);
  useEffect(() => setMounted(true), []);
  /**
   * 获取指定页码的论文数据
   *
   * @param page - 页码
   * @param pageSize - 每页记录数
   */
  const fetchPapers = async (page: number, pageSize: number) => {
    setLoading(true);
    try {
      const response = await fetch(`/api/papers?page=${page}&pageSize=${pageSize}`);
      if (!response.ok) {
        throw new Error("Failed to fetch papers");
      }
      const data = await response.json();
      // 处理API返回的论文数据，确保符合接口要求
      // 保留scrollPosition原值，因为它表示实际的进度百分比
      const processedPapers = data.papers.map((paper: PaperListItem) => ({
        ...paper,
        description: paper.description || "",
        namespace: paper.namespace || "",
        // 确保日期是字符串格式
        lastReadAt:
          typeof paper.lastReadAt === "string"
            ? paper.lastReadAt
            : new Date(paper.lastReadAt).toISOString(),
        createdAt:
          typeof paper.createdAt === "string"
            ? paper.createdAt
            : new Date(paper.createdAt).toISOString(),
        // 确保保留原始的scrollPosition
        scrollPosition: paper.scrollPosition,
      }));
      setPapers(processedPapers);
      setPagination(data.pagination);
    } catch (error) {
      console.error("Error fetching papers:", error);
    } finally {
      setLoading(false);
    }
  };
  /**
   * 处理分页变化
   *
   * @param page - 新的页码
   * @param pageSize - 新的每页大小
   */
  const handlePageChange = (page: number, pageSize: number) => {
    fetchPapers(page, pageSize);
  };
  /**
   * 获取论文的阅读进度百分比
   *
   * 直接使用scrollPosition作为进度百分比
   * 而不是将scrollPosition与totalPages进行比率计算
   *
   * @param scrollPosition - 滚动位置百分比
   * @returns 论文阅读进度百分比
   */
  const getProgress = (scrollPosition: number) => {
    return scrollPosition > 0 ? Math.min(Math.round(scrollPosition), 100) : 0;
  };
  /**
   * 创建论文问答页面链接
   *
   * @param paper - 论文对象
   * @param progress - 阅读进度百分比
   * @returns 格式化后的链接URL
   */
  const createQALink = (paper: PaperListItem, progress: number) => {
    // 使用URLSearchParams确保所有参数都正确编码
    const params = new URLSearchParams();
    params.append("paperId", paper.id);
    params.append("filePath", paper.filePath);
    params.append("fileName", paper.originalName);
    params.append("title", paper.title);
    params.append("progress", progress.toString());
    params.append("isVectorized", paper.isVectorized.toString());
    // 只有在namespace存在时才添加
    if (paper.namespace) {
      params.append("namespace", paper.namespace);
    }
    return `/Q&A?${params.toString()}`;
  };
  // 表格列配置
  const columns: TableColumnsType<PaperListItem> = [
    {
      title: "Title",
      dataIndex: "title",
      key: "title",
      render: (text: string, record: PaperListItem) => (
        <div>
          <Text strong={true}>{text || "Untitled Paper"}</Text>
          {record.isVectorized && (
            <Tag
              color="green"
              style={{
                marginLeft: 8,
              }}
            >
              Processed
            </Tag>
          )}
        </div>
      ),
    },
    {
      title: "Last Read",
      dataIndex: "lastReadAt",
      key: "lastReadAt",
      render: (date: string) => (
        <span>
          <ClockCircleOutlined
            style={{
              marginRight: 8,
            }}
          />
          {mounted ? new Date(date).toLocaleString() : null}
        </span>
      ),
    },
    {
      title: "Progress",
      key: "progress",
      render: (_: unknown, record: PaperListItem) => {
        const progress = getProgress(record.scrollPosition);
        return (
          <div>
            <div className="w-full bg-gray-200 rounded-full h-2.5">
              <div
                className="bg-blue-600 h-2.5 rounded-full"
                style={{
                  width: `${progress}%`,
                }}
              />
            </div>
            <Text className="text-xs mt-1">{progress}% completed</Text>
          </div>
        );
      },
    },
    {
      title: "Actions",
      key: "actions",
      render: (_: unknown, record: PaperListItem) => {
        const progress = getProgress(record.scrollPosition);
        return (
          <Link href={createQALink(record, progress)}>
            <Button type="primary" icon={<FileTextOutlined />}>
              Continue Reading
            </Button>
          </Link>
        );
      },
    },
  ];
  return (
    <Spin spinning={loading}>
      <Table
        dataSource={papers}
        columns={columns}
        rowKey="id"
        pagination={false}
        locale={{
          emptyText: "No reading history found",
        }}
      />
      {pagination.total > 0 && (
        <div className="mt-4 flex justify-end">
          <Pagination
            current={pagination.currentPage}
            total={pagination.total}
            pageSize={pagination.pageSize}
            onChange={handlePageChange}
            showSizeChanger={true}
            showTotal={(total) => `Total ${total} papers`}
          />
        </div>
      )}
    </Spin>
  );
}
