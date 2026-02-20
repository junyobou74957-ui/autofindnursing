"use client";

import { useState, useEffect, use } from "react";
import { useRouter } from "next/navigation";
import { ChevronLeft, Calendar, CheckCircle2, AlertCircle } from "lucide-react";
import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Textarea } from "@/components/ui/textarea";
import { Card, CardContent } from "@/components/ui/card";
import type { Facility } from "@/types/database";

interface BookingPageProps {
  searchParams: Promise<{
    facilityId?: string;
    userId?: string;
  }>;
}

type BookingStep = "form" | "confirm" | "success" | "error";

export default function BookingPage({ searchParams }: BookingPageProps) {
  const params = use(searchParams);
  const { facilityId, userId } = params;
  const router = useRouter();

  const [step, setStep] = useState<BookingStep>("form");
  const [facility, setFacility] = useState<Facility | null>(null);
  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  // フォームの値
  const [tourDate, setTourDate] = useState("");
  const [tourTime, setTourTime] = useState("10:00");
  const [notes, setNotes] = useState("");

  useEffect(() => {
    if (!facilityId) return;
    fetch(`/api/facilities/${facilityId}`)
      .then((res) => res.json())
      .then((data) => {
        setFacility(data);
        setLoading(false);
      })
      .catch(() => setLoading(false));
  }, [facilityId]);

  // 明日以降の日付を取得（minDate）
  const tomorrow = new Date();
  tomorrow.setDate(tomorrow.getDate() + 1);
  const minDate = tomorrow.toISOString().split("T")[0];

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!tourDate || !userId || !facilityId) return;

    if (step === "form") {
      setStep("confirm");
      return;
    }

    // 確認画面から予約実行
    setSubmitting(true);
    try {
      const tourDateTime = new Date(`${tourDate}T${tourTime}:00+09:00`).toISOString();

      const res = await fetch("/api/matches", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          id: await getMatchId(userId, facilityId),
          user_id: userId,
          status: "tour_requested",
          tour_date: tourDateTime,
          tour_notes: notes || null,
        }),
      });

      if (res.ok) {
        setStep("success");
      } else {
        // マッチがない場合は新規作成してから更新
        const createRes = await fetch("/api/matches", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            user_id: userId,
            facility_id: facilityId,
            status: "tour_requested",
          }),
        });

        if (createRes.ok) {
          setStep("success");
        } else {
          setStep("error");
          setErrorMessage("予約の送信に失敗しました。もう一度お試しください。");
        }
      }
    } catch {
      setStep("error");
      setErrorMessage("通信エラーが発生しました。しばらく経ってから再度お試しください。");
    } finally {
      setSubmitting(false);
    }
  };

  if (loading) {
    return (
      <div className="flex items-center justify-center min-h-[60vh]">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-blue-600" />
      </div>
    );
  }

  if (!facilityId || !userId) {
    return (
      <div className="px-4 py-8 text-center text-gray-500">
        <p>パラメータが不正です</p>
        <Link href="/liff/facilities" className="text-blue-600 underline mt-2 inline-block">
          施設一覧へ戻る
        </Link>
      </div>
    );
  }

  // 成功画面
  if (step === "success") {
    return (
      <div className="px-4 py-12 text-center">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-green-100 mb-4">
          <CheckCircle2 className="w-8 h-8 text-green-600" />
        </div>
        <h2 className="text-xl font-bold text-gray-900 mb-2">
          見学リクエストを送信しました
        </h2>
        <p className="text-gray-500 text-sm mb-2">
          {facility?.name}への見学予約リクエストを受け付けました。
        </p>
        <p className="text-gray-500 text-sm mb-8">
          施設から確認のご連絡が届きます。LINEでお知らせします。
        </p>
        <div className="space-y-3">
          <Button
            onClick={() => router.push(`/liff/facilities?userId=${userId}`)}
            className="w-full"
          >
            他の施設を見る
          </Button>
          <Button
            variant="outline"
            onClick={() => router.push(`/liff/facilities/${facilityId}?userId=${userId}`)}
            className="w-full"
          >
            施設詳細に戻る
          </Button>
        </div>
      </div>
    );
  }

  // エラー画面
  if (step === "error") {
    return (
      <div className="px-4 py-12 text-center">
        <div className="inline-flex items-center justify-center w-16 h-16 rounded-full bg-red-100 mb-4">
          <AlertCircle className="w-8 h-8 text-red-600" />
        </div>
        <h2 className="text-xl font-bold text-gray-900 mb-2">エラーが発生しました</h2>
        <p className="text-gray-500 text-sm mb-8">{errorMessage}</p>
        <Button onClick={() => setStep("form")} className="w-full">
          もう一度試す
        </Button>
      </div>
    );
  }

  return (
    <div className="pb-8">
      {/* 戻るボタン */}
      <div className="px-4 py-3">
        <button
          onClick={() =>
            step === "confirm"
              ? setStep("form")
              : router.push(`/liff/facilities/${facilityId}?userId=${userId}`)
          }
          className="inline-flex items-center gap-1 text-sm text-gray-600 hover:text-gray-900"
        >
          <ChevronLeft className="w-4 h-4" />
          {step === "confirm" ? "入力に戻る" : "施設詳細に戻る"}
        </button>
      </div>

      <div className="px-4">
        {/* 見出し */}
        <div className="flex items-center gap-2 mb-4">
          <Calendar className="w-5 h-5 text-blue-600" />
          <h2 className="text-lg font-bold text-gray-900">
            {step === "confirm" ? "予約内容の確認" : "見学予約"}
          </h2>
        </div>

        {/* 施設名 */}
        {facility && (
          <Card className="mb-6">
            <CardContent className="p-4">
              <p className="text-xs text-gray-500 mb-1">見学希望施設</p>
              <p className="font-semibold text-gray-900">{facility.name}</p>
              <p className="text-sm text-gray-500">
                {facility.prefecture}
                {facility.city}
              </p>
            </CardContent>
          </Card>
        )}

        {/* フォーム */}
        <form onSubmit={handleSubmit} className="space-y-5">
          {step === "form" ? (
            <>
              <div className="space-y-2">
                <Label htmlFor="tour-date">見学希望日 *</Label>
                <Input
                  id="tour-date"
                  type="date"
                  value={tourDate}
                  onChange={(e) => setTourDate(e.target.value)}
                  min={minDate}
                  required
                  className="h-11"
                />
              </div>

              <div className="space-y-2">
                <Label htmlFor="tour-time">見学希望時間 *</Label>
                <select
                  id="tour-time"
                  value={tourTime}
                  onChange={(e) => setTourTime(e.target.value)}
                  className="flex h-11 w-full rounded-md border border-gray-300 bg-transparent px-3 py-2 text-sm shadow-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                  required
                >
                  {[
                    "09:00", "09:30", "10:00", "10:30", "11:00", "11:30",
                    "13:00", "13:30", "14:00", "14:30", "15:00", "15:30",
                    "16:00", "16:30",
                  ].map((time) => (
                    <option key={time} value={time}>
                      {time}
                    </option>
                  ))}
                </select>
              </div>

              <div className="space-y-2">
                <Label htmlFor="notes">ご要望・質問事項（任意）</Label>
                <Textarea
                  id="notes"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="例: 駐車場はありますか？認知症の方の見学は可能ですか？"
                  rows={4}
                  maxLength={500}
                />
                <p className="text-xs text-gray-400 text-right">
                  {notes.length}/500文字
                </p>
              </div>

              <div className="bg-blue-50 rounded-lg p-3 text-xs text-blue-700">
                <p className="font-semibold mb-1">ご注意</p>
                <ul className="space-y-1 list-disc list-inside">
                  <li>見学は無料です（施設によって異なる場合があります）</li>
                  <li>予約確定後、施設より連絡が届きます</li>
                  <li>キャンセルはLINEでお知らせください</li>
                </ul>
              </div>

              <Button
                type="submit"
                className="w-full h-12 text-base"
                disabled={!tourDate}
              >
                予約内容を確認する
              </Button>
            </>
          ) : (
            // 確認画面
            <>
              <Card>
                <CardContent className="p-4 space-y-3">
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">見学希望日</span>
                    <span className="font-medium text-gray-900">
                      {new Date(`${tourDate}T00:00:00+09:00`).toLocaleDateString(
                        "ja-JP",
                        { year: "numeric", month: "long", day: "numeric", weekday: "short" }
                      )}
                    </span>
                  </div>
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">見学希望時間</span>
                    <span className="font-medium text-gray-900">{tourTime}</span>
                  </div>
                  {notes && (
                    <div className="text-sm">
                      <p className="text-gray-500 mb-1">ご要望・質問</p>
                      <p className="text-gray-900 bg-gray-50 rounded p-2 text-xs">
                        {notes}
                      </p>
                    </div>
                  )}
                </CardContent>
              </Card>

              <p className="text-xs text-gray-500 text-center">
                上記の内容で見学予約リクエストを送信します。
                <br />
                施設より確認の連絡が届きます。
              </p>

              <Button
                type="submit"
                className="w-full h-12 text-base"
                disabled={submitting}
              >
                {submitting ? (
                  <span className="flex items-center gap-2">
                    <span className="inline-block w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
                    送信中...
                  </span>
                ) : (
                  "予約リクエストを送信する"
                )}
              </Button>
            </>
          )}
        </form>
      </div>
    </div>
  );
}

// マッチIDを取得するヘルパー
async function getMatchId(userId: string, facilityId: string): Promise<string> {
  const res = await fetch(`/api/matches?user_id=${userId}`);
  if (!res.ok) return "";
  const { matches } = await res.json();
  const match = matches?.find(
    (m: { facility_id: string; id: string }) => m.facility_id === facilityId
  );
  return match?.id || "";
}
