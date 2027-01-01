
import { supabase } from "./supabase";

const SUPABASE_URL =
  "https://wnjxfwqvxwxnksbyvvug.supabase.co";

const SUPABASE_KEY =
  "sb_publishable_weQHFJ5OcI1YB0Xc04ubsg_F_8AMzoS";

export type VerificationPayload = {
  qr_token: string;
  barcode: string;
  latitude: number;
  longitude: number;
  location_label?: string;
  scratch_off_pin?: string;
};

export type VerificationResponse = {
  verification: string;
  identifiers_match?: boolean;
  product?: {
    brand?: string;
    product_name?: string;
    packaging?: string;
    batch_number?: string;
    serial_number?: string;
    production_date?: string | null;
    expiry_date?: string | null;
    manufacturing_location?: string | null;
  };
  previous_scans_24h?: number;
  previous_scans_1h?: number;
  attempt_id?: string;
  request_id?: string;
  risk_score?: number;
  risk_level?: string;
  risk_reasons?: string[];
  location_recorded?: boolean;
  latitude?: number;
  longitude?: number;
  note?: string;
  error?: string;
};

export async function verifyBottle(
  payload: VerificationPayload
): Promise<VerificationResponse> {
  if (!payload.qr_token?.trim()) {
    throw new Error("Please scan the bottle QR code.");
  }

  if (!payload.barcode?.trim()) {
    throw new Error("Please scan the product barcode.");
  }

  if (
    !Number.isFinite(payload.latitude) ||
    !Number.isFinite(payload.longitude) ||
    payload.latitude < -90 ||
    payload.latitude > 90 ||
    payload.longitude < -180 ||
    payload.longitude > 180
  ) {
    throw new Error("A valid GPS location is required.");
  }

  try {
    // Retrieve the authenticated user's actual Supabase session.
    const {
      data: { session },
      error: sessionError,
    } = await supabase.auth.getSession();

    if (sessionError) {
      throw new Error(
        `Unable to retrieve your login session: ${sessionError.message}`
      );
    }

    if (!session?.access_token || !session.user?.id) {
      throw new Error(
        "Your login session has expired. Please sign in again."
      );
    }

    // Call the deployed bottle-verification Edge Function.
    const response = await fetch(
      `${SUPABASE_URL}/functions/v1/rapid-service`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          apikey: SUPABASE_KEY,
          Authorization: `Bearer ${session.access_token}`,
        },
                body: JSON.stringify({
          qr_token: payload.qr_token.trim(),
          barcode: payload.barcode.trim(),
          latitude: payload.latitude,
          longitude: payload.longitude,
          location_label: payload.location_label?.trim() || undefined,
          scratch_off_pin: payload.scratch_off_pin?.trim() || undefined,
        }),
      }
    );

    const responseText = await response.text();

    let result: VerificationResponse;

    try {
      result = JSON.parse(responseText);
    } catch {
      throw new Error(
        `The verification server returned an invalid response (HTTP ${response.status}).`
      );
    }

    
    if (!response.ok) {
            if (
        response.status === 428 &&
        result.verification === "PIN_REQUIRED"
      ) {
        return {
          ...result,
          note:
            result.error ||
            "This product requires its concealed scratch-off PIN.",
        };
      }
      if (response.status === 401) {
        throw new Error(
          "Your login session was rejected. Please sign out and sign in again."
        );
      }

      if (
  response.status === 403 ||
  response.status === 404 ||
  response.status === 409 ||
  response.status === 422
) {
        const serverMessage = result.note || result.error || "";
        const message = serverMessage.toLowerCase();

        const isMismatch =
          result.verification === "REJECTED" &&
          (
            message.includes("mismatch") ||
            message.includes("does not match") ||
            message.includes("different product")
          );

                return {
          ...result,
          verification: isMismatch
            ? "MISMATCH"
            : result.verification || "UNREGISTERED",
          identifiers_match: result.identifiers_match ?? false,
          note:
            serverMessage ||
            (isMismatch
              ? "This QR credential does not belong to the scanned product."
              : "This QR credential is not registered in the VERITY database."),
        };
      }

      throw new Error(
        result.error ||
          `Verification failed (HTTP ${response.status}).`
      );
    }

    if (!result.verification) {
      throw new Error(
        "The verification server did not return a verification status."
      );
    }

    return result;
  } catch (error) {
    if (error instanceof Error) {
      if (
        error.message.includes("Network request failed") ||
        error.message.toLowerCase().includes("fetch")
      ) {
        throw new Error(
          "Unable to connect to VERITY. Check your internet connection and try again."
        );
      }

      throw error;
    }

    throw new Error(
      "An unexpected verification error occurred."
    );
  }
}
