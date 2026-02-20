import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "AIケアマネージャー",
  description: "AIが介護施設の仲介エージェント業務を自動化。最適な介護施設をご提案します。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="ja">
      <body className="antialiased">{children}</body>
    </html>
  );
}
