import { createServiceRoleClient } from "@/lib/supabase/server";
import type { Facility } from "@/types/database";

export interface FacilitySearchParams {
  prefecture?: string;
  city?: string;
  care_levels?: string[];
  required_medical_care?: string[];
  monthly_budget_max?: number;
  facility_types?: string[];
  dementia_care?: boolean;
  vacancy_only?: boolean;
}

export interface FacilitySearchResult {
  facilities: Facility[];
  total: number;
}

/**
 * 介護施設を検索する
 * AIが生成した検索クエリに基づいてDBから施設を取得する
 */
export async function searchFacilities(
  params: FacilitySearchParams
): Promise<FacilitySearchResult> {
  const supabase = createServiceRoleClient();

  let query = supabase
    .from("facilities")
    .select("*")
    .eq("is_active", true);

  // 都道府県フィルター
  if (params.prefecture) {
    query = query.eq("prefecture", params.prefecture);
  }

  // 市区町村フィルター
  if (params.city) {
    query = query.ilike("city", `%${params.city}%`);
  }

  // 月額費用上限フィルター
  if (params.monthly_budget_max) {
    query = query.lte("monthly_fee_min", params.monthly_budget_max);
  }

  // 空き状況フィルター
  if (params.vacancy_only) {
    query = query.eq("vacancy_status", "available");
  }

  // 施設タイプフィルター
  if (params.facility_types && params.facility_types.length > 0) {
    query = query.in("facility_type", params.facility_types);
  }

  const { data: facilities, error } = await query
    .order("rating", { ascending: false })
    .limit(10);

  if (error) {
    console.error("Facility search error:", error);
    return { facilities: [], total: 0 };
  }

  // クライアントサイドでの追加フィルタリング（JSONBカラム）
  let filtered: Facility[] = facilities || [];

  // 対応介護度のフィルタリング
  if (params.care_levels && params.care_levels.length > 0) {
    filtered = filtered.filter((f) => {
      const accepted = f.accepted_care_levels as string[];
      return params.care_levels!.some((level) => accepted.includes(level));
    });
  }

  // 必要医療ケアの対応可否フィルタリング
  if (params.required_medical_care && params.required_medical_care.length > 0) {
    filtered = filtered.filter((f) => {
      const supported = f.supported_medical_care as string[];
      return params.required_medical_care!.every((care) =>
        supported.includes(care)
      );
    });
  }

  // 認知症ケア対応フィルタリング
  if (params.dementia_care) {
    filtered = filtered.filter((f) => {
      const features = f.features as string[];
      return (
        features.includes("dementia_care") ||
        f.facility_type === "group_home"
      );
    });
  }

  return { facilities: filtered, total: filtered.length };
}

/**
 * 施設情報をLLMに渡せる形式のテキストに変換する
 */
export function formatFacilitiesForAI(facilities: Facility[]): string {
  if (facilities.length === 0) {
    return "現在の条件に合致する施設が見つかりませんでした。";
  }

  const facilityTypeMap: Record<string, string> = {
    tokuyou: "特別養護老人ホーム",
    roujin_hoken: "介護老人保健施設",
    kaigo_iryou: "介護療養型医療施設",
    yuryou_rouhin: "有料老人ホーム",
    saabisu_koukou: "サービス付き高齢者向け住宅",
    group_home: "グループホーム",
    day_service: "デイサービス",
    other: "その他",
  };

  const vacancyMap: Record<string, string> = {
    available: "空きあり",
    waitlist: "空き待ち",
    full: "満室",
    unknown: "要確認",
  };

  return facilities
    .map((f, i) => {
      const lines = [
        `【施設${i + 1}】${f.name}`,
        `種別: ${facilityTypeMap[f.facility_type] || f.facility_type}`,
        `所在地: ${f.prefecture}${f.city}`,
        `月額費用: ${f.monthly_fee_min}〜${f.monthly_fee_max}万円`,
        f.initial_cost_max
          ? `入居一時金: ${f.initial_cost_min}〜${f.initial_cost_max}万円`
          : "入居一時金: なし",
        `空き状況: ${vacancyMap[f.vacancy_status] || f.vacancy_status}`,
        f.rating ? `評価: ${f.rating}/5.0 (${f.review_count}件)` : "",
        f.description ? `説明: ${f.description}` : "",
        `施設ID: ${f.id}`,
      ];
      return lines.filter(Boolean).join("\n");
    })
    .join("\n\n---\n\n");
}
