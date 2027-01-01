
import { supabase } from "./supabase";
import { VerificationResponse } from "./verification";

export type ConsumerHistoryRecord = {
  id: string;
  barcode: string;
  brand: string | null;
  product_name: string | null;
  category: string | null;
  verification_status: string;
  risk_level: string | null;
  risk_score: number | null;
  identifiers_match: boolean | null;
  result_note: string | null;
  evidence_photo_path: string | null;
  location_label?: string | null;
  gps_accuracy?: number | null;
  latitude?: number | null;
  longitude?: number | null;
  captured_at?: string | null;
  created_at: string;
};

export type ConsumerProductReport = {
  id: string;
  user_id: string;
  report_reference: string;
  manufacturer_id?: string | null;
  serial_number?: string | null;
  barcode: string | null;
  product_name: string | null;
  brand: string | null;
  report_type: string;
  report_subtype: string | null;
  description: string;
  photo_path: string | null;
  status: string;
  created_at: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  resolution_note: string | null;
};

type SaveVerificationHistoryParams = {
  barcode: string;
  category?: string | null;
  evidencePhotoPath?: string | null;
  result: VerificationResponse;
};

export type SaveProductReportParams = {
  barcode?: string | null;
  qrToken?: string | null;
  productName?: string | null;
  brand?: string | null;
  reportType: string;
  reportSubtype?: string | null;
  description: string;
  photoPath?: string | null;
};


export type ConsumerActivityStats = {
  totalScans: number;
  verifiedScans: number;
  suspiciousScans: number;
  unverifiedScans: number;
  reportsSubmitted: number;
};

export type BeverageBrandResult = {
  status: "winner" | "tie" | "insufficient";
  brand: string | null;
  count: number;
};

export async function saveConsumerVerificationHistory({
  barcode,
  category,
  evidencePhotoPath,
  result,
}: SaveVerificationHistoryParams): Promise<boolean> {
  try {
    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      console.error(
        "VERITY history: authenticated user unavailable.",
        userError?.message
      );
      return false;
    }

    const { error } = await supabase
      .from("consumer_verification_history")
      .insert({
        user_id: user.id,
        barcode: barcode.trim(),
        brand: result.product?.brand ?? null,
        product_name: result.product?.product_name ?? null,
        category: category || null,
        verification_status: result.verification,
        risk_level: result.risk_level ?? null,
        risk_score: result.risk_score ?? null,
        identifiers_match: result.identifiers_match ?? null,
        result_note: result.note ?? null,
        evidence_photo_path: evidencePhotoPath ?? null,
      });

    if (error) {
      console.error(
        "VERITY history could not be saved:",
        error.message
      );
      return false;
    }

    return true;
  } catch (error) {
    console.error("Unexpected VERITY history error:", error);
    return false;
  }
}

export async function getConsumerVerificationHistory(): Promise<
  ConsumerHistoryRecord[]
> {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    throw new Error("Your VERITY account could not be verified.");
  }

  const { data, error } = await supabase
    .from("consumer_verification_history")
    .select("*")
    .eq("user_id", user.id);

  if (error) {
    console.error("VERITY history loading failed:", error.message);
    throw new Error("Unable to load your scan history.");
  }

  const records = (data || []) as ConsumerHistoryRecord[];
    const evidencePaths = records
    .map((record) => record.evidence_photo_path)
    .filter((path): path is string => Boolean(path));

  if (evidencePaths.length > 0) {
    const { data: evidenceRows, error: evidenceError } = await supabase
      .from("scan_evidence")
      .select(
        "photo_path, location_label, gps_accuracy, latitude, longitude, captured_at"
      )
      .eq("user_id", user.id)
      .in("photo_path", evidencePaths);

    if (evidenceError) {
      console.error(
        "VERITY location evidence loading failed:",
        evidenceError.message
      );
    } else {
      const evidenceByPath = new Map(
        (evidenceRows || []).map((evidence) => [
          evidence.photo_path,
          evidence,
        ])
      );

      records.forEach((record) => {
        const evidence = record.evidence_photo_path
          ? evidenceByPath.get(record.evidence_photo_path)
          : undefined;

        if (evidence) {
          record.location_label = evidence.location_label;
          record.gps_accuracy = evidence.gps_accuracy;
          record.latitude = evidence.latitude;
          record.longitude = evidence.longitude;
          record.captured_at = evidence.captured_at;
        }
      });
    }
  }

  return records.sort((a, b) => {
    const dateA = new Date(a.created_at || 0).getTime();
    const dateB = new Date(b.created_at || 0).getTime();
    return dateB - dateA;
  });
}

