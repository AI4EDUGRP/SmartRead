"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
/**
 * 导航链接组件
 *
 * @param href - 链接目标路径
 * @param children - 链接内容
 * @returns 带有激活状态样式的导航链接
 */
export default function NavLink({ href, children }: { href: string; children: React.ReactNode }) {
  // 获取当前路径用于确定链接是否处于活动状态
  const pathname = usePathname();
  const isActive = pathname === href;
  return (
    <Link href={href} replace={true}>
      <li
        className={`p-4 text-lg font-semibold mb-2 ${isActive ? "bg-blue-100 text-blue-600" : "bg-gray-200 text-gray-700 hover:bg-blue-100 hover:text-blue-600"} transition-colors duration-300`}
      >
        {children}
      </li>
    </Link>
  );
}
