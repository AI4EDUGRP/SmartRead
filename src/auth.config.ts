/**
 * NextAuth 认证配置模块
 * 该模块定义了应用的认证配置，包括页面路由、认证回调和提供商设置
 */ import type { NextAuthConfig } from "next-auth";

export const authConfig = {
  // 自定义认证页面路径
  pages: {
    signIn: "/login",
  },
  callbacks: {
    /**
     * 授权回调函数
     * 用于判断用户是否有权限访问特定页面
     * @param auth - 认证信息
     * @param request - 请求信息，包含目标URL
     * @returns 布尔值表示是否允许访问或重定向响应
     */ authorized({ auth, request: { nextUrl } }) {
      const isLoggedIn = !!auth?.user;
      const isOnProtected = !nextUrl.pathname.startsWith("/login");
      if (isOnProtected) {
        if (isLoggedIn) return true;
        return false; // 重定向到登录页
      } else if (isLoggedIn) {
        return Response.redirect(new URL("/", nextUrl));
      }
      return true;
    },
  },
  providers: [],
  trustHost: true,
} satisfies NextAuthConfig;
