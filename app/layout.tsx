import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "网文提示词装配器",
  description: "本地网页端网文提示词装配器，负责拼装标准提示词，不接入 API。"
};

export default function RootLayout({
  children
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
