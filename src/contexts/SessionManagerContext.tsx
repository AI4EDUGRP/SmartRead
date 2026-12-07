/**
 * 会话管理器上下文模块
 * 该模块提供了会话存储管理器的React上下文，方便在组件树中共享会话存储功能
 */
import { createContext, useContext, useMemo } from "react";
import { SessionStorageManager } from "@/lib/session-storage-manager";
// 创建会话管理器上下文
const SessionManagerContext = createContext<SessionStorageManager | null>(null);
/**
 * 会话管理器提供者组件
 * 为子组件提供会话存储管理功能
 *
 * @param children - 子组件
 * @param paperId - 论文ID，用于创建会话存储实例
 * @returns 包含会话管理器的提供者组件
 */
export function SessionManagerProvider({
  children,
  paperId = null,
}: {
  children: React.ReactNode;
  paperId?: string | null;
}) {
  // 创建一个会话存储管理器实例，并使用useMemo缓存以避免不必要的重新创建
  const sessionManager = useMemo(() => new SessionStorageManager(paperId), [paperId]);
  return (
    <SessionManagerContext.Provider value={sessionManager}>
      {children}
    </SessionManagerContext.Provider>
  );
}
/**
 * 会话管理器Hook
 * 用于在函数组件中获取会话存储管理器实例
 *
 * @returns 会话存储管理器实例
 * @throws 如果在SessionManagerProvider外部使用则抛出错误
 */
export const useSessionManager = () => {
  const context = useContext(SessionManagerContext);
  if (!context) {
    throw new Error("useSessionManager必须在SessionManagerProvider内部使用");
  }
  return context;
};
