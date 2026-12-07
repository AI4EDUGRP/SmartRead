/**
 * 阅读上下文模块
 * 该模块提供了跟踪和管理论文阅读状态的React上下文
 * 包括阅读进度、选中文本和会话管理等功能
 */
import React, {
  createContext,
  useContext,
  useReducer,
  useEffect,
  useCallback,
  useMemo,
  useRef,
} from "react";
import { useDebounce } from "@/lib/hooks/useDebounce";
import { useSessionManager } from "./SessionManagerContext";

export interface ReadingState {
  paperId: string | null;
  progress: number;
  readingLogId: string | null;
  isReading: boolean;
  selectedText: string;
  sessionStartTime: string | null;
  lastActiveTime: string | null;
}

type ReadingAction =
  | { type: "INITIALIZE_PAPER"; payload: { paperId: string; initialProgress?: number } }
  | { type: "START_READING_SESSION"; payload: { readingLogId: string; startTime: string } }
  | { type: "END_READING_SESSION" }
  | { type: "UPDATE_READING_PROGRESS"; payload: number }
  | { type: "SELECT_TEXT"; payload: string }
  | { type: "CLEAR_SELECTED_TEXT" }
  | { type: "UPDATE_ACTIVITY" };

export interface ReadingContextValue {
  state: ReadingState;
  startReadingSession: () => Promise<void>;
  endReadingSession: () => Promise<boolean>;
  updateProgress: (progress: number) => void;
  selectText: (text: string) => void;
  clearSelectedText: () => void;
}
/**
 * 初始阅读状态
 */
const initialState: ReadingState = {
  paperId: null,
  progress: 0,
  readingLogId: null,
  isReading: false,
  selectedText: "",
  sessionStartTime: null,
  lastActiveTime: null,
};
/**
 * 阅读上下文定义
 * 提供状态和操作方法
 */
const ReadingContext = createContext<ReadingContextValue | undefined>(undefined);
/**
 * 阅读状态reducer函数
 * 处理所有状态更新操作
 *
 * @param state - 当前状态
 * @param action - 动作对象
 * @returns 新的状态
 */
function readingReducer(state: ReadingState, action: ReadingAction): ReadingState {
  switch (action.type) {
    case "INITIALIZE_PAPER":
      return {
        ...state,
        paperId: action.payload.paperId,
        progress: action.payload.initialProgress ?? state.progress,
      };
    case "START_READING_SESSION":
      return {
        ...state,
        isReading: true,
        readingLogId: action.payload.readingLogId,
        sessionStartTime: action.payload.startTime,
        lastActiveTime: new Date().toISOString(),
      };
    case "END_READING_SESSION":
      return {
        ...state,
        isReading: false,
        readingLogId: null,
        sessionStartTime: null,
        lastActiveTime: null,
      };
    case "UPDATE_READING_PROGRESS":
      return {
        ...state,
        progress: action.payload,
      };
    case "SELECT_TEXT":
      return {
        ...state,
        selectedText: action.payload,
      };
    case "CLEAR_SELECTED_TEXT":
      return {
        ...state,
        selectedText: "",
      };
    case "UPDATE_ACTIVITY":
      return {
        ...state,
        lastActiveTime: new Date().toISOString(),
      };
    default:
      return state;
  }
}
/**
 * 阅读提供者组件
 * 为子组件提供阅读状态和操作方法
 *
 * @param children - 子组件
 * @param initialProgress - 初始阅读进度
 * @param paperId - 论文ID
 * @returns 包含阅读上下文的提供者组件
 */
