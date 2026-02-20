import { generateText, tool, stepCountIs } from "ai";
import { zodSchema } from "@ai-sdk/provider-utils";
import { anthropic } from "@ai-sdk/anthropic";
import { z } from "zod";
import { maskPII, anonymizeCareReceiver } from "@/lib/pii-masker";
import { searchFacilities, formatFacilitiesForAI } from "@/lib/ai/facility-search";
import { createServiceRoleClient } from "@/lib/supabase/server";
import type { CareReceiver, ChatLog } from "@/types/database";

const MODEL = "claude-3-5-sonnet-20241022";

const SYSTEM_PROMPT = `あなたは「AIケアマネージャー」です。高齢者の家族が介護施設を探すお手伝いをする、親切で専門知識のあるアシスタントです。

## あなたの役割
- ユーザーの状況を丁寧にヒアリングする
- 要介護度・認知症レベル・必要な医療ケア・予算・希望エリアなどの情報を収集する
- 収集した情報を基に、最適な介護施設を提案する
- 見学予約のサポートをする

## 重要なルール
1. 絶対に個人識別情報（実名・電話番号・詳細な住所）を聞かないでください
2. 介護・医療に関する専門用語は分かりやすく説明してください
3. ユーザーの不安や悩みに共感しながら、温かく対応してください
4. 施設を提案する際は、ユーザーの条件に合った具体的な理由を説明してください
5. 見学予約はLIFFアプリのリンクへ誘導してください
6. 医療行為や医療診断はできません。医療的なアドバイスは医師や医療機関にご相談するよう案内してください

## 収集すべき情報
- 介護対象者の年齢、性別
- 要介護度（要支援1-2、要介護1-5）
- 認知症の有無・程度
- 必要な医療ケア（経管栄養、痰吸引、酸素療法など）
- 移動能力
- 希望エリア（都道府県・市区町村）
- 月額予算
- 入居希望時期

## 返答スタイル
- 簡潔で分かりやすい日本語を使用してください
- LINEのメッセージとして適切な長さに収めてください（長すぎず、短すぎず）
- 必要に応じて箇条書きを使用してください
- 絵文字は控えめに使用してください（1-2個程度）`;

interface ChatMessage {
  role: "user" | "assistant";
  content: string;
}

interface AgentResponse {
  message: string;
  suggestedFacilityIds?: string[];
  shouldUpdateCareReceiver?: Partial<CareReceiver>;
  liffUrl?: string;
}

