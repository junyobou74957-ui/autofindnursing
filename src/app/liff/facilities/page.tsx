import { Suspense } from "react";
import { searchFacilities } from "@/lib/ai/facility-search";
import { createServiceRoleClient } from "@/lib/supabase/server";
import { FacilityCard } from "@/components/liff/FacilityCard";
import { Skeleton } from "@/components/ui/skeleton";
import type { Match } from "@/types/database";

interface PageProps {
  searchParams: Promise<{ userId?: string; [key: string]: string | undefined }>;
}

async function FacilitiesContent({ userId }: { userId?: string }) {
  // AIが提案した施設のマッチ情報を取得
  let matchedFacilityIds: string[] = [];
  let matchMap: Record<string, Match> = {};

  if (userId) {
    const supabase = createServiceRoleClient();
    const { data: matches } = await supabase
      .from("matches")
      .select("*")
      .eq("user_id", userId)
      .in("status", ["proposed", "viewed", "tour_requested", "tour_scheduled"]);

    if (matches && matches.length > 0) {
      matchedFacilityIds = matches.map((m: Match) => m.facility_id);
      matchMap = Object.fromEntries(matches.map((m: Match) => [m.facility_id, m]));
    }
  }

  // 施設を取得（マッチ済み施設 + 一般施設）
  const { facilities } = await searchFacilities({ vacancy_only: false });

  // マッチ済みを先頭に、その後その他施設を表示
  const matchedFacilities = facilities.filter((f) =>
    matchedFacilityIds.includes(f.id)
  );
  const otherFacilities = facilities.filter(
    (f) => !matchedFacilityIds.includes(f.id)
  );
  const orderedFacilities = [...matchedFacilities, ...otherFacilities];

  return (
    <div className="px-4 py-4 space-y-4">
      {userId && matchedFacilities.length > 0 && (
        <div>
          <h2 className="text-sm font-semibold text-blue-700 mb-3 flex items-center gap-1">
            <span className="inline-block w-2 h-2 rounded-full bg-blue-600"></span>
            AIおすすめ施設
          </h2>
          <div className="space-y-3">
            {matchedFacilities.map((facility) => (
              <FacilityCard
                key={facility.id}
                facility={facility}
                userId={userId}
                matchScore={matchMap[facility.id]?.match_score ?? undefined}
              />
            ))}
          </div>
        </div>
      )}

      <div>
        {userId && matchedFacilities.length > 0 && (
          <h2 className="text-sm font-semibold text-gray-700 mb-3">
            その他の施設
          </h2>
        )}
        {orderedFacilities.length === 0 ? (
          <div className="text-center py-12 text-gray-400">
            <svg
              className="w-12 h-12 mx-auto mb-3"
              fill="none"
              stroke="currentColor"
              viewBox="0 0 24 24"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={1.5}
                d="M9.172 16.172a4 4 0 015.656 0M9 10h.01M15 10h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z"
              />
            </svg>
            <p className="text-sm">施設が見つかりませんでした</p>
          </div>
        ) : (
          <div className="space-y-3">
            {otherFacilities.map((facility) => (
              <FacilityCard
                key={facility.id}
                facility={facility}
                userId={userId}
              />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}

function FacilitiesLoading() {
  return (
    <div className="px-4 py-4 space-y-3">
      {[1, 2, 3].map((i) => (
        <div key={i} className="rounded-xl overflow-hidden">
          <Skeleton className="h-44 w-full" />
          <div className="p-4 space-y-2 bg-white border border-gray-200 rounded-b-xl">
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-4 w-1/2" />
            <Skeleton className="h-4 w-1/3" />
          </div>
        </div>
      ))}
    </div>
  );
}

export default async function FacilitiesPage({ searchParams }: PageProps) {
  const params = await searchParams;
  const userId = params.userId;

  return (
    <div>
      <div className="px-4 pt-4 pb-2">
        <h2 className="text-lg font-bold text-gray-900">施設一覧</h2>
        <p className="text-sm text-gray-500 mt-0.5">
          {userId ? "AIが選んだおすすめ施設を含む一覧です" : "介護施設の一覧です"}
        </p>
      </div>
      <Suspense fallback={<FacilitiesLoading />}>
        <FacilitiesContent userId={userId} />
      </Suspense>
    </div>
  );
}