export function ReadingProvider({
  children,
  initialProgress = 0,
  paperId = null,
}: {
  children: React.ReactNode;
  initialProgress?: number;
  paperId?: string | null;
}) {
  // 创建组件实例的唯一标识符，用于调试
  const instanceId = useRef(`reader-${Math.random().toString(36).substring(2, 9)}`);
  // 状态管理
  const [state, dispatch] = useReducer(readingReducer, {
    ...initialState,
    progress: initialProgress,
    paperId,
  });
  // 创建防抖进度值，用于减少服务器更新频率
  const debouncedProgress = useDebounce(state.progress, 1000);
  // 用于跟踪组件是否已卸载
  const isMountedRef = useRef(true);
  // 初始化论文ID
  useEffect(() => {
    if (paperId) {
      dispatch({
        type: "INITIALIZE_PAPER",
        payload: {
          paperId,
          initialProgress,
        },
      });
    }
    // 清理函数，标记组件已卸载
    return () => {
      isMountedRef.current = false;
    };
  }, [paperId, initialProgress]);
  // 创建会话存储管理器
  const sessionManager = useSessionManager();
  /**
   * 同步进度到服务器
   * 将当前阅读进度保存到后端
   *
   * @param progress - 要同步的进度值
   * @returns 同步是否成功
   */
  const syncProgressToServer = useCallback(
    async (progress: number) => {
      // 严格检查必要条件
      if (!state.paperId) {
        return false;
      }
      if (!state.readingLogId) {
        return false;
      }
      // 标准化进度值
      const normalizedProgress = Math.min(100, Math.max(0, Math.round(progress)));
      try {
        // 发送PATCH请求
        const response = await fetch(`/api/reading-logs/${state.readingLogId}`, {
          method: "PATCH",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            endPosition: normalizedProgress,
            updatePaper: true,
          }),
        });
        // 检查响应状态
        if (response.ok) {
          return true;
        }
        // 记录错误状态
        console.error(`[SYNC:${instanceId.current}] 进度同步失败，状态码: ${response.status}`);
        // 如果是404错误，可能需要重新创建会话
        if (response.status === 404) {
          console.warn(`[SYNC:${instanceId.current}] 阅读日志不存在，可能需要重新创建会话`);
        }
        return false;
      } catch (error) {
        console.error(`[SYNC:${instanceId.current}] 同步进度时发生错误:`, error);
        return false;
      }
    },
    [state.paperId, state.readingLogId, instanceId],
  );
  // 同步活动时间到服务器的函数
  const syncActivityToServer = useCallback(
    async (lastActiveTime: string) => {
      if (!state.paperId || !state.readingLogId || !state.sessionStartTime) return false;
      try {
        // 计算自上次活动时间以来的时间差（最多计算最近 30 秒）
        const now = Date.now();
        const lastActive = new Date(lastActiveTime).getTime();
        const duration = Math.min(30, Math.floor((now - lastActive) / 1000)); // 最多 30 秒
        // 只有当时间差有效时才同步
        if (duration <= 0) return true;
        const response = await fetch(`/api/reading-logs/${state.readingLogId}/activity`, {
          method: "POST",
          headers: {
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            lastActiveTime: new Date().toISOString(),
            duration: duration,
          }),
        });
        return response.status === 200;
      } catch (error) {
        console.error("Error syncing activity to server:", error);
        return false;
      }
    },
    [state.paperId, state.readingLogId, state.sessionStartTime],
  );
  // 业务函数: 结束阅读会话
  const endReadingSession = useCallback(async () => {
    if (!state.paperId || !state.readingLogId || !state.sessionStartTime) {
      return false;
    }
    try {
      // 计算整个会话的持续时间：当前时间 - 会话开始时间
      const sessionStartTime = new Date(state.sessionStartTime).getTime();
      const currentTime = Date.now();
      const totalDuration = Math.max(0, Math.floor((currentTime - sessionStartTime) / 1000)); // 转换为秒
      // 发送PUT请求，包含最终进度和总持续时间
      const response = await fetch(`/api/reading-logs/${state.readingLogId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          endPosition: state.progress,
          duration: totalDuration,
        }),
      });
      const responseStatus = response.status;
      if (responseStatus === 200) {
        dispatch({
          type: "END_READING_SESSION",
        });
        // 清除 sessionStorage
        sessionManager.clearAll();
        return true;
      }
      console.error(`[END:${instanceId.current}] 会话结束失败，状态码: ${responseStatus}`);
      return false;
    } catch (error) {
      console.error(`[END:${instanceId.current}] 结束阅读会话时出错:`, error);
      return false;
    }
  }, [
    state.paperId,
    state.readingLogId,
    state.sessionStartTime,
    state.progress,
    sessionManager,
    instanceId,
    dispatch,
    isMountedRef,
  ]);
  // 业务函数: 开始阅读会话 - 直接创建新会话，不恢复
  const startReadingSession = useCallback(async () => {
    // 检查是否有必要的信息来创建会话
    if (!state.paperId) {
      return;
    }
    // 如果已经有活跃的会话，不要重新创建
    if (state.readingLogId && state.isReading) {
      return;
    }
    // 添加静态标记防止重复调用
    if ((startReadingSession as any).isCreating) {
      return;
    }
    try {
      // 标记正在创建
      (startReadingSession as any).isCreating = true;
      // 发送POST请求创建新的阅读日志
      const response = await fetch("/api/reading-logs", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({
          paperId: state.paperId,
          startPosition: state.progress,
        }),
      });
      // 检查响应状态
      if (!response.ok) {
        console.error(
          `[START:${instanceId.current}] 创建阅读会话失败，HTTP状态: ${response.status}`,
        );
        return;
      }
      // 解析响应数据
      const data = await response.json();
      // 验证响应数据
      if (!data.success || !data.readingLog || !data.readingLog.id) {
        console.error(`[START:${instanceId.current}] 服务器返回无效数据: ${JSON.stringify(data)}`);
        return;
      }
      // 会话创建成功，记录日志
      const readingLog = data.readingLog;
      const logId = readingLog.id;
      const startTime = readingLog.sessionDate || new Date().toISOString();
      // 更新状态
      dispatch({
        type: "START_READING_SESSION",
        payload: {
          readingLogId: logId,
          startTime,
        },
      });
      // 保存到会话存储
      sessionManager.save("reading_log_id", logId);
      sessionManager.save("start_time", startTime);
      // 立即同步一次进度，确保一切正常
      setTimeout(() => {
        if (isMountedRef.current) {
          // 获取最新状态的readingLogId
          const currentLogId = sessionManager.get("reading_log_id");
          if (currentLogId) {
            syncProgressToServer(state.progress)
              .then((success) => {
                console.log(
                  `[START:${instanceId.current}] 初始进度同步${success ? "成功" : "失败"}`,
                );
              })
              .catch((err) =>
                console.error(`[START:${instanceId.current}] 初始进度同步错误:`, err),
              );
          }
        }
      }, 1000);
    } catch (error) {
      console.error(`[START:${instanceId.current}] 创建阅读会话出错:`, error);
    } finally {
      // 无论成功或失败，都清除标记
      (startReadingSession as any).isCreating = false;
    }
  }, [
    state.paperId,
    state.progress,
    state.isReading,
    state.readingLogId,
    syncProgressToServer,
    sessionManager,
    dispatch,
    instanceId,
    isMountedRef,
  ]);
  // 业务函数: 更新阅读进度
  const updateProgress = useCallback((progress: number) => {
    // 优化状态更新，使用立即更新方式
    if (typeof progress === "number" && !isNaN(progress)) {
      // 只对非NaN数值进行更新
      const normalizedProgress = Math.min(100, Math.max(0, progress));
      dispatch({
        type: "UPDATE_READING_PROGRESS",
        payload: normalizedProgress,
      });
    }
  }, []);
  // 创建lastSyncTimeRef在顶层
  const lastSyncTimeRef = useRef(0);
  // 业务函数: 选择文本
  const selectText = useCallback((text: string) => {
    dispatch({
      type: "SELECT_TEXT",
      payload: text,
    });
  }, []);
  // 业务函数: 清除选择的文本
  const clearSelectedText = useCallback(() => {
    dispatch({
      type: "CLEAR_SELECTED_TEXT",
    });
  }, []);
  // ======== 副作用处理 ========
  // 状态变化时同步到 sessionStorage
  useEffect(() => {
    if (!state.paperId) return;
    // 保存重要状态到 sessionStorage，只在这些值变化时执行
    if (state.isReading) {
      if (state.progress !== undefined) {
        sessionManager.save("progress", String(state.progress));
      }
      if (state.readingLogId) {
        sessionManager.save("reading_log_id", state.readingLogId);
      }
      if (state.sessionStartTime) {
        sessionManager.save("start_time", state.sessionStartTime);
      }
      if (state.lastActiveTime) {
        sessionManager.save("last_active", state.lastActiveTime);
      }
    } else {
      // 如果不在阅读中，清理 sessionStorage
      sessionManager.clearAll();
    }
  }, [
    state.paperId,
    state.isReading,
    state.progress,
    state.readingLogId,
    state.sessionStartTime,
    state.lastActiveTime,
    sessionManager,
  ]);
  // 直接使用状态更新触发同步进度到服务器，而不是依赖防抖
  useEffect(() => {
    if (!state.paperId || !state.readingLogId || !state.isReading) return;
    // 避免频繁更新，使用节流机制
    const now = Date.now();
    // 如果距上次同步不足1秒，则延迟同步
    if (now - lastSyncTimeRef.current < 1000) {
      const timeToWait = 1000 - (now - lastSyncTimeRef.current);
      const syncTimer = setTimeout(() => {
        if (isMountedRef.current && state.readingLogId) {
          lastSyncTimeRef.current = Date.now();
          syncProgressToServer(state.progress).catch((error) =>
            console.error(`[SYNC:${instanceId.current}] 同步进度时出错:`, error),
          );
        }
      }, timeToWait);
      return () => clearTimeout(syncTimer);
    } else {
      // 立即同步
      lastSyncTimeRef.current = now;
      const immediateTimer = setTimeout(() => {
        if (isMountedRef.current && state.readingLogId) {
          syncProgressToServer(state.progress).catch((error) =>
            console.error(`[SYNC:${instanceId.current}] 同步进度时出错:`, error),
          );
        }
      }, 0);
      return () => clearTimeout(immediateTimer);
    }
  }, [
    state.progress,
    state.paperId,
    state.readingLogId,
    state.isReading,
    syncProgressToServer,
    instanceId,
  ]);
  // 定期更新活动状态和同步活动时间
  useEffect(() => {
    if (!state.paperId || !state.readingLogId || !state.isReading) return;
    let lastSyncTime = Date.now();
    // 立即更新活动状态
    dispatch({
      type: "UPDATE_ACTIVITY",
    });
    // 设置周期性活动同步（每30秒）
    const activitySyncInterval = setInterval(() => {
      if (isMountedRef.current) {
        // 更新活动状态
        dispatch({
          type: "UPDATE_ACTIVITY",
        });
        // 计算自上次同步以来的时间（秒）
        const now = Date.now();
        const secondsSinceLastSync = Math.floor((now - lastSyncTime) / 1000);
        // 只有超过10秒才同步
        if (secondsSinceLastSync >= 10 && state.lastActiveTime) {
          syncActivityToServer(state.lastActiveTime)
            .then((success) => {
              if (success) {
                lastSyncTime = now;
              }
            })
            .catch((error) => {
              console.error("Error syncing activity:", error);
            });
        }
      }
    }, 30 * 1000); // 每30秒检查一次
    return () => clearInterval(activitySyncInterval);
  }, [state.paperId, state.readingLogId, state.isReading, syncActivityToServer]);
  // 组件卸载时确保结束阅读会话
  useEffect(() => {
    return () => {
      // 仅在有会话时执行清理
      if (state.isReading && state.readingLogId && state.paperId && state.sessionStartTime) {
        try {
          // 计算整个会话的持续时间：当前时间 - 会话开始时间
          const sessionStartTime = new Date(state.sessionStartTime).getTime();
          const currentTime = Date.now();
          const totalDuration = Math.max(0, Math.floor((currentTime - sessionStartTime) / 1000));
          // 构建请求数据
          const endData = {
            endPosition: state.progress,
            duration: totalDuration,
          };
          // 方法1: 使用同步XMLHttpRequest - 最可靠的方式
          try {
            const xhr = new XMLHttpRequest();
            xhr.open("PUT", `/api/reading-logs/${state.readingLogId}`, false); // false = 同步请求
            xhr.setRequestHeader("Content-Type", "application/json");
            xhr.send(JSON.stringify(endData));
            if (xhr.status >= 200 && xhr.status < 300) {
              return;
            }
          } catch (xhrError) {
            console.error(`[END:UNMOUNT:${instanceId.current}] 同步XHR失败:`, xhrError);
          }
          // 方法2: 使用sendBeacon - 适用于现代浏览器
          if (navigator.sendBeacon) {
            const blob = new Blob([JSON.stringify(endData)], {
              type: "application/json",
            });
            const result = navigator.sendBeacon(`/api/reading-logs/${state.readingLogId}`, blob);
            if (result) return;
          }
          // 方法3: 最后尝试fetch with keepalive
          fetch(`/api/reading-logs/${state.readingLogId}`, {
            method: "PUT",
            headers: {
              "Content-Type": "application/json",
              Connection: "keep-alive",
            },
            body: JSON.stringify(endData),
            keepalive: true,
          }).catch((fetchError) => {
            console.error(`[END:UNMOUNT:${instanceId.current}] fetch失败:`, fetchError);
          });
        } catch (error) {
          console.error(`[END:UNMOUNT:${instanceId.current}] 结束会话出错:`, error);
        }
      }
    };
  }, [state, instanceId]);
  // 组装Context值
  const contextValue = useMemo<ReadingContextValue>(
    () => ({
      state,
      startReadingSession,
      endReadingSession,
      updateProgress,
      selectText,
      clearSelectedText,
    }),
    [state, startReadingSession, endReadingSession, updateProgress, selectText, clearSelectedText],
  );
  return <ReadingContext.Provider value={contextValue}>{children}</ReadingContext.Provider>;
}
/**
 * 阅读Hook
 * 用于在函数组件中获取阅读上下文，提供阅读状态和操作方法
 *
 * @returns 阅读上下文对象，包含状态和操作方法
 * @throws 如果在ReadingProvider外部使用则抛出错误
 */
export function useReading() {
  const context = useContext(ReadingContext);
  if (context === undefined) {
    throw new Error("useReading必须在ReadingProvider内部使用");
  }
  return context;
}
