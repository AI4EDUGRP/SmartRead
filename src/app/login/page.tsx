import AuthPageLayout from "@/ui/auth/auth-page-layout";
import LoginForm from "@/ui/auth/login-form";
/**
 * 登录页面
 *
 * 此页面提供用户登录界面，包括登录表单及相关链接（忘记密码、注册）
 * 作为用户进入系统的入口，提供身份验证功能
 */
export const metadata = {
  title: "Login",
};
/**
 * 登录页面组件
 *
 * 使用AuthPageLayout作为布局容器，显示登录表单
 * 底部提供忘记密码和用户注册的链接
 */
function LoginPage() {
  return (
    <AuthPageLayout
      title="Login"
      footerLinks={[
        {
          href: "/login/forgot-password",
          text: "Forgot password?",
        },
        {
          href: "/login/create-user",
          text: "Register",
        },
      ]}
    >
      <LoginForm />
    </AuthPageLayout>
  );
}
export default LoginPage;
