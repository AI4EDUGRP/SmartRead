import QuesAnsCon from "@/ui/Q&A/ques-ans-con";
import Image from "next/image";
import Link from "next/link";
/**
 * 问答页面组件
 *
 * 此页面提供论文内容的问答功能，用户可以针对特定论文提出问题并获取回答
 * 需要通过URL参数传入paperId和filePath以正确加载论文内容
 * 如果缺少必要参数，将显示错误提示并引导用户返回仪表盘
 */ /**
 * 论文问答页面组件
 * @param searchParams 包含paperId和filePath的URL参数
 */
export default async function QuestionAnswerPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | undefined>>;
}) {
  // 记录服务器端收到的参数，便于调试
  console.log("QuestionAnswerPage - searchParams:", searchParams);
  // 检查是否有必要的参数
  const { paperId, filePath } = await searchParams;
  const hasPaperId = !!paperId;
  const hasFilePath = !!filePath;
  // 如果缺少必要参数，显示错误信息
  if (!hasPaperId || !hasFilePath) {
    return (
      <div className="flex h-full min-h-screen bg-gray-100 justify-center items-center">
        <div className="bg-white p-8 rounded-lg shadow-md max-w-md w-full">
          <div className="flex justify-center mb-6">
            <Image src="/logo.svg" width={120} height={30} alt="SmartRead Logo" />
          </div>
          <h1 className="text-2xl font-bold text-center mb-4">Missing Required Parameters</h1>
          <div className="bg-yellow-50 border-l-4 border-yellow-400 p-4 mb-6">
            <p className="text-yellow-700">
              {!hasPaperId && !hasFilePath
                ? "Missing both Paper ID and File Path."
                : !hasPaperId
                  ? "Missing Paper ID."
                  : "Missing File Path."}
            </p>
          </div>
          <p className="text-gray-600 mb-6">
            To use the Q&A feature, you need to select a paper from your dashboard.
          </p>
          <div className="flex justify-center">
            <Link
              href="/dashboard"
              className="bg-blue-600 text-white px-6 py-2 rounded hover:bg-blue-700"
            >
              Go to Dashboard
            </Link>
          </div>
        </div>
      </div>
    );
  }
  // 如果有所有必要参数，则正常渲染QA界面
  return (
    <div className="flex h-full min-h-screen bg-gray-100">
      <QuesAnsCon
        logo={
          <Image
            src="/logo.svg"
            width={48}
            height={12}
            alt="SmartRead Logo"
            className="w-48 h-12"
          />
        }
      />
    </div>
  );
}
