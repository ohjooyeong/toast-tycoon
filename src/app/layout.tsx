import type { Metadata, Viewport } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "일당백 토스트",
  description: "60초 동안 철판 앞에서 토스트 주문을 처리하는 모바일 웹게임",
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#1c1917",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className="h-full antialiased" style={{ colorScheme: "dark" }}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
