"use client";

/**
 * 登录表单组件
 * 提供用户登录界面和表单验证功能
 */
import { useState, useActionState, useEffect, useCallback } from "react";
import { emailRegex, passwordRegex } from "@/lib/regexp";
import { message } from "antd";
import { authenticate } from "@/lib/action";
import clsx from "clsx";
/**
 * 登录表单组件
 * 包含电子邮件和密码输入字段，以及表单验证
 * 使用服务器端动作进行认证
 */
function LoginForm() {
  // 状态管理
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [emailError, setEmailError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  // 调用服务器端认证动作
  const [errorMessage, formAction, isPending] = useActionState(authenticate, undefined);
  // 显示错误消息
  useEffect(() => {
    if (errorMessage) {
      message.error(errorMessage);
    }
  }, [errorMessage]);
  /**
   * 验证电子邮件格式
   * @returns 是否通过验证
   */
  const validateEmail = useCallback(() => {
    if (!email) {
      setEmailError("Please enter email");
      return false;
    } else if (!emailRegex.test(email)) {
      setEmailError("Invalid email format");
      return false;
    } else {
      setEmailError("");
      return true;
    }
  }, [email]);
  /**
   * 验证密码格式和强度
   * @returns 是否通过验证
   */
  const validatePassword = useCallback(() => {
    if (!password) {
      setPasswordError("Please enter password");
      return false;
    } else if (!passwordRegex.test(password)) {
      setPasswordError(
        "Password must be at least 8 characters long and contain at least one number and one special character",
      );
      return false;
    } else {
      setPasswordError("");
      return true;
    }
  }, [password]);
  return (
    <form action={formAction} className="space-y-4">
      <div>
        <label className="block text-sm font-medium text-gray-700">Email:</label>
        <input
          type="email"
          value={email}
          name="email"
          onChange={(e) => setEmail(e.target.value)}
          onBlur={validateEmail}
          required={true}
          className="w-full px-3 py-2 mt-1 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
        />
        <p className="mt-1 text-sm text-red-600 min-h-[1.25rem]">{emailError}</p>
      </div>
      <div>
        <label className="block text-sm font-medium text-gray-700">Password:</label>
        <input
          type="password"
          value={password}
          name="password"
          onChange={(e) => setPassword(e.target.value)}
          onBlur={validatePassword}
          required={true}
          className="w-full px-3 py-2 mt-1 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
        />
        <p className={`mt-1 text-sm h-5 ${passwordError ? "text-red-600" : "text-transparent"}`}>
          {passwordError || "Placeholder"}
        </p>
      </div>
      <button
        type="submit"
        className={clsx(
          "w-full px-4 py-2 text-white rounded-md focus:outline-none focus:ring-2 focus:ring-offset-2 flex items-center justify-center",
          {
            "bg-gray-600 cursor-not-allowed": isPending,
            "bg-blue-600 hover:bg-blue-700 focus:ring-blue-500": !isPending,
          },
        )}
        disabled={isPending}
      >
        {isPending ? (
          <>
            <svg
              className="w-5 h-5 mr-2 text-white animate-spin"
              xmlns="http://www.w3.org/2000/svg"
              fill="none"
              viewBox="0 0 24 24"
            >
              <circle
                className="opacity-25"
                cx="12"
                cy="12"
                r="10"
                stroke="currentColor"
                strokeWidth="4"
              />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
              />
            </svg>
            Logging in...
          </>
        ) : (
          "Login"
        )}
      </button>
    </form>
  );
}
export default LoginForm;
