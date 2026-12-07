import AuthPageLayout from "@/ui/auth/auth-page-layout";
import CreateUserForm from "@/ui/auth/create-user-form";
export const metadata = {
  title: "Register",
};
function CreateUserPage() {
  return (
    <AuthPageLayout
      title="Register"
      footerLinks={[
        {
          href: "/login",
          text: "Back to Login",
        },
        {
          href: "/login/forgot-password",
          text: "Forgot Password?",
        },
      ]}
    >
      <CreateUserForm />
    </AuthPageLayout>
  );
}
export default CreateUserPage;
