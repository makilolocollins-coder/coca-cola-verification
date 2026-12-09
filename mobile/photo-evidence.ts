
import * as ImagePicker from "expo-image-picker";
import { supabase } from "./supabase";
import { ScanLocation } from "./app/location-service";

const BASE64_ALPHABET =
  "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";

/**
 * Convert Base64 image data into binary bytes.
 * This avoids relying on fetch(file:// or content:// URI)
 * which can produce an empty upload on some Android devices.
 */
function decodeBase64(base64: string): Uint8Array {
  const clean = base64.replace(/\s/g, "");
  const padding = clean.endsWith("==")
    ? 2
    : clean.endsWith("=")
      ? 1
      : 0;

  const outputLength =
    Math.floor((clean.length * 3) / 4) - padding;

  const bytes = new Uint8Array(outputLength);

  let buffer = 0;
  let bits = 0;
  let outputIndex = 0;

  for (let i = 0; i < clean.length; i++) {
    const character = clean[i];

    if (character === "=") break;

    const value = BASE64_ALPHABET.indexOf(character);

    if (value < 0) continue;

    buffer = (buffer << 6) | value;
    bits += 6;

    if (bits >= 8) {
      bits -= 8;

      if (outputIndex < bytes.length) {
        bytes[outputIndex] =
          (buffer >> bits) & 0xff;
        outputIndex++;
      }

      buffer &= (1 << bits) - 1;
    }
  }

  return bytes;
}

export async function captureLocationPhoto(): Promise<string> {
  const permission =
    await ImagePicker.requestCameraPermissionsAsync();

  if (!permission.granted) {
    throw new Error(
      "Camera permission is required to capture location evidence."
    );
  }

  const result = await ImagePicker.launchCameraAsync({
    mediaTypes: ["images"],
    allowsEditing: false,
    quality: 0.7,
    base64: true,
  });

  if (result.canceled || !result.assets?.length) {
    throw new Error("Photo capture was cancelled.");
  }

  const asset = result.assets[0];

  if (!asset.base64 || asset.base64.length === 0) {
    throw new Error(
      "The camera did not return image data. Please take the photograph again."
    );
  }

  // A data URI can be displayed by React Native Image
  // and later decoded into binary data for Supabase.
  return `data:image/jpeg;base64,${asset.base64}`;
}

export async function saveScanEvidence(
  photoUri: string,
  barcode: string,
  location: ScanLocation,
  locationLabel: string = ""
): Promise<string> {
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    throw new Error(
      "You must be signed in to save scan evidence."
    );
  }

  if (!photoUri || !barcode.trim()) {
    throw new Error(
      "A photograph and valid product barcode are required."
    );
  }

  if (
    !Number.isFinite(location.latitude) ||
    !Number.isFinite(location.longitude)
  ) {
    throw new Error("Valid GPS coordinates are required.");
  }

  const prefix = "data:image/jpeg;base64,";

  if (!photoUri.startsWith(prefix)) {
    throw new Error(
      "The photograph data is not in the expected format. Please retake it."
    );
  }

  const base64 = photoUri.slice(prefix.length);
  const imageBytes = decodeBase64(base64);

  if (imageBytes.length === 0) {
    throw new Error(
      "The photograph contains no readable image data. Please retake it."
    );
  }

  const filePath = `${user.id}/${Date.now()}.jpg`;

  // Upload actual binary image bytes to the private bucket.
  const { error: uploadError } = await supabase.storage
    .from("verity-location-evidence")
    .upload(filePath, imageBytes, {
      contentType: "image/jpeg",
      upsert: false,
    });

  if (uploadError) {
    throw new Error(
      `Photograph upload failed: ${uploadError.message}`
    );
  }

  const capturedAt = new Date().toISOString();

  const { error: recordError } = await supabase
    .from("scan_evidence")
    .insert({
      user_id: user.id,
      barcode: barcode.trim(),
      photo_path: filePath,
      latitude: location.latitude,
      longitude: location.longitude,
      gps_accuracy: Number.isFinite(location.accuracy)
        ? location.accuracy
        : null,
      captured_at: capturedAt,
      location_label: locationLabel.trim() || null,
    });

  // Remove the uploaded image if its database record fails.
  if (recordError) {
    const { error: cleanupError } = await supabase.storage
      .from("verity-location-evidence")
      .remove([filePath]);

    if (cleanupError) {
      throw new Error(
        `Evidence record could not be saved: ${recordError.message}. ` +
        `The uploaded photograph could not be cleaned up: ${cleanupError.message}`
      );
    }

    throw new Error(
      `Evidence record could not be saved: ${recordError.message}`
    );
  }

  return filePath;
}
