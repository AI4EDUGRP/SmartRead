import Image from "next/image";
import UploadPaper from "@/ui/dashboard/upload-paper";
import RecentPapers from "@/ui/dashboard/recent-papers";
/**
 * 主页面/仪表盘组件
 *
 * 此组件是用户登录后的主页面，展示系统logo、上传论文功能和最近的论文列表
 * 作为用户与系统交互的主入口，提供直观的界面让用户管理和访问他们的论文
 */
const HomePage = () => {
  return (
    <div className="container flex h-full flex-col items-center justify-center mx-auto p-4 bg-gray-100">
      <div className="w-full max-w-4xl bg-white shadow-md rounded-lg p-6 mb-8">
        <div className="text-center mb-8">
          <Image
            src="/logo.svg"
            alt="SmartRead Logo"
            width={64}
            height={16}
            className="mx-auto w-64 h-16"
          />
          <p
            className="text-xl mt-6 font-light text-gray-700"
            style={{
              fontFamily: "Georgia, serif",
            }}
          >
            SmartRead: A tool to support you in understanding academic papers
          </p>
        </div>
        <UploadPaper />
        <RecentPapers />
      </div>
    </div>
  );
};
export default HomePage;
