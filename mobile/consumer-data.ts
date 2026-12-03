
import { supabase } from "./supabase";
import { VerificationResponse } from "./verification";

type SaveVerificationHistoryParams = {
  barcode: string;
  category?: string | null;
  evidencePhotoPath?: string | null;
  result: VerificationResponse;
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
