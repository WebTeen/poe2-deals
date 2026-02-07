import "./globals.css";

export const metadata = {
  title: "PoE2 每日折扣 / PoE2 Daily Deals",
  description: "PoE 商城每日折扣（面向 PoE2 玩家） / Daily PoE shop deals for PoE2 players."
};

export default function RootLayout({ children }) {
  return (
    <html lang="zh-CN">
      <body>{children}</body>
    </html>
  );
}
