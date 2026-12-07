/**
 * 认证页面布局组件
 * 提供统一的认证相关页面（登录、注册、密码找回等）的布局结构
 */
import Link from "next/link";
import Image from "next/image";
/**
 * 认证页面布局组件
 * 包含Logo、标题、内容区域和页脚链接
 *
 * @param title - 页面标题
 * @param children - 子组件内容
 * @param footerLinks - 页脚链接数组
 * @returns 认证页面布局组件
 */
interface AuthPageLayoutProps {
  title: string;
  children: React.ReactNode;
  footerLinks: { href: string; text: string }[];
}

const AuthPageLayout = ({ title, children, footerLinks }: AuthPageLayoutProps) => {
  return (
    <div className="flex items-center justify-center min-h-screen bg-gray-100">
      <div className="w-full max-w-md p-8 space-y-6 bg-white rounded-lg shadow-md">
        <div className="flex justify-center">
          <Image
            src="/logo.svg"
            alt="SmartRead Logo"
            width={48}
            height={12}
            className="w-48 h-12"
          />
        </div>
        <h2 className="text-2xl font-bold text-center text-blue-600">{title}</h2>
        {children}
        <div className="flex justify-between text-sm">
          {footerLinks.map((link, index) => (
            <Link key={index} href={link.href} className="text-blue-600 hover:underline">
              {link.text}
            </Link>
          ))}
        </div>
      </div>
    </div>
  );
};
export default AuthPageLayout;
