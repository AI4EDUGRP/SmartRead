"use client";

/**
 * 用户注册表单组件
 * 提供用户注册界面和表单验证功能
 */
import { useActionState, useState, useEffect } from "react";
import { message } from "antd";
import { emailRegex, passwordRegex, nameRegex } from "@/lib/regexp";
import { createUser, type State } from "@/lib/action";
/**
 * 用户注册表单组件
 * 包含用户名、电子邮件和密码输入字段，以及表单验证
 * 使用服务器端动作创建新用户
 */
const CreateUserForm = () => {
  // 初始状态
  const initialState: State = {
    message: null,
    errors: {},
  };
  const [state, formAction] = useActionState(createUser, initialState);
  // 显示错误消息
  useEffect(() => {
    if (state.message) {
      message.error(state.message);
    }
  }, [state]);
  // 表单状态管理
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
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
        "Name must be 3-16 characters long and can only contain letters, numbers, and underscores",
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
   * 验证密码格式和强度
   * @returns 是否通过验证
   */
  const validatePassword = () => {
    if (!password) {
      setPasswordError("Please enter a password");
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
  };
  return (
    <form action={formAction} className="space-y-6">
      <div>
        <label className="block text-sm font-medium text-gray-700">Name:</label>
        <input
          type="text"
          value={name}
          name="name"
          onChange={(e) => setName(e.target.value)}
          onBlur={validateName}
          required={true}
          className="w-full px-3 py-2 mt-1 border border-gray-300 rounded-md shadow-sm focus:outline-none focus:ring-blue-500 focus:border-blue-500"
        />
        <p className={`mt-1 text-sm ${nameError ? "text-red-600" : "text-transparent"}`}>
          {nameError || "Placeholder"}
        </p>
      </div>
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
        <p className={`mt-1 text-sm ${emailError ? "text-red-600" : "text-transparent"}`}>
          {emailError || "Placeholder"}
        </p>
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
        className="w-full px-4 py-2 text-white bg-blue-600 rounded-md hover:bg-blue-700 focus:outline-none focus:ring-2 focus:ring-offset-2 focus:ring-blue-500"
      >
        Register
      </button>
    </form>
  );
};
export default CreateUserForm;
