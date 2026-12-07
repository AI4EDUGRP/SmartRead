"use client";

import "@ant-design/v5-patch-for-react-19";
const AntdProvider = ({ children }: { children: React.ReactNode }) => {
  return <>{children}</>;
};
export default AntdProvider;
