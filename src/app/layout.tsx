import type { Metadata, Viewport } from "next";
import { Black_Han_Sans, Do_Hyeon } from "next/font/google";
import "./globals.css";

// 간판 글씨(제목, 점수)와 메뉴판 글씨(버튼, 이름표). 한글 글꼴은 글자 묶음별로 필요할 때 받아 온다.
const signFont = Black_Han_Sans({ weight: "400", subsets: ["latin"], preload: false, variable: "--font-sign-src" });
const menuFont = Do_Hyeon({ weight: "400", subsets: ["latin"], preload: false, variable: "--font-menu-src" });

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
    <html lang="ko" className={`h-full antialiased ${signFont.variable} ${menuFont.variable}`} style={{ colorScheme: "dark" }}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
