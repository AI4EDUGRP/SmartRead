import Image from "next/image";
import NavLink from "./nav-link";
import { auth, signOut } from "@/auth";
import { Popconfirm } from "antd";
/**
 * 侧边导航栏组件
 *
 * 此组件提供应用的主要导航结构，显示在仪表盘左侧
 * 包含应用logo、导航链接和用户信息/退出登录选项
 * 作为服务器组件，可以直接获取用户会话信息
 */ /**
 * 侧边导航栏组件
 *
 * @returns 渲染固定在左侧的导航栏，包含导航链接和用户信息
 */
export default async function SideNav() {
  // 获取当前用户会话信息
  const session = await auth();
  const username = session?.user?.name || "User";
  return (
    <div className="w-64 bg-white shadow-lg h-screen flex flex-col justify-between fixed">
      <div>
        <div className="p-4">
          <Image
            src="/logo.svg"
            width={48}
            height={48}
            alt="SmartRead Logo"
            className="w-48 h-12 mb-8"
          />
          <nav>
            <ul>
              <NavLink href="/dashboard">Home</NavLink>
              <NavLink href="/dashboard/read-history">Read History</NavLink>
            </ul>
          </nav>
        </div>
      </div>
      <div className="p-4">
        <div className="flex items-center space-x-4">
          <Image
            src="/user-avatar.jpg"
            alt="User Avatar"
            width={40}
            height={40}
            className="h-10 w-10 rounded-full"
          />
          <div>
            <p className="text-gray-700 font-semibold">{username}</p>
            <Popconfirm
              title="Are you sure you want to sign out?"
              onConfirm={async function onConfirm() {
                "use server";
                await signOut();
              }}
              okText="Yes"
              cancelText="No"
            >
              <a className="text-blue-600 hover:underline text-sm cursor-pointer">Sign Out</a>
            </Popconfirm>
          </div>
        </div>
      </div>
    </div>
  );
}
