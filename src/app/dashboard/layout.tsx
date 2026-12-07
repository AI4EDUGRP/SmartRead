import SideNav from "@/ui/dashboard/side-nav";
/**
 * 仪表盘布局组件
 *
 * 此布局组件为仪表盘页面提供统一的布局结构，包含侧边导航栏
 * 作为仪表盘相关页面的容器，确保所有页面有一致的导航体验
 *
 * @param children - 需要在此布局中渲染的子组件
 */
function DashboardLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="flex h-screen">
      <SideNav />
      <div className="w-64" />
      {children}
    </div>
  );
}
export default DashboardLayout;
