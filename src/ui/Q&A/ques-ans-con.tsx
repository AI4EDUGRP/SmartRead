"use client";

/**
 * 问答界面容器组件
 * 提供PDF查看器和聊天机器人的集成界面
 */
import { useEffect } from "react";
import ChatBot from "./chat-bot";
import PdfViewer from "./pdf-viewer";
import { useSearchParams } from "next/navigation";
import { ReadingProvider, useReading } from "@/contexts/ReadingContext";
import { SessionManagerProvider } from "@/contexts/SessionManagerContext";
/**
 * 问答界面内容组件
 * 包含PDF查看器和聊天机器人的主内容区域
 *
 * @param props - 组件属性，包含论文信息和UI配置
 * @returns 问答界面内容组件
 */
interface QuesAnsConContentProps {
  paperId: string | null;
  filePath: string | null;
  fileName: string | null;
  title: string | null;
  urlProgress: string | null;
  isVectorized: boolean;
  namespace: string | null;
  logo?: React.ReactNode;
}

function QuesAnsConContent({
  paperId,
  filePath,
  fileName,
  title,
  isVectorized,
  namespace,
  logo,
}: QuesAnsConContentProps) {
  const { endReadingSession } = useReading();
  /**
   * 更新总阅读时间
   * 记录用户阅读论文的总时间
   *
   * @param pid - 论文ID
   */
  async function updateTotalReadingTime(pid: string) {
    if (!pid) {
      console.error("Cannot update reading time: No paperId provided");
      return;
    }
    try {
      // 使用navigator.sendBeacon在页面卸载时可靠传输数据
      if (typeof navigator !== "undefined" && "sendBeacon" in navigator) {
        const endpoint = `/api/papers/${pid}/update-reading-time`;
        const blob = new Blob([], {
          type: "application/json",
        });
        const result = navigator.sendBeacon(endpoint, blob);
        console.log(
          `QuesAnsCon: Reading time update request sent: ${result ? "success" : "failed"}`,
        );
        return;
      }
      // 正常操作时使用常规fetch（非页面卸载期间）
      const response = await fetch(`/api/papers/${pid}/update-reading-time`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        keepalive: true,
      });
      const data = await response.json();
      console.log("QuesAnsCon: Reading time updated successfully", data);
      return data;
    } catch (error) {
      console.error("QuesAnsCon: Error updating reading time:", error);
    }
  }
  /**
   * 处理页面退出
   * 结束阅读会话并更新阅读时间
   */
  const handlePageExit = async () => {
    if (!paperId) return;
    console.log("QuesAnsCon: Page exit detected, updating reading time...");
    try {
      // 首先结束阅读会话 - 这将更新持续时间
      await endReadingSession();
      // 小延迟确保阅读会话已结束并且数据库已更新
      await new Promise((resolve) => setTimeout(resolve, 100));
      // 然后更新总阅读时间
      await updateTotalReadingTime(paperId);
    } catch (error) {
      console.error("Error during page exit handler:", error);
      // 即使结束会话失败，仍尝试更新阅读时间
      if (paperId) updateTotalReadingTime(paperId);
    }
  };
  /**
   * 处理beforeunload事件和组件卸载
   * 在用户关闭页面或离开组件时保存阅读状态
   */
  useEffect(() => {
    // 处理beforeunload事件，用于用户关闭标签/窗口时
    const handleBeforeUnload = (event: BeforeUnloadEvent) => {
      if (paperId) {
        console.log("QuesAnsCon: beforeunload event triggered");
        try {
          // 使用sendBeacon作为页面卸载期间发送数据的最可靠方式
          const endpoint = `/api/papers/${paperId}/update-reading-time`;
          if (typeof navigator !== "undefined" && "sendBeacon" in navigator) {
            const blob = new Blob([], {
              type: "application/json",
            });
            navigator.sendBeacon(endpoint, blob);
            console.log("QuesAnsCon: Reading time update sent via sendBeacon");
          }
        } catch (error) {
          console.error("Error during beforeunload handler:", error);
        }
      }
    };
    // 添加事件监听器
    window.addEventListener("beforeunload", handleBeforeUnload);
    // 组件卸载时的清理函数
    return () => {
      window.removeEventListener("beforeunload", handleBeforeUnload);
      // 正常组件卸载（应用内导航）
      if (paperId) {
        console.log("QuesAnsCon: Component unmounting normally");
        handlePageExit();
      }
    };
  }, [paperId, endReadingSession]);
  return (
    <>
      <div id="content" className="w-2/3 h-full p-8 bg-white shadow-lg overflow-auto">
        {filePath ? (
          <PdfViewer
            paper={{
              paperId,
              filePath: filePath || null,
              fileName: fileName || null,
              title: title || null,
            }}
          />
        ) : (
          <div className="flex h-full items-center justify-center text-gray-500">
            <div className="text-center">
              <h2 className="text-xl font-semibold mb-2">No PDF Specified</h2>
              <p>Please select a paper from the dashboard.</p>
            </div>
          </div>
        )}
      </div>
      <div className="w-1/3 p-8 bg-gray-50 shadow-lg fixed right-0 top-0 h-screen flex flex-col">
        <ChatBot logo={logo} paperId={paperId!} vectorized={isVectorized} namespace={namespace!} />
      </div>
    </>
  );
}
/**
 * 问答界面外层容器组件
 * 提供上下文提供者包装和参数处理
 *
 * @param logo - Logo组件
 * @returns 问答界面容器组件
 */
function QuesAnsCon({ logo }: { logo?: React.ReactNode }) {
  const params = useSearchParams();
  // 从URL参数中获取论文信息
  const paperId = params.get("paperId");
  const filePath = params.get("filePath");
  const fileName = params.get("fileName");
  const title = params.get("title");
  const urlProgress = params.get("progress");
  const isVectorized = params.get("isVectorized") === "true";
  const namespace = params.get("namespace");
  // 获取初始进度，优先从URL获取
  const initialProgress = urlProgress ? parseInt(urlProgress) : 0;
  return (
    <SessionManagerProvider paperId={paperId || null}>
      <ReadingProvider initialProgress={initialProgress} paperId={paperId || null}>
        <QuesAnsConContent
          paperId={paperId}
          filePath={filePath}
          fileName={fileName}
          title={title}
          urlProgress={urlProgress}
          isVectorized={isVectorized}
          namespace={namespace}
          logo={logo}
        />
      </ReadingProvider>
    </SessionManagerProvider>
  );
}
export default QuesAnsCon;
