"use client";

import Link from "next/link";
import Image from "next/image";
import { MapPin, JapaneseYen, Star } from "lucide-react";
import { Card, CardContent } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import type { Facility } from "@/types/database";

const facilityTypeMap: Record<string, string> = {
  tokuyou: "特養",
  roujin_hoken: "老健",
  kaigo_iryou: "療養型",
  yuryou_rouhin: "有料老人ホーム",
  saabisu_koukou: "サ高住",
  group_home: "GH",
  day_service: "デイ",
  other: "その他",
};

const vacancyConfig: Record<
  string,
  { label: string; variant: "success" | "warning" | "destructive" | "secondary" }
> = {
  available: { label: "空きあり", variant: "success" },
  waitlist: { label: "空き待ち", variant: "warning" },
  full: { label: "満室", variant: "destructive" },
  unknown: { label: "要確認", variant: "secondary" },
};

interface FacilityCardProps {
  facility: Facility;
  userId?: string;
  matchScore?: number;
}

export function FacilityCard({
  facility,
  userId,
  matchScore,
}: FacilityCardProps) {
  const imageUrls = facility.image_urls as string[];
  const vacancy = vacancyConfig[facility.vacancy_status] || vacancyConfig.unknown;
  const href = userId
    ? `/liff/facilities/${facility.id}?userId=${userId}`
    : `/liff/facilities/${facility.id}`;

  return (
    <Link href={href}>
      <Card className="overflow-hidden hover:shadow-md transition-shadow active:scale-[0.98]">
        {/* 施設画像 */}
        <div className="relative h-44 bg-gray-100">
          {imageUrls[0] ? (
            <Image
              src={imageUrls[0]}
              alt={facility.name}
              fill
              className="object-cover"
              sizes="(max-width: 768px) 100vw, 400px"
            />
          ) : (
            <div className="flex items-center justify-center h-full text-gray-400">
              <svg
                className="w-12 h-12"
                fill="none"
                stroke="currentColor"
                viewBox="0 0 24 24"
              >
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={1.5}
                  d="M19 21V5a2 2 0 00-2-2H7a2 2 0 00-2 2v16m14 0h2m-2 0h-5m-9 0H3m2 0h5M9 7h1m-1 4h1m4-4h1m-1 4h1m-5 10v-5a1 1 0 011-1h2a1 1 0 011 1v5m-4 0h4"
                />
              </svg>
            </div>
          )}
          <div className="absolute top-2 left-2 flex gap-1">
            <Badge variant="default" className="text-xs">
              {facilityTypeMap[facility.facility_type] || facility.facility_type}
            </Badge>
            <Badge variant={vacancy.variant} className="text-xs">
              {vacancy.label}
            </Badge>
          </div>
          {matchScore !== undefined && (
            <div className="absolute top-2 right-2">
              <Badge className="bg-purple-600 text-white text-xs">
                マッチ度 {matchScore}%
              </Badge>
            </div>
          )}
        </div>

        <CardContent className="p-4">
          {/* 施設名 */}
          <h3 className="font-semibold text-base text-gray-900 mb-1">
            {facility.name}
          </h3>

          {/* 所在地 */}
          <div className="flex items-center gap-1 text-gray-500 text-sm mb-2">
            <MapPin className="w-3.5 h-3.5 flex-shrink-0" />
            <span>
              {facility.prefecture}
              {facility.city}
            </span>
          </div>

          {/* 費用 */}
          <div className="flex items-center gap-1 text-gray-700 text-sm mb-2">
            <JapaneseYen className="w-3.5 h-3.5 flex-shrink-0" />
            <span>
              月額{" "}
              {facility.monthly_fee_min && facility.monthly_fee_max
                ? `${facility.monthly_fee_min}〜${facility.monthly_fee_max}万円`
                : facility.monthly_fee_min
                ? `${facility.monthly_fee_min}万円〜`
                : "要確認"}
            </span>
          </div>

          {/* 評価 */}
          {facility.rating && (
            <div className="flex items-center gap-1 text-sm">
              <Star className="w-3.5 h-3.5 text-yellow-400 fill-yellow-400 flex-shrink-0" />
              <span className="font-medium">{facility.rating}</span>
              <span className="text-gray-400">
                ({facility.review_count}件)
              </span>
            </div>
          )}

          {/* 説明 */}
          {facility.description && (
            <p className="text-gray-500 text-xs mt-2 line-clamp-2">
              {facility.description}
            </p>
          )}
        </CardContent>
      </Card>
    </Link>
  );
}
