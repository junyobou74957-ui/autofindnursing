import { notFound } from "next/navigation";
import Link from "next/link";
import Image from "next/image";
import { MapPin, Phone, Globe, Star, ChevronLeft, JapaneseYen, Heart, Building2 } from "lucide-react";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Separator } from "@/components/ui/separator";
import type { Facility } from "@/types/database";

interface PageProps {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ userId?: string }>;
}

const facilityTypeMap: Record<string, string> = {
  tokuyou: "特別養護老人ホーム",
  roujin_hoken: "介護老人保健施設",
  kaigo_iryou: "介護療養型医療施設",
  yuryou_rouhin: "有料老人ホーム（介護付）",
  saabisu_koukou: "サービス付き高齢者向け住宅",
  group_home: "グループホーム",
  day_service: "デイサービス",
  other: "その他",
};

const medicalCareMap: Record<string, string> = {
  tube_feeding: "経管栄養",
  suction: "痰吸引",
  oxygen_therapy: "酸素療法",
  insulin_injection: "インスリン注射",
  tracheotomy: "気管切開",
  iv_drip: "点滴",
  oral_care: "口腔ケア",
  skin_care: "褥瘡ケア",
};

const featureMap: Record<string, string> = {
  individual_rooms: "個室",
  private_rooms: "全室個室",
  garden: "庭園",
  rehabilitation: "リハビリ",
  dementia_care: "認知症対応",
  small_group: "少人数制",
  homelike: "家庭的雰囲気",
  cooking_together: "料理活動",
  pt_ot_st: "PT・OT・ST在籍",
  home_discharge_support: "在宅復帰支援",
  restaurant: "レストラン",
  beauty_salon: "美容室",
  activities: "アクティビティ充実",
  "24h_nursing": "24時間看護師常駐",
  individual_units: "独立した居室",
  concierge: "コンシェルジュ",
  nearby_hospital: "病院隣接",
  pet_friendly: "ペット可",
};

const vacancyConfig: Record<
  string,
  { label: string; className: string }
> = {
  available: { label: "空きあり", className: "bg-green-100 text-green-800" },
  waitlist: { label: "空き待ち", className: "bg-yellow-100 text-yellow-800" },
  full: { label: "満室", className: "bg-red-100 text-red-800" },
  unknown: { label: "要確認", className: "bg-gray-100 text-gray-700" },
};

async function markAsViewed(facilityId: string, userId: string) {
  const supabase = createServiceRoleClient();
  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  await (supabase.from("matches") as any)
    .update({ status: "viewed" })
    .eq("facility_id", facilityId)
    .eq("user_id", userId)
    .eq("status", "proposed");
}

