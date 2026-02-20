import { NextRequest, NextResponse } from "next/server";
import { searchFacilities } from "@/lib/ai/facility-search";

export const dynamic = "force-dynamic";

export async function GET(request: NextRequest): Promise<NextResponse> {
  const { searchParams } = new URL(request.url);

  const params = {
    prefecture: searchParams.get("prefecture") || undefined,
    city: searchParams.get("city") || undefined,
    care_levels: searchParams.get("care_levels")?.split(",") || undefined,
    required_medical_care:
      searchParams.get("required_medical_care")?.split(",") || undefined,
    monthly_budget_max: searchParams.get("monthly_budget_max")
      ? Number(searchParams.get("monthly_budget_max"))
      : undefined,
    facility_types: searchParams.get("facility_types")?.split(",") || undefined,
    dementia_care: searchParams.get("dementia_care") === "true" || undefined,
    vacancy_only: searchParams.get("vacancy_only") === "true" || undefined,
  };

  const result = await searchFacilities(params);

  return NextResponse.json(result);
}
