/**
 * Next.js 中间件配置模块
 * 该模块配置应用的路由中间件，用于处理认证和路由保护
 */ import NextAuth from "next-auth";
import { authConfig } from "./auth.config";
// 导出NextAuth认证中间件
export default NextAuth(authConfig).auth;
// 中间件匹配配置
export const config = {
  // 定义中间件应用的路由模式
  // 排除了API路由、静态资源、图片和SVG/JPG文件
  matcher: ["/((?!api|_next/static|_next/image|.*\\.svg|.*\\.jpg$).*)"],
};
