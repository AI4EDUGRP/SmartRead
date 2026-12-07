/**
 * 会话存储管理器
 * 该模块提供了管理会话存储(sessionStorage)的工具类，用于存储与论文阅读相关的临时数据
 */ export class SessionStorageManager {
  private paperId: string | null;

  /**
   * 创建会话存储管理器实例
   * @param paperId - 论文ID，用于生成唯一的存储键
   */ constructor(paperId: string | null) {
    this.paperId = paperId;
  }
  /**
   * 生成存储键名
   * @param suffix - 键名后缀
   * @returns 完整的存储键名
   * @throws 如果未提供paperId则抛出错误
   */ getKey(suffix: string) {
    if (!this.paperId) throw new Error("No paperId provided");
    return `reading_${this.paperId}_${suffix}`;
  }
  /**
   * 保存数据到会话存储
   * @param key - 存储键名后缀
   * @param value - 要存储的值
   */ save(key: string, value: string) {
    try {
      sessionStorage.setItem(this.getKey(key), value);
    } catch (error) {
      console.warn(`Failed to save ${key} to sessionStorage:`, error);
    }
  }
  /**
   * 从会话存储中获取数据
   * @param key - 存储键名后缀
   * @returns 存储的值或null（如果不存在或发生错误）
   */ get(key: string) {
    try {
      return sessionStorage.getItem(this.getKey(key));
    } catch (error) {
      console.warn(`Failed to get ${key} from sessionStorage:`, error);
      return null;
    }
  }
  /**
   * 从会话存储中删除数据
   * @param key - 存储键名后缀
   */ remove(key: string) {
    try {
      sessionStorage.removeItem(this.getKey(key));
    } catch (error) {
      console.warn(`Failed to remove ${key} from sessionStorage:`, error);
    }
  }
  /**
   * 清除所有与当前论文相关的会话存储数据
   */ clearAll() {
    try {
      // 清除阅读进度相关数据
      this.remove("reading_log_id");
      this.remove("progress");
      this.remove("start_time");
      this.remove("last_active");
      // 清除聊天相关数据
      this.remove("selected_text");
      this.remove("is_appending");
      this.remove("understanding_level");
      this.remove("chat_messages");
    } catch (error) {
      console.warn("Failed to clear sessionStorage:", error);
    }
  }
}
