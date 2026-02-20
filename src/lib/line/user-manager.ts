import { createServiceRoleClient } from "@/lib/supabase/server";
import type { User, CareReceiver } from "@/types/database";

/**
 * LINE User IDからSupabaseのユーザーを取得または作成する
 */
export async function getOrCreateUser(
  lineUserId: string,
  profile?: {
    displayName?: string;
    pictureUrl?: string;
    statusMessage?: string;
  }
): Promise<User> {
  const supabase = createServiceRoleClient();

  // 既存ユーザーを検索
  const { data: existingUser } = await supabase
    .from("users")
    .select("*")
    .eq("line_user_id", lineUserId)
    .single();

  if (existingUser) {
    // プロフィール情報が更新されていれば更新
    if (profile?.displayName || profile?.pictureUrl) {
      const { data: updated } = await supabase
        .from("users")
        .update({
          display_name: profile.displayName || existingUser.display_name,
          picture_url: profile.pictureUrl || existingUser.picture_url,
          status_message: profile.statusMessage || existingUser.status_message,
        })
        .eq("id", existingUser.id)
        .select()
        .single();
      return updated || existingUser;
    }
    return existingUser;
  }

  // 新規ユーザー作成
  const { data: newUser, error } = await supabase
    .from("users")
    .insert({
      line_user_id: lineUserId,
      display_name: profile?.displayName,
      picture_url: profile?.pictureUrl,
      status_message: profile?.statusMessage,
    })
    .select()
    .single();

  if (error || !newUser) {
    throw new Error(`Failed to create user: ${error?.message}`);
  }

  return newUser;
}

/**
 * ユーザーの介護対象者情報を取得する
 */
export async function getCareReceiver(userId: string): Promise<CareReceiver | null> {
  const supabase = createServiceRoleClient();

  const { data } = await supabase
    .from("care_receivers")
    .select("*")
    .eq("user_id", userId)
    .order("created_at", { ascending: false })
    .limit(1)
    .single();

  return data || null;
}

/**
 * 介護対象者情報を作成または更新する
 */
export async function upsertCareReceiver(
  userId: string,
  updates: Partial<Omit<CareReceiver, "id" | "user_id" | "created_at" | "updated_at">>
): Promise<CareReceiver | null> {
  const supabase = createServiceRoleClient();

  const existing = await getCareReceiver(userId);

  if (existing) {
    const { data, error } = await supabase
      .from("care_receivers")
      .update(updates)
      .eq("id", existing.id)
      .select()
      .single();

    if (error) {
      console.error("Failed to update care_receiver:", error);
      return null;
    }
    return data;
  } else {
    const { data, error } = await supabase
      .from("care_receivers")
      .insert({ user_id: userId, ...updates })
      .select()
      .single();

    if (error) {
      console.error("Failed to create care_receiver:", error);
      return null;
    }
    return data;
  }
}