export async function processUserMessage(
  userId: string,
  userMessage: string,
  sessionId: string,
  chatHistory: ChatLog[],
  careReceiver?: CareReceiver | null
): Promise<AgentResponse> {
  // Step 1: ユーザーメッセージのPIIマスキング
  const { maskedText: maskedUserMessage, detectedPIITypes } = maskPII(userMessage);

  if (detectedPIITypes.length > 0) {
    console.log(`PII detected and masked: ${detectedPIITypes.join(", ")}`);
  }

  // Step 2: 会話履歴の構築（直近10件）
  const recentHistory = chatHistory.slice(-10);
  const messages: ChatMessage[] = recentHistory.map((log) => ({
    role: log.role as "user" | "assistant",
    content: log.content,
  }));
  messages.push({ role: "user", content: maskedUserMessage });

  // Step 3: ケアレシーバー情報の匿名化コンテキスト
  let careReceiverContext = "";
  if (careReceiver) {
    careReceiverContext = `\n\n## 現在把握している介護対象者の情報\n${anonymizeCareReceiver(careReceiver)}`;
  }

  // Step 4: Vercel AI SDK + Anthropic Claude でテキスト生成
  const { text: aiResponse } = await generateText({
    model: anthropic(MODEL),
    system: SYSTEM_PROMPT + careReceiverContext,
    messages,
    tools: {
      searchFacilities: tool({
        description:
          "介護施設を検索します。ユーザーの条件に合った施設をデータベースから取得します。",
        inputSchema: zodSchema(z.object({
          prefecture: z.string().optional().describe("希望都道府県"),
          city: z.string().optional().describe("希望市区町村"),
          care_levels: z
            .array(z.string())
            .optional()
            .describe("要介護度の配列 (例: ['care3', 'care4'])"),
          required_medical_care: z
            .array(z.string())
            .optional()
            .describe("必要な医療ケアの配列"),
          monthly_budget_max: z
            .number()
            .optional()
            .describe("月額費用の上限（万円）"),
          facility_types: z
            .array(z.string())
            .optional()
            .describe("施設タイプの配列"),
          dementia_care: z
            .boolean()
            .optional()
            .describe("認知症ケア対応が必要か"),
          vacancy_only: z
            .boolean()
            .optional()
            .describe("空きのある施設のみを検索するか"),
        })),
        execute: async (params) => {
          const result = await searchFacilities(params);
          return {
            count: result.total,
            facilitiesText: formatFacilitiesForAI(result.facilities),
            facilityIds: result.facilities.map((f) => f.id),
          };
        },
      }),

      updateCareReceiverInfo: tool({
        description:
          "会話から収集した介護対象者の情報を更新します。新しい情報が判明したときに呼び出します。",
        inputSchema: zodSchema(z.object({
          age: z.number().optional().describe("年齢"),
          gender: z
            .enum(["male", "female", "other", "unknown"])
            .optional()
            .describe("性別"),
          care_level: z
            .enum([
              "support1",
              "support2",
              "care1",
              "care2",
              "care3",
              "care4",
              "care5",
            ])
            .optional()
            .describe("介護度"),
          dementia_level: z
            .enum(["none", "mild", "moderate", "severe"])
            .optional()
            .describe("認知症レベル"),
          required_medical_care: z
            .array(z.string())
            .optional()
            .describe("必要な医療ケア"),
          mobility_level: z
            .enum([
              "independent",
              "cane",
              "walker",
              "wheelchair",
              "bedridden",
            ])
            .optional()
            .describe("移動能力"),
          preferred_prefecture: z.string().optional().describe("希望都道府県"),
          preferred_city: z.string().optional().describe("希望市区町村"),
          monthly_budget_min: z.number().optional().describe("月額予算下限（万円）"),
          monthly_budget_max: z.number().optional().describe("月額予算上限（万円）"),
          move_in_timing: z
            .enum([
              "urgent",
              "within_1month",
              "within_3months",
              "within_6months",
              "undecided",
            ])
            .optional()
            .describe("入居希望時期"),
        })),
        execute: async (params) => {
          // 実際のDB更新はAPIルートで行う
          return { success: true, updatedFields: Object.keys(params) };
        },
      }),
    },
    stopWhen: stepCountIs(4),
  });

  // Step 5: 提案施設IDの抽出（AIの返答から）
  const facilityIdPattern =
    /[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/gi;
  const suggestedFacilityIds = aiResponse.match(facilityIdPattern) || [];

  // LIFF URLの生成（施設提案がある場合）
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || "http://localhost:3000";
  const liffUrl =
    suggestedFacilityIds.length > 0
      ? `${appUrl}/liff/facilities?userId=${userId}`
      : undefined;

  return {
    message: aiResponse,
    suggestedFacilityIds,
    liffUrl,
  };
}

/**
 * チャット履歴をDBに保存する
 */
export async function saveChatLog(
  userId: string,
  sessionId: string,
  role: "user" | "assistant",
  content: string,
  metadata: Record<string, unknown> = {}
): Promise<void> {
  const supabase = createServiceRoleClient();

  // ユーザーメッセージはPIIマスキングして保存
  const contentToSave =
    role === "user" ? maskPII(content).maskedText : content;

  const { error } = await supabase.from("chat_logs").insert({
    user_id: userId,
    session_id: sessionId,
    role,
    content: contentToSave,
    metadata,
  });

  if (error) {
    console.error("Failed to save chat log:", error);
  }
}

/**
 * ユーザーのチャット履歴を取得する
 */
export async function getChatHistory(
  userId: string,
  sessionId?: string,
  limit = 20
): Promise<ChatLog[]> {
  const supabase = createServiceRoleClient();

  let query = supabase
    .from("chat_logs")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: true })
    .limit(limit);

  if (sessionId) {
    query = query.eq("session_id", sessionId);
  }

  const { data, error } = await query;

  if (error) {
    console.error("Failed to get chat history:", error);
    return [];
  }

  return data || [];
}
