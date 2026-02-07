import "./globals.css";

export const metadata = {
  title: "PoE2 每日折扣",
  description: "PoE 商城每日折扣（面向 PoE2 玩家）"
};

export default function RootLayout({ children }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
