import AuthPageLayout from "@/ui/auth/auth-page-layout";
import ForgotPasswordForm from "@/ui/auth/forgot-password-form";
function ForgotPasswordPage() {
  return (
    <AuthPageLayout
      title="Forgot Password"
      footerLinks={[
        {
          href: "/login",
          text: "Back to Login",
        },
        {
          href: "/login/create-user",
          text: "Register",
        },
      ]}
    >
      <ForgotPasswordForm />
    </AuthPageLayout>
  );
}
export default ForgotPasswordPage;