export async function submitConsumerProductReport(
  params: SaveProductReportParams
): Promise<ConsumerProductReport> {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    throw new Error("Please sign in before submitting a report.");
  }

  const reportType = params.reportType.trim();
  const description = params.description.trim();

  if (!reportType) {
    throw new Error("Please select a report category.");
  }

  if (description.length < 10) {
    throw new Error(
      "Please provide at least 10 characters describing the issue."
    );
  }

    const { data, error } = await supabase
    .from("consumer_product_reports")
    .insert({
      user_id: user.id,
      barcode: params.barcode?.trim() || null,
      qr_token: params.qrToken?.trim() || null,
      product_name: params.productName?.trim() || null,
      brand: params.brand?.trim() || null,
      report_type: reportType,
      report_subtype: params.reportSubtype?.trim() || null,
      description,
      photo_path: params.photoPath || null,
    })
    .select("*")
    .single();

  if (error) {
    console.error("VERITY report submission failed:", error.message);
    throw new Error("Your report could not be submitted. Please try again.");
  }

  return data as ConsumerProductReport;
}

export async function getConsumerProductReports(): Promise<
  ConsumerProductReport[]
> {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    throw new Error("Your VERITY account could not be verified.");
  }

  const { data, error } = await supabase
    .from("consumer_product_reports")
    .select("*")
    .eq("user_id", user.id)
    .order("created_at", { ascending: false });

  if (error) {
    console.error("VERITY reports loading failed:", error.message);
    throw new Error("Unable to load your product reports.");
  }

  return (data || []) as ConsumerProductReport[];
}

export async function getConsumerProductReportCount(): Promise<number> {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    throw new Error("Your VERITY account could not be verified.");
  }

  const { count, error } = await supabase
    .from("consumer_product_reports")
    .select("id", { count: "exact", head: true })
    .eq("user_id", user.id);

  if (error) {
    console.error("VERITY report count failed:", error.message);
    throw new Error("Unable to load your report count.");
  }

  return count || 0;
}

export function calculateConsumerActivity(
  records: ConsumerHistoryRecord[],
  reportsSubmitted = 0
): ConsumerActivityStats {

   const verifiedScans = records.filter((record) => {
    const status = String(
      record.verification_status || ""
    ).trim().toUpperCase();

    return status === "VERIFIED" || status === "REGISTERED";
  }).length; 

  const suspiciousScans = records.filter(
    (record) =>
      String(record.verification_status).toUpperCase() === "SUSPICIOUS"
  ).length;

  const unverifiedScans =
    records.length - verifiedScans - suspiciousScans;

  return {
    totalScans: records.length,
    verifiedScans,
    suspiciousScans,
    unverifiedScans,
    reportsSubmitted,
  };
}

export function calculateMostScannedBeverageBrand(
  records: ConsumerHistoryRecord[]
): BeverageBrandResult {
  const beveragePattern =
    /\b(beverages?|drinks?|juices?|soft drinks?|carbonated drinks?|water|waters|sodas?|energy drinks?|sports drinks?|iced tea|coffee drinks?)\b/i;

  const excludedStatuses = [
    "FAILED",
    "ERROR",
    "PENDING",
    "CANCELLED",
  ];

  const counts = new Map<string, number>();

  for (const record of records) {
    const category = String(record.category || "");
    const brand = String(record.brand || "").trim();
    const status = String(
      record.verification_status || ""
    ).trim().toUpperCase();

    if (!brand || !category || !beveragePattern.test(category)) {
      continue;
    }

    if (excludedStatuses.includes(status)) {
      continue;
    }

    const key = brand.toLowerCase();
    const existing = counts.get(key);

    if (existing) {
      counts.set(key, existing + 1);
    } else {
      counts.set(key, 1);
    }
  }

  if (counts.size === 0) {
    return {
      status: "insufficient",
      brand: null,
      count: 0,
    };
  }

  const highestCount = Math.max(...counts.values());

  const winners = Array.from(counts.entries()).filter(
    ([, count]) => count === highestCount
  );

  if (winners.length !== 1) {
    return {
      status: "tie",
      brand: null,
      count: highestCount,
    };
  }

  const winningBrand = records.find(
    (record) =>
      String(record.brand || "").trim().toLowerCase() ===
      winners[0][0] &&
      beveragePattern.test(String(record.category || "")) &&
      !excludedStatuses.includes(
        String(record.verification_status || "").trim().toUpperCase()
      )
  )?.brand;

  return {
    status: "winner",
    brand: winningBrand || null,
    count: highestCount,
  };
}
