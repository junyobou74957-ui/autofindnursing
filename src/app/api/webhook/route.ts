import { NextRequest, NextResponse } from "next/server";
import type { WebhookEvent } from "@line/bot-sdk";
import { messagingApi } from "@line/bot-sdk";
import { getLineClient, verifyLineSignature } from "@/lib/line/client";
import { getOrCreateUser, getCareReceiver } from "@/lib/line/user-manager";
import {
  processUserMessage,
  saveChatLog,
  getChatHistory,
} from "@/lib/ai/chat-agent";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function getSignature(request: NextRequest): string {
  return request.headers.get("x-line-signature") || "";
}

export async function POST(request: NextRequest): Promise<NextResponse> {
  try {
    const body = await request.text();
    const signature = getSignature(request);

    // 署名検証（セキュリティ必須）
    if (!verifyLineSignature(body, signature)) {
      console.error("Invalid LINE signature");
      return NextResponse.json({ error: "Invalid signature" }, { status: 401 });
    }

    const { events } = JSON.parse(body);

    // イベントを並列処理
    await Promise.all(
      events.map(async (event: WebhookEvent) => {
        try {
          await handleEvent(event);
        } catch (err) {
          console.error("Event handling error:", err);
        }
      })
    );

    return NextResponse.json({ status: "ok" });
  } catch (error) {
    console.error("Webhook error:", error);
    return NextResponse.json({ error: "Internal server error" }, { status: 500 });
  }
}

async function handleEvent(event: WebhookEvent): Promise<void> {
  const lineClient = getLineClient();

  if (event.type === "follow") {
    // 友達追加時の処理
    const lineUserId = event.source.userId;
    if (!lineUserId) return;

    try {
      // LINEプロフィール取得
      const profile = await lineClient.getProfile(lineUserId);
      await getOrCreateUser(lineUserId, {
        displayName: profile.displayName,
        pictureUrl: profile.pictureUrl ?? undefined,
        statusMessage: profile.statusMessage ?? undefined,
      });

      await lineClient.replyMessage({
        replyToken: event.replyToken,
        messages: [
          {
            type: "text",
            text: "はじめまして！AIケアマネージャーです。\n\n介護施設をお探しですか？ご家族の状況を教えていただければ、最適な施設をご提案します。\n\nまず、介護が必要な方の年齢を教えていただけますか？",
          },
        ],
      });
    } catch (err) {
      console.error("Follow event error:", err);
    }
    return;
  }

  if (event.type !== "message" || event.message.type !== "text") {
    return;
  }

  const lineUserId = event.source.userId;
  if (!lineUserId) return;

  const userMessage = event.message.text;

  // セッションIDの決定（グループ > ルーム > ユーザー）
  let sessionId = lineUserId;
  if (event.source.type === "group") {
    sessionId = event.source.groupId || lineUserId;
  } else if (event.source.type === "room") {
    sessionId = event.source.roomId || lineUserId;
  }

  try {
    // ユーザー取得または作成
    const user = await getOrCreateUser(lineUserId);

    // 介護対象者情報の取得
    const careReceiver = await getCareReceiver(user.id);

    // 会話履歴の取得
    const chatHistory = await getChatHistory(user.id, lineUserId, 20);

    // ユーザーメッセージをDBに保存（PIIマスキング済み）
    await saveChatLog(user.id, sessionId, "user", userMessage);

    // AI処理
    const response = await processUserMessage(
      user.id,
      userMessage,
      sessionId,
      chatHistory,
      careReceiver
    );

    // AI返答をDBに保存
    await saveChatLog(user.id, sessionId, "assistant", response.message, {
      suggested_facility_ids: response.suggestedFacilityIds,
    });

    // LINE返信メッセージの構築
    const replyMessages: messagingApi.TextMessage[] = [
      {
        type: "text",
        text: response.message,
      },
    ];

    // 施設提案がある場合はLIFFリンクを追加
    if (response.liffUrl && response.suggestedFacilityIds?.length) {
      const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
      replyMessages.push({
        type: "text",
        text: `🏥 提案施設の詳細・見学予約はこちらから：\n${appUrl}/liff/facilities?userId=${user.id}`,
      });
    }

    await lineClient.replyMessage({
      replyToken: event.replyToken,
      messages: replyMessages,
    });
  } catch (error) {
    console.error("Message handling error:", error);

    // エラー時のフォールバック返信
    await lineClient.replyMessage({
      replyToken: event.replyToken,
      messages: [
        {
          type: "text",
          text: "申し訳ございません。一時的な障害が発生しています。しばらく経ってから再度お試しください。",
        },
      ],
    });
  }
}
