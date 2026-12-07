/**
 * NextAuth 认证实现模块
 * 该模块配置和导出NextAuth认证功能，包括登录、登出和会话管理
 */ import NextAuth from "next-auth";
import { authConfig } from "./auth.config";
import Credentials from "next-auth/providers/credentials";
import bcrypt from "bcryptjs";
import prisma from "@/lib/prisma";
import { z } from "zod";
import { passwordRegex } from "@/lib/regexp";
/**
 * 根据电子邮件获取用户信息
 * @param email - 用户电子邮件
 * @returns 用户对象或undefined（如果用户不存在）
 */ async function getUser(email: string) {
  try {
    const user = await prisma.user.findMany({
      where: {
        email,
      },
    });
    return user[0];
  } catch (error) {
    console.error("Failed to fetch user:", error);
    throw new Error("Failed to fetch user.");
  }
}
export const { auth, signIn, signOut } = NextAuth({
  ...authConfig,
  providers: [
    Credentials({
      /**
       * 凭证验证函数
       * 验证用户提供的电子邮件和密码
       * @param credentials - 包含电子邮件和密码的凭证对象
       * @returns 验证成功返回用户对象，失败返回null
       */ async authorize(credentials) {
        const parseCredentials = z
          .object({
            email: z.string().email(),
            password: z.string().refine((password) => passwordRegex.test(password)),
          })
          .safeParse(credentials);
        if (parseCredentials.success) {
          const { email, password } = parseCredentials.data;
          const user = await getUser(email);
          if (!user) return null;
          const passwordMatch = bcrypt.compareSync(password, user.passwd);
          if (!passwordMatch) return null;
          return user;
        }
        return null;
      },
    }),
  ],
  callbacks: {
    /**
     * 会话回调函数
     * 用于自定义会话对象，添加用户ID到会话中
     */ session({ session, token }) {
      return {
        ...session,
        user: {
          ...session.user,
          id: token.sub,
        },
      };
    },
  },
});
