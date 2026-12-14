import type { Metadata, Viewport } from "next";
import { Black_Han_Sans, Do_Hyeon } from "next/font/google";
import "./globals.css";

// 간판 글씨(제목, 점수)와 메뉴판 글씨(버튼, 이름표). 한글 글꼴은 글자 묶음별로 필요할 때 받아 온다.
const signFont = Black_Han_Sans({ weight: "400", subsets: ["latin"], preload: false, variable: "--font-sign-src" });
const menuFont = Do_Hyeon({ weight: "400", subsets: ["latin"], preload: false, variable: "--font-menu-src" });

const TITLE = "일당백 토스트";
const DESCRIPTION = "60초 한 판, 혼자서 일당백. 철판 앞에서 토스트 주문을 받아 내는 게임. 우리 동네 이름을 걸고 랭킹을 겨뤄 보세요.";

// 공유 이미지 주소는 절대 주소여야 한다. Vercel이 알려 주는 운영 주소를 쓰고, 내 컴퓨터에서는 개발 서버 주소를 쓴다.
const SITE = process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : "http://localhost:3000";

// 아이콘과 공유 이미지는 이 폴더의 favicon.ico, icon.svg, apple-icon.png, opengraph-image.png에서 자동으로 붙는다.
export const metadata: Metadata = {
  metadataBase: new URL(SITE),
  title: TITLE,
  description: DESCRIPTION,
  openGraph: { type: "website", locale: "ko_KR", siteName: TITLE, title: TITLE, description: DESCRIPTION, url: "/" },
  twitter: { card: "summary_large_image", title: TITLE, description: DESCRIPTION },
};

export const viewport: Viewport = {
  width: "device-width",
  initialScale: 1,
  themeColor: "#f7e9c9",
};

export default function RootLayout({ children }: LayoutProps<"/">) {
  return (
    <html lang="ko" className={`h-full antialiased ${signFont.variable} ${menuFont.variable}`} style={{ colorScheme: "dark" }}>
      <body className="flex min-h-full flex-col">{children}</body>
    </html>
  );
}
