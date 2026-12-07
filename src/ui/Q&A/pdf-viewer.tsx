"use client";

/**
 * PDF查看器组件
 * 提供PDF文档的渲染、滚动跟踪和文本选择功能
 */
import { useState, useEffect, useRef } from "react";
import { Document, Page, pdfjs } from "react-pdf";
import { useReading } from "@/contexts/ReadingContext";
import "react-pdf/dist/Page/TextLayer.css";
import "react-pdf/dist/Page/AnnotationLayer.css";
// 设置PDF.js工作线程路径
pdfjs.GlobalWorkerOptions.workerSrc = `/pdf.worker.min.mjs`;
/**
 * PDF查看器组件
 * 用于显示PDF论文并处理阅读交互
 *
 * @param paper - 论文信息对象
 * @returns PDF查看器UI组件
 */
interface PdfViewerPaper {
  paperId: string | null;
  filePath: string | null;
  fileName: string | null;
  title: string | null;
}

function PdfViewer({ paper }: { paper: PdfViewerPaper }) {
  const { state, updateProgress, selectText, startReadingSession } = useReading();
  const [numPages, setNumPages] = useState<number>(); // 总页数
  const [isInitialScroll, setIsInitialScroll] = useState(true); // 是否为初始滚动
  const [isLoading, setIsLoading] = useState(true); // 是否正在加载
  const [renderedPages, setRenderedPages] = useState(0); // 已渲染页数
  const [isScrollEnabled, setIsScrollEnabled] = useState(false); // 是否启用滚动
  // 在顶层定义所有需要的ref
  const sessionStarted = useRef(false); // 阅读会话是否已开始
  const metadataChecked = useRef(false); // 元数据是否已检查
  const scrollRAFRef = useRef<number | null>(null); // 滚动动画帧引用
  const lastProgressRef = useRef(state.progress); // 上次进度
  const lastSyncTimeRef = useRef(0); // 上次同步时间
  /**
   * 当论文ID变化时重置检查状态
   */
  useEffect(() => {
    if (paper.paperId) {
      // 当论文ID变化时，重置检查状态
      metadataChecked.current = false;
      sessionStarted.current = false;
    }
  }, [paper.paperId]);
  /**
   * 单独的useEffect专门用于检查和提取元数据
   */
  useEffect(() => {
    // 只有当有有效的论文ID且尚未检查过元数据时才执行
    if (paper.paperId && !metadataChecked.current) {
      metadataChecked.current = true;
      // 执行元数据检查
      checkAndExtractMetadata().catch((err) => {
        metadataChecked.current = false; // 如果出错，允许重试
      });
    }
  }, [paper.paperId, paper.fileName, paper.title, paper.filePath]);
  /**
   * 启动阅读会话 - 简化为一个简单的useEffect
   */
  useEffect(() => {
    // 只在首次挂载且有有效论文ID时执行
    if (!sessionStarted.current && paper.paperId && paper.title) {
      sessionStarted.current = true;
      // 直接调用startReadingSession (元数据提取已在单独的useEffect中处理)
      startReadingSession()
        .then(() => console.log(`[PDF] 阅读会话启动成功`))
        .catch((err) => {
          console.error(`[PDF] 阅读会话启动失败:`, err);
          sessionStarted.current = false; // 如果启动失败，允许重试
        });
    }
  }, [paper.paperId, paper.title, startReadingSession]);
  /**
   * 检查并提取元数据
   * 如果文件名与标题相同，则可能需要从PDF中提取元数据
   */
  const checkAndExtractMetadata = async () => {
    if (!paper.paperId || !paper.fileName || !paper.title || !paper.filePath) {
      return;
    }
    // 从文件名中提取不带扩展名的部分
    const fileNameWithoutExt = paper.fileName.replace(/\.[^/.]+$/, "");
    /**
     * 标准化字符串以进行比较（转小写，移除特殊字符）
     */
    const normalizeString = (str: string) => {
      return str
        .toLowerCase()
        .replace(/[^\w\s]/g, "")
        .trim();
    };
    const normalizedFileName = normalizeString(fileNameWithoutExt);
    const normalizedTitle = normalizeString(paper.title);
    // 检查：如果标题就是文件名，则需要提取元数据
    const needsExtraction = normalizedFileName === normalizedTitle;
    if (needsExtraction) {
      try {
        // 确保文件路径正确 - 处理为相对于public目录的路径
        let pdfUrl = paper.filePath || "";
        // 从URL中提取路径部分
        if (pdfUrl.includes("://")) {
          const urlObj = new URL(pdfUrl);
          pdfUrl = urlObj.pathname;
        }
        // 确保路径不以/开头(相对于public目录)
        if (pdfUrl.startsWith("/")) {
          pdfUrl = pdfUrl.substring(1);
        }
        // 调用元数据提取API
        const response = await fetch("/api/extract-paper-metadata", {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            paperId: paper.paperId,
            pdfUrl: pdfUrl,
          }),
        });
        if (response.ok) {
          const data = await response.json();
          // 如果提取成功且标题变化，刷新页面以显示新标题
          if (data.success && data.title && data.title !== paper.title) {
            window.location.reload();
          }
        }
      } catch (error) {
        console.error("元数据提取失败:", error);
      }
    }
  };
  /**
   * 初始化滚动容器
   */
  useEffect(() => {
    const contentEl = document.getElementById("content");
    if (!contentEl) return;
    contentEl.style.overflow = isLoading || !isScrollEnabled ? "hidden" : "auto";
  }, [isLoading, isScrollEnabled]);
  /**
   * 初始滚动到保存的位置
   * 在PDF完全加载后恢复之前的阅读位置
   */
  useEffect(() => {
    if (!isLoading && isInitialScroll && numPages && renderedPages === numPages) {
      const contentEl = document.getElementById("content");
      if (!contentEl) return;
      // 使用requestAnimationFrame确保在渲染周期中平滑滚动
      requestAnimationFrame(() => {
        const scrollHeight = contentEl.scrollHeight - contentEl.clientHeight;
        const scrollPosition = state.progress > 0 ? (state.progress / 100) * scrollHeight : 0;
        // 先禁用动画滚动到接近位置
        contentEl.style.scrollBehavior = "auto";
        contentEl.scrollTop = scrollPosition;
        // 短暂延迟后再启用平滑滚动并微调位置
        setTimeout(() => {
          contentEl.style.scrollBehavior = "smooth";
          contentEl.scrollTop = scrollPosition;
          // 启用滚动功能
          setIsScrollEnabled(true);
          setIsInitialScroll(false);
        }, 100);
      });
    }
  }, [numPages, state.progress, isInitialScroll, isLoading, renderedPages]);
  /**
   * 设置滚动监听器和进度同步
   * 监听滚动事件并更新阅读进度，同时定期同步到服务器
   */
  useEffect(() => {
    const contentEl = document.getElementById("content");
    if (!contentEl) return;
    // 使用顶层定义的ref
    lastProgressRef.current = state.progress;
    /**
     * 使用requestAnimationFrame处理滚动，提高流畅性
     */
    const handleScroll = () => {
      // 取消前一个动画帧请求
      if (scrollRAFRef.current) {
        cancelAnimationFrame(scrollRAFRef.current);
      }
      // 在下一个动画帧更新进度
      scrollRAFRef.current = requestAnimationFrame(() => {
        if (!isScrollEnabled || isInitialScroll) return;
        const scrolled = contentEl.scrollTop;
        const maxScroll = contentEl.scrollHeight - contentEl.clientHeight;
        if (maxScroll <= 0) return;
        // 计算进度百分比，使用小数点后1位以提高精度但不过度更新
        const exactProgress = (scrolled / maxScroll) * 100;
        const newProgress = Math.min(100, Math.max(0, Math.round(exactProgress)));
        // 立即更新UI上的进度，无论值是否发生变化
        updateProgress(newProgress);
        // 仅当进度值变化较大时才记录和同步到服务器
        if (Math.abs(newProgress - lastProgressRef.current) >= 1) {
          lastProgressRef.current = newProgress;
          // 限制API调用频率 - 每2秒最多调用一次
          const now = Date.now();
          if (now - lastSyncTimeRef.current > 2000 && state.readingLogId) {
            lastSyncTimeRef.current = now;
            // 直接调用API同步进度 - 只更新endPosition，不更新duration
            fetch(`/api/reading-logs/${state.readingLogId}`, {
              method: "PATCH",
              headers: {
                "Content-Type": "application/json",
              },
              body: JSON.stringify({
                endPosition: newProgress,
                updatePaper: true,
              }),
            })
              .then((response) => {
                if (!response.ok) {
                  console.error(`[PDF] 进度同步失败: ${response.status}`);
                }
              })
              .catch((err) => console.error("[PDF] 进度同步出错:", err));
          }
        }
      });
    };
    // 添加滚动事件监听器，不进行节流以确保响应速度
    contentEl.addEventListener("scroll", handleScroll, {
      passive: true,
    });
    // 设置定期检查，确保即使没有滚动也能更新进度
    const interval = setInterval(() => {
      if (state.isReading && state.readingLogId && !isInitialScroll && isScrollEnabled) {
        handleScroll();
      }
    }, 5000);
    // 清理函数
    return () => {
      contentEl.removeEventListener("scroll", handleScroll);
      clearInterval(interval);
      if (scrollRAFRef.current) {
        cancelAnimationFrame(scrollRAFRef.current);
      }
    };
  }, [
    isScrollEnabled,
    isInitialScroll,
    state.progress,
    state.readingLogId,
    state.isReading,
    updateProgress,
  ]);
  /**
   * 处理文本选择
   * 监测用户选择PDF文本并更新到聊天上下文
   */
  useEffect(() => {
    const handleTextSelection = () => {
      const selection = window.getSelection();
      if (!selection || selection.rangeCount === 0) return;
      // 检查选择是否在PDF文档内
      const pdfDocument = document.querySelector(".react-pdf__Document");
      if (!pdfDocument) return;
      if (pdfDocument.contains(selection.anchorNode) && pdfDocument.contains(selection.focusNode)) {
        const selectedText = selection.toString().trim();
        if (selectedText) {
          selectText(selectedText);
        }
      }
    };
    document.addEventListener("mouseup", handleTextSelection);
    return () => document.removeEventListener("mouseup", handleTextSelection);
  }, [selectText]);
  /**
   * 更新论文元数据
   * 保存论文的总页数到数据库
   *
   * @param totalPages - PDF文档的总页数
   */
  const updatePaper = async (totalPages: number) => {
    if (!paper.paperId) return;
    try {
      const updateResponse = await fetch(`/api/papers/${paper.paperId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          totalPages,
        }),
      });
    } catch (error) {
      console.error("[PDF] 更新论文元数据出错:", error);
    }
  };
  /**
   * 优化文档加载和页面渲染
   * 处理PDF文档加载成功事件
   *
   * @param numPages - PDF文档的总页数
   */
  const handleDocumentLoadSuccess = ({ numPages }: { numPages: number }) => {
    setNumPages(numPages);
    setIsLoading(false);
    if (paper.paperId) {
      updatePaper(numPages).then(() => {
        // 当更新论文页数成功后，检查是否需要提取元数据
        if (metadataChecked.current === false) {
          metadataChecked.current = true;
          checkAndExtractMetadata().catch((err) => {
            console.error("[PDF:META] 文档加载后元数据检查失败:", err);
          });
        }
      });
    }
  };
  /**
   * 获取预览URL，确保正确处理
   * 构建完整的PDF文件URL
   *
   * @returns 完整的PDF文件URL
   */
  const getPreviewUrl = () => {
    if (!paper.filePath) return "";
    // 检查路径是否已包含完整URL
    if (paper.filePath.startsWith("http")) {
      return `/api/files${paper.filePath}`;
    }
    // 否则添加基础URL
    return `/api/files${paper.filePath}`;
  };
  /**
   * 跟踪页面渲染进度
   * 单个页面渲染成功时更新计数器
   */
  const handlePageRenderSuccess = () => {
    setRenderedPages((prev) => {
      const newValue = prev + 1;
      return newValue;
    });
  };
  return (
    <div className="flex-1">
      <Document
        className="flex flex-col items-center"
        file={getPreviewUrl()}
        onLoadSuccess={handleDocumentLoadSuccess}
      >
        {numPages &&
          Array.from(new Array(numPages)).map((_, index) => (
            <Page
              key={index}
              className="w-fit"
              width={1000}
              pageNumber={index + 1}
              onRenderSuccess={handlePageRenderSuccess}
            />
          ))}
      </Document>
    </div>
  );
}
export default PdfViewer;
