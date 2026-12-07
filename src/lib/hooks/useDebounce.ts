import { useState, useEffect } from "react";
/**
 * 自定义 Hook，用于对频繁变化的值进行防抖处理
 * @param value 需要防抖的值
 * @param delay 防抖延迟时间（毫秒）
 * @returns 防抖后的值
 */ export function useDebounce<T>(value: T, delay: number): T {
  const [debouncedValue, setDebouncedValue] = useState(value);
  useEffect(() => {
    // 设置定时器，在指定延迟后更新防抖值
    const timer = setTimeout(() => {
      setDebouncedValue(value);
    }, delay);
    // 在下一次 effect 运行前或组件卸载时清除定时器
    return () => {
      clearTimeout(timer);
    };
  }, [value, delay]); // 当值或延迟时间变化时重新运行 effect
  return debouncedValue;
}
