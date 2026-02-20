import { NextRequest, NextResponse } from "next/server";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { z } from "zod";

export const dynamic = "force-dynamic";

const createMatchSchema = z.object({
  user_id: z.string().uuid(),
  facility_id: z.string().uuid(),
  care_receiver_id: z.string().uuid().optional(),
  match_score: z.number().int().min(0).max(100).optional(),
  match_reason: z.string().optional(),
});

const updateMatchSchema = z.object({
  id: z.string().uuid(),
  user_id: z.string().uuid(),
  status: z
    .enum([
      "proposed",
      "viewed",
      "tour_requested",
      "tour_scheduled",
      "tour_completed",
      "contracted",
      "declined",
      "cancelled",
    ])
    .optional(),
  tour_date: z.string().datetime().optional(),
  tour_notes: z.string().optional(),
});

// ユーザーのマッチ一覧取得
export async function GET(request: NextRequest): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);
  const userId = searchParams.get("user_id");

  if (!userId) {
    return NextResponse.json({ error: "user_id is required" }, { status: 400 });
  }

  const supabase = createServiceRoleClient();

  const { data: matches, error } = await supabase
    .from("matches")
    .select(
      `
      *,
      facilities (
        id, name, facility_type, prefecture, city,
        monthly_fee_min, monthly_fee_max,
        vacancy_status, rating, image_urls, description
      )
    `
    )
    .eq("user_id", userId)
    .order("created_at", { ascending: false });

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json({ matches: matches || [] });
}

// マッチを作成（AIが施設提案したとき）
export async function POST(request: NextRequest): Promise<NextResponse> {
  const body = await request.json();
  const parsed = createMatchSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const supabase = createServiceRoleClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const matchesTable = supabase.from("matches") as any;

  const { data, error } = await matchesTable
    .upsert(
      {
        ...parsed.data,
        status: "proposed",
      },
      { onConflict: "user_id,facility_id" }
    )
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data, { status: 201 });
}

// マッチのステータス更新（見学予約など）
export async function PATCH(request: NextRequest): Promise<NextResponse> {
  const body = await request.json();
  const parsed = updateMatchSchema.safeParse(body);

  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.flatten() },
      { status: 400 }
    );
  }

  const { id, user_id, ...updates } = parsed.data;
  const supabase = createServiceRoleClient();

  // ユーザー確認（自分のマッチのみ更新可能）
  const { data: existing } = await supabase
    .from("matches")
    .select("id")
    .eq("id", id)
    .eq("user_id", user_id)
    .single();

  if (!existing) {
    return NextResponse.json(
      { error: "Match not found or unauthorized" },
      { status: 404 }
    );
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  const { data, error } = await (supabase.from("matches") as any)
    .update(updates)
    .eq("id", id)
    .select()
    .single();

  if (error) {
    return NextResponse.json({ error: error.message }, { status: 500 });
  }

  return NextResponse.json(data);
}
