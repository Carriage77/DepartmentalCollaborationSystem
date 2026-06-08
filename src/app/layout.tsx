import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "部门工作事项跟进系统",
  description: "部门内部工作事项安排、跟进、提醒和统计平台",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
