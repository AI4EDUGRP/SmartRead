"use client";

/**
 * 忘记密码表单组件
 * 提供用户重置密码的界面和表单验证功能
 */
import { useState, useActionState, useEffect } from "react";
import { message } from "antd";
import { emailRegex, nameRegex, passwordRegex } from "@/lib/regexp";
import { updateUser, type State } from "@/lib/action";
/**
 * 忘记密码表单组件
 * 用户需要提供用户名、电子邮件和新密码来重置密码
 * 使用服务器端动作更新用户密码
 */
const ForgotPasswordForm = () => {
  // 初始状态
  const initialState: State = {
    message: null,
    errors: {},
  };
  const [state, formAction] = useActionState(updateUser, initialState);
  // 显示错误消息
  useEffect(() => {
    if (state?.message) {
      message.error(state.message);
    }
  }, [state]);
  // 表单状态管理
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [newPassword, setNewPassword] = useState("");
  const [nameError, setNameError] = useState("");
  const [emailError, setEmailError] = useState("");
  const [passwordError, setPasswordError] = useState("");
  /**
   * 验证用户名格式
   * @returns 是否通过验证
   */
  const validateName = () => {
    if (!name) {
      setNameError("Please enter a name");
      return false;
    } else if (!nameRegex.test(name)) {
      setNameError(
        "Name must be 3-16 characters long and can contain letters, numbers, and underscores",
      );
      return false;
    } else {
      setNameError("");
      return true;
    }
  };
  /**
   * 验证电子邮件格式
   * @returns 是否通过验证
   */
  const validateEmail = () => {
    if (!email) {
      setEmailError("Please enter an email");
      return false;
    } else if (!emailRegex.test(email)) {
      setEmailError("Invalid email format");
      return false;
    } else {
      setEmailError("");
      return true;
    }
  };
  /**
   * 验证新密码格式和强度
   * @returns 是否通过验证
   */
  const validatePassword = () => {
    if (!newPassword) {
      setPasswordError("Please enter a new password");
      return false;
    } else if (!passwordRegex.test(newPassword)) {
      setPasswordError(
        "Password must be at least 8 characters long and contain at least one number and one special character",
      );
      return false;
    } else {
      setPasswordError("");
      return true;
    }
  };
  return (
    <form action={formAction} className="space-y-6">
      <div>
        <label htmlFor="name" className="block text-sm font-medium text-gray-700">
          Name
        </label>
        <input
          type="text"
          id="name"
          value={name}
          name="name"
          onChange={(e) => setName(e.target.value)}
          onBlur={validateName}
          required={true}
          className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
        />
        <p className={`mt-1 text-sm ${nameError ? "text-red-600" : "text-transparent"}`}>
          {nameError || "Placeholder"}
        </p>
      </div>
      <div>
        <label htmlFor="email" className="block text-sm font-medium text-gray-700">
          Email address
        </label>
        <input
          type="email"
          id="email"
          value={email}
          name="email"
          onChange={(e) => setEmail(e.target.value)}
          onBlur={validateEmail}
          required={true}
          className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
        />
        <p className={`mt-1 text-sm ${emailError ? "text-red-600" : "text-transparent"}`}>
          {emailError || "Placeholder"}
        </p>
      </div>
      <div>
        <label htmlFor="new-password" className="block text-sm font-medium text-gray-700">
          New Password
        </label>
        <input
          type="password"
          id="new-password"
          name="password"
          value={newPassword}
          onChange={(e) => setNewPassword(e.target.value)}
          onBlur={validatePassword}
          required={true}
          className="mt-1 block w-full px-3 py-2 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500 sm:text-sm"
        />
        <p className={`mt-1 text-sm h-5 ${passwordError ? "text-red-600" : "text-transparent"}`}>
          {passwordError || "Placeholder"}
        </p>
      </div>
      <button
        type="submit"
        className="w-full flex justify-center py-2 px-4 border border-transparent rounded-md shadow-sm text-sm font-medium text-white bg-blue-600 hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
      >
        Reset Password
      </button>
    </form>
  );
};
export default ForgotPasswordForm;
