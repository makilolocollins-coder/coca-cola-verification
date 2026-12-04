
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
  created_at: string;
};

type SaveVerificationHistoryParams = {
  barcode: string;
  category?: string | null;
  evidencePhotoPath?: string | null;
  result: VerificationResponse;
};

export type ConsumerActivityStats = {
  totalScans: number;
  verifiedScans: number;
  suspiciousScans: number;
  unverifiedScans: number;
  reportsSubmitted: number;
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

  return records.sort((a, b) => {
    const dateA = new Date(a.created_at || 0).getTime();
    const dateB = new Date(b.created_at || 0).getTime();
    return dateB - dateA;
  });
}

export function calculateConsumerActivity(
  records: ConsumerHistoryRecord[]
): ConsumerActivityStats {
  const verifiedScans = records.filter(
    (record) =>
      String(record.verification_status).toUpperCase() === "VERIFIED"
  ).length;

  const suspiciousScans = records.filter(
    (record) =>
      String(record.verification_status).toUpperCase() === "SUSPICIOUS"
  ).length;

  const unverifiedScans = records.length -
    verifiedScans -
    suspiciousScans;

  return {
    totalScans: records.length,
    verifiedScans,
    suspiciousScans,
    unverifiedScans,
    reportsSubmitted: 0,
  };
}
