import CognitiveMapClient from "@/ui/cognitive-map/cognitive-map-client";
import CognitiveMapHeader from "@/ui/cognitive-map/cognitive-map-header";
import prisma from "@/lib/prisma";
import { formatDistanceToNow } from "date-fns";
import ErrorMessage from "@/ui/cognitive-map/error-message";
import { auth } from "@/auth";
/**
 * 论文认知地图页面
 *
 * 此组件展示论文的认知地图及相关信息，包括阅读进度、处理状态等
 * 通过认知地图可视化用户对论文的理解进度和知识点掌握情况
 */
export const metadata = {
  title: "Paper Understanding Progress | SmartRead",
  description: "Track your understanding of academic papers through an interactive cognitive map.",
};
/**
 * 服务端获取论文详细信息
 * @param paperId 论文ID
 * @param userId 用户ID
 * @returns 论文信息对象或null（如果未找到）
 */
async function getPaperInfo(paperId: string, userId: string) {
  try {
    console.log(`Attempting to fetch paper with ID: ${paperId} for user: ${userId}`);
    const paper = await prisma.paper.findUnique({
      where: {
        id: paperId,
        userId: userId, // 添加用户ID约束确保只返回当前用户的论文
      },

      select: {
        id: true,
        title: true,
        description: true,
        totalPages: true,
        scrollPosition: true,
        readingTime: true,
        lastReadAt: true,
        isVectorized: true,
        vectorizedAt: true,
      },
    });
    console.log("Prisma query result:", paper);
    return paper;
  } catch (error) {
    console.error("Error fetching paper:", error);
    return null;
  }
}
/**
 * 认知地图页面组件（服务端渲染）
 * 展示论文认知地图及相关信息
 * @param searchParams 包含paperId的URL参数
 */
export default async function CognitiveMapPage({
  searchParams,
}: {
  searchParams: Promise<{ paperId?: string }>;
}) {
  // 获取当前登录用户
  const session = await auth();
  const userId = session?.user?.id;
  console.log("Search params:", searchParams);
  const { paperId } = await searchParams;
  console.log(`Extracted paperId: ${paperId}, User ID: ${userId}`);
  // 如果用户未登录，显示错误
  if (!userId) {
    console.log("No authenticated user found");
    return (
      <ErrorMessage
        title="Authentication Required"
        message="You need to be logged in to view cognitive maps."
      />
    );
  }
  // 如果没有提供paperId，显示错误信息而不是重定向
  if (!paperId) {
    console.log("No paperId provided in URL");
    return (
      <ErrorMessage
        title="Missing Paper ID"
        message="A Paper ID is required to view the cognitive map. Please select a paper from your dashboard or return to your reading session."
      />
    );
  }
  // 获取论文信息
  const paper = await getPaperInfo(paperId, userId);
  console.log("Retrieved paper:", paper);
  if (!paper) {
    console.log(`Paper not found with ID: ${paperId} for user: ${userId}`);
    return (
      <ErrorMessage
        title="Paper Not Found"
        message="We couldn't find a paper with the provided ID. Please check the ID or select a different paper."
      />
    );
  }
  // 计算阅读时间（小时和分钟）
  const hours = Math.floor(paper.readingTime / 3600);
  const minutes = Math.floor((paper.readingTime % 3600) / 60);
  const readingTimeText = `${hours > 0 ? `${hours}h ` : ""}${minutes}m`;
  return (
    <div className="min-h-screen bg-gray-50">
      <CognitiveMapHeader
        title={paper.title}
        description={`Track your learning journey through ${paper.title}`}
      />
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8 mt-20">
        <div className="bg-white rounded-lg shadow-sm p-6 mb-8">
          <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
            <div>
              <h2 className="text-xl font-semibold text-gray-900 mb-4">{paper.title}</h2>
              {paper.description && (
                <p className="text-gray-600 mb-4 line-clamp-3">{paper.description}</p>
              )}
              <div className="space-y-2">
                <div className="flex items-center text-sm text-gray-500">
                  <svg
                    className="w-5 h-5 mr-2"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 6v6m0 0v6m0-6h6m-6 0H6"
                    />
                  </svg>
                  <span>
                    {paper.totalPages}
                    {" pages total"}
                  </span>
                </div>
                <div className="flex items-center text-sm text-gray-500">
                  <svg
                    className="w-5 h-5 mr-2"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z"
                    />
                  </svg>
                  <span>
                    {"Total reading time: "}
                    {readingTimeText}
                  </span>
                </div>
                <div className="flex items-center text-sm text-gray-500">
                  <svg
                    className="w-5 h-5 mr-2"
                    fill="none"
                    stroke="currentColor"
                    viewBox="0 0 24 24"
                  >
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M8 7V3m8 4V3m-9 8h10M5 21h14a2 2 0 002-2V7a2 2 0 00-2-2H5a2 2 0 00-2 2v12a2 2 0 002 2z"
                    />
                  </svg>
                  <span>
                    {"Last read: "}
                    {formatDistanceToNow(paper.lastReadAt, {
                      addSuffix: true,
                    })}
                  </span>
                </div>
              </div>
            </div>
            <div className="border-t md:border-t-0 md:border-l border-gray-200 pt-4 md:pt-0 md:pl-6">
              <h3 className="text-lg font-medium text-gray-900 mb-4">Reading Progress</h3>
              <div className="space-y-4">
                <div>
                  <div className="flex justify-between text-sm text-gray-500 mb-1">
                    <span>Reading Progress</span>
                    <span>{Math.round(paper.scrollPosition)}%</span>
                  </div>
                  <div className="w-full bg-gray-200 rounded-full h-2">
                    <div
                      className="bg-blue-600 h-2 rounded-full"
                      style={{
                        width: `${paper.scrollPosition}%`,
                      }}
                    />
                  </div>
                </div>
                <div className="flex items-center">
                  <div
                    className={`w-2 h-2 rounded-full mr-2 ${paper.isVectorized ? "bg-green-500" : "bg-yellow-500"}`}
                  />
                  <span className="text-sm text-gray-600">
                    {paper.isVectorized ? "Paper processed for Q&A" : "Processing for Q&A..."}
                  </span>
                </div>
                {paper.vectorizedAt && (
                  <div className="text-xs text-gray-500">
                    {"Processed on: "}
                    {paper.vectorizedAt.toLocaleDateString()}
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
        <CognitiveMapClient paperId={paperId} />
      </div>
    </div>
  );
}
