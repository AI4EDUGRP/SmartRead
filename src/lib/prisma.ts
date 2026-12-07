/**
 * Prisma 客户端实例管理模块
 * 该模块负责初始化和管理全局单例的 Prisma 客户端实例
 * 避免在开发环境中创建多个连接
 */ import { PrismaClient } from "@prisma/client";
// 为 globalThis 扩展类型，使其可以存储 Prisma 客户端实例
const globalForPrisma = globalThis as unknown as { prisma?: PrismaClient };
let prisma: PrismaClient;
// 检查全局实例是否已存在，避免热重载时创建多个连接
if (globalForPrisma.prisma) {
  prisma = globalForPrisma.prisma;
} else {
  // 创建新的 Prisma 客户端实例并配置日志级别
  let p = new PrismaClient({
    log: [
      {
        emit: "event",
        level: "query",
      },
      {
        emit: "stdout",
        level: "error",
      },
      {
        emit: "stdout",
        level: "info",
      },
      {
        emit: "stdout",
        level: "warn",
      },
    ],
  });
  prisma = p;
}
// 仅在开发环境中将 Prisma 实例保存到全局对象中
if (process.env.NODE_ENV !== "production") globalForPrisma.prisma = prisma;
export default prisma;
