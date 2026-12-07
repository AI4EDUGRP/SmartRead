"use server";

/**
 * 服务器端动作模块
 * 该模块提供了处理用户认证、创建和更新的服务器端动作函数
 */ import { signIn } from "@/auth";
import { AuthError } from "next-auth";
import { z } from "zod";
import { nameRegex, passwordRegex } from "./regexp";
import prisma from "./prisma";
import { redirect } from "next/navigation";
import bcrypt from "bcryptjs";

/** Form state returned by createUser / updateUser to useActionState. */
export type State = {
  errors?: {
    email?: string[];
    name?: string[];
    password?: string[];
  };
  message?: string | null;
};
/**
 * 用户认证函数
 * 使用表单数据进行用户登录认证
 *
 * @param preveState - 之前的状态
 * @param formData - 包含登录凭证的表单数据
 * @returns 认证失败时的错误消息
 */ export async function authenticate(
  preveState: string | undefined,
  formData: FormData,
): Promise<string | undefined> {
  try {
    await signIn("credentials", formData);
  } catch (error) {
    if (error instanceof AuthError) {
      switch (error.type) {
        case "CredentialsSignin":
          return "邮箱或密码无效。";
        default:
          return "发生未知错误。";
      }
    }
    throw error;
  }
}
/**
 * 用户表单模式验证
 * 定义用户数据的验证规则
 */ const UserFormSchema = z.object({
  id: z.bigint(),
  email: z.string().email(),
  name: z
    .string()
    .refine((name) => name.match(nameRegex), "用户名必须为3-16个字符，只能包含字母和数字"),
  password: z
    .string()
    .refine(
      (password) => password.match(passwordRegex),
      "密码必须至少8个字符，并且包含至少一个数字和一个特殊字符",
    ),
});
// 创建用户时使用的模式（排除ID字段）
const CreateUser = UserFormSchema.omit({
  id: true,
});
/**
 * 创建用户函数
 * 验证并创建新用户
 *
 * @param preveState - 之前的状态
 * @param formData - 包含用户信息的表单数据
 * @returns 处理结果状态对象
 */ export async function createUser(preveState: State, formData: FormData): Promise<State> {
  // 验证表单字段
  const validatedFields = CreateUser.safeParse({
    email: formData.get("email"),
    name: formData.get("name"),
    password: formData.get("password"),
  });
  // 验证失败，返回错误信息
  if (!validatedFields.success) {
    return {
      errors: validatedFields.error.flatten().fieldErrors,
      message: "创建用户失败。",
    };
  }
  const date = new Date().toISOString();
  const user = validatedFields.data;
  try {
    // 在数据库中创建用户记录
    await prisma.user.create({
      data: {
        email: user.email,
        name: user.name,
        passwd: bcrypt.hashSync(user.password, 10),
        createtime: date,
      },
    });
  } catch (error) {
    return {
      message: "该邮箱已被注册。",
    };
  }
  // 创建成功后重定向到登录页
  redirect("/login");
}
// 更新用户时使用的模式（排除ID字段）
const UpdateUser = UserFormSchema.omit({
  id: true,
});
/**
 * 更新用户函数
 * 验证并更新现有用户信息
 *
 * @param preveState - 之前的状态
 * @param formData - 包含更新用户信息的表单数据
 * @returns 处理结果状态对象
 */ export async function updateUser(preveState: State, formData: FormData): Promise<State> {
  // 验证表单字段
  const validatedFields = UpdateUser.safeParse({
    email: formData.get("email"),
    name: formData.get("name"),
    password: formData.get("password"),
  });
  // 验证失败，返回错误信息
  if (!validatedFields.success) {
    return {
      errors: validatedFields.error.flatten().fieldErrors,
      message: "更新用户失败。",
    };
  }
  // 检查用户是否存在
  const existingUser = await prisma.user.findMany({
    where: {
      email: validatedFields.data.email,
    },
  });
  if (existingUser.length === 0) {
    return {
      message: "此邮箱对应的用户不存在。",
    };
  }
  const user = validatedFields.data;
  try {
    // 更新用户密码
    await prisma.user.update({
      where: {
        email: user.email,
        name: user.name,
      },
      data: {
        passwd: bcrypt.hashSync(user.password, 10), // 密码加密存储
      },
    });
  } catch (error) {
    return {
      message: "请检查邮箱和用户名是否匹配。",
    };
  }
  // 更新成功后重定向到登录页
  redirect("/login");
}