export default async function FacilityDetailPage({
  params,
  searchParams,
}: PageProps) {
  const { id } = await params;
  const { userId } = await searchParams;

  const supabase = createServiceRoleClient();
  const { data: facilityRaw } = await supabase
    .from("facilities")
    .select("*")
    .eq("id", id)
    .eq("is_active", true)
    .single();

  if (!facilityRaw) notFound();
  const facility = facilityRaw as unknown as Facility;

  // 閲覧済みに更新
  if (userId) {
    await markAsViewed(id, userId);
  }

  const imageUrls = facility.image_urls as string[];
  const supportedCare = facility.supported_medical_care as string[];
  const features = facility.features as string[];
  const careLevels = facility.accepted_care_levels as string[];
  const vacancy = vacancyConfig[facility.vacancy_status] || vacancyConfig.unknown;

  return (
    <div className="pb-24">
      {/* 戻るボタン */}
      <div className="px-4 py-3">
        <Link
          href={userId ? `/liff/facilities?userId=${userId}` : "/liff/facilities"}
          className="inline-flex items-center gap-1 text-sm text-gray-600 hover:text-gray-900"
        >
          <ChevronLeft className="w-4 h-4" />
          施設一覧に戻る
        </Link>
      </div>

      {/* メイン画像 */}
      <div className="relative h-56 bg-gray-100">
        {imageUrls[0] ? (
          <Image
            src={imageUrls[0]}
            alt={facility.name}
            fill
            className="object-cover"
            sizes="(max-width: 768px) 100vw, 800px"
            priority
          />
        ) : (
          <div className="flex items-center justify-center h-full text-gray-300">
            <Building2 className="w-16 h-16" />
          </div>
        )}
        <div className="absolute bottom-3 left-3">
          <span
            className={`text-xs font-semibold px-2.5 py-1 rounded-full ${vacancy.className}`}
          >
            {vacancy.label}
          </span>
        </div>
      </div>

      <div className="px-4 py-4">
        {/* 施設名・評価 */}
        <div className="flex items-start justify-between gap-2 mb-1">
          <h1 className="text-xl font-bold text-gray-900 leading-tight">
            {facility.name}
          </h1>
          {facility.rating && (
            <div className="flex items-center gap-1 flex-shrink-0">
              <Star className="w-4 h-4 text-yellow-400 fill-yellow-400" />
              <span className="font-semibold text-sm">{facility.rating}</span>
              <span className="text-gray-400 text-xs">
                ({facility.review_count})
              </span>
            </div>
          )}
        </div>

        {/* 施設タイプ */}
        <Badge variant="secondary" className="mb-3">
          {facilityTypeMap[facility.facility_type] || facility.facility_type}
        </Badge>

        {/* 所在地 */}
        <div className="flex items-center gap-1.5 text-gray-600 text-sm mb-1">
          <MapPin className="w-4 h-4 flex-shrink-0" />
          <span>
            {facility.prefecture}
            {facility.city}
            {facility.address}
          </span>
        </div>

        {/* 費用 */}
        <div className="flex items-center gap-1.5 text-gray-700 text-sm mb-1">
          <JapaneseYen className="w-4 h-4 flex-shrink-0" />
          <div>
            <span>
              月額{" "}
              {facility.monthly_fee_min && facility.monthly_fee_max
                ? `${facility.monthly_fee_min}〜${facility.monthly_fee_max}万円`
                : "要確認"}
            </span>
            {facility.initial_cost_max ? (
              <span className="text-gray-500 ml-2">
                入居一時金{" "}
                {facility.initial_cost_min !== null
                  ? `${facility.initial_cost_min}〜`
                  : ""}
                {facility.initial_cost_max}万円
              </span>
            ) : (
              <span className="text-gray-500 ml-2">入居一時金なし</span>
            )}
          </div>
        </div>

        <Separator className="my-4" />

        {/* 施設概要 */}
        {facility.description && (
          <>
            <section>
              <h2 className="font-semibold text-gray-900 mb-2">施設概要</h2>
              <p className="text-sm text-gray-600 leading-relaxed">
                {facility.description}
              </p>
            </section>
            <Separator className="my-4" />
          </>
        )}

        {/* 対応介護度 */}
        {careLevels.length > 0 && (
          <>
            <section>
              <h2 className="font-semibold text-gray-900 mb-2">対応介護度</h2>
              <div className="flex flex-wrap gap-2">
                {careLevels.map((level) => {
                  const levelMap: Record<string, string> = {
                    support1: "要支援1",
                    support2: "要支援2",
                    care1: "要介護1",
                    care2: "要介護2",
                    care3: "要介護3",
                    care4: "要介護4",
                    care5: "要介護5",
                  };
                  return (
                    <Badge key={level} variant="outline">
                      {levelMap[level] || level}
                    </Badge>
                  );
                })}
              </div>
            </section>
            <Separator className="my-4" />
          </>
        )}

        {/* 対応医療ケア */}
        {supportedCare.length > 0 && (
          <>
            <section>
              <h2 className="font-semibold text-gray-900 mb-2">
                対応医療ケア
              </h2>
              <div className="flex flex-wrap gap-2">
                {supportedCare.map((care) => (
                  <Badge key={care} variant="secondary" className="text-xs">
                    {medicalCareMap[care] || care}
                  </Badge>
                ))}
              </div>
            </section>
            <Separator className="my-4" />
          </>
        )}

        {/* 施設の特徴 */}
        {features.length > 0 && (
          <>
            <section>
              <h2 className="font-semibold text-gray-900 mb-2">施設の特徴</h2>
              <div className="flex flex-wrap gap-2">
                {features.map((feature) => (
                  <span
                    key={feature}
                    className="inline-flex items-center gap-1 text-xs bg-blue-50 text-blue-700 px-2.5 py-1 rounded-full"
                  >
                    <Heart className="w-3 h-3" />
                    {featureMap[feature] || feature}
                  </span>
                ))}
              </div>
            </section>
            <Separator className="my-4" />
          </>
        )}

        {/* 連絡先 */}
        {(facility.phone || facility.website_url) && (
          <section>
            <h2 className="font-semibold text-gray-900 mb-2">連絡先</h2>
            <div className="space-y-2">
              {facility.phone && (
                <a
                  href={`tel:${facility.phone}`}
                  className="flex items-center gap-2 text-sm text-blue-600 hover:underline"
                >
                  <Phone className="w-4 h-4" />
                  {facility.phone}
                </a>
              )}
              {facility.website_url && (
                <a
                  href={facility.website_url}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="flex items-center gap-2 text-sm text-blue-600 hover:underline"
                >
                  <Globe className="w-4 h-4" />
                  公式ウェブサイト
                </a>
              )}
            </div>
          </section>
        )}
      </div>

      {/* 見学予約ボタン（フィックス） */}
      <div className="fixed bottom-0 left-0 right-0 bg-white border-t border-gray-200 p-4">
        <div className="max-w-2xl mx-auto">
          {userId ? (
            <Link
              href={`/liff/booking?facilityId=${facility.id}&userId=${userId}`}
              className="block"
            >
              <Button className="w-full h-12 text-base">
                見学を予約する
              </Button>
            </Link>
          ) : (
            <Button className="w-full h-12 text-base" disabled>
              見学を予約する（要ログイン）
            </Button>
          )}
        </div>
      </div>
    </div>
  );
}
