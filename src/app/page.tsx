import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function Home() {
  return (
    <main className="min-h-screen flex flex-col items-center justify-center bg-gradient-to-b from-blue-50 to-white p-6">
      <div className="max-w-md w-full text-center">
        {/* ロゴ */}
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-2xl bg-blue-600 mb-6 shadow-lg">
          <svg
            className="w-9 h-9 text-white"
            fill="none"
            stroke="currentColor"
            viewBox="0 0 24 24"
          >
            <path
              strokeLinecap="round"
              strokeLinejoin="round"
              strokeWidth={2}
              d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
            />
          </svg>
        </div>

        <h1 className="text-3xl font-bold text-gray-900 mb-3">
          AIケアマネージャー
        </h1>
        <p className="text-gray-500 mb-8 leading-relaxed">
          介護施設の仲介エージェント業務をAIで自動化。
          <br />
          LINEで相談するだけで、最適な介護施設をご提案します。
        </p>

        <div className="space-y-3">
          <Link href="/liff/facilities" className="block">
            <Button className="w-full h-12 text-base">
              施設一覧を見る
            </Button>
          </Link>
        </div>

        {/* 特徴 */}
        <div className="mt-10 grid grid-cols-3 gap-4 text-center">
          {[
            { icon: "🤖", title: "AI相談", desc: "24時間対応" },
            { icon: "🏥", title: "施設提案", desc: "条件に合わせて" },
            { icon: "📅", title: "見学予約", desc: "そのまま完結" },
          ].map((item) => (
            <div key={item.title} className="flex flex-col items-center gap-1">
              <span className="text-2xl">{item.icon}</span>
              <span className="text-xs font-semibold text-gray-700">
                {item.title}
              </span>
              <span className="text-xs text-gray-400">{item.desc}</span>
            </div>
          ))}
        </div>

        <p className="mt-8 text-xs text-gray-400">
          LINE Botで「こんにちは」と送信して始めてください
        </p>
      </div>
    </main>
  );
}
