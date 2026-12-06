
import * as ImagePicker from "expo-image-picker";
import { supabase } from "./supabase";
import { ScanLocation } from "./app/location-service";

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
  });

  if (result.canceled || !result.assets?.length) {
    throw new Error("Photo capture was cancelled.");
  }

  return result.assets[0].uri;
}

export async function saveScanEvidence(
  photoUri: string,
  barcode: string,
  location: ScanLocation,
  locationLabel: string = ""
): Promise<string> {
  // Confirm the authenticated user.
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

  const filePath = `${user.id}/${Date.now()}.jpg`;

  // Convert the captured photograph into an uploadable file.
  const imageResponse = await fetch(photoUri);

  if (!imageResponse.ok) {
    throw new Error("Could not read the captured photograph.");
  }

  const imageBlob = await imageResponse.blob();

  // Upload the photograph to the private evidence bucket.
  const { error: uploadError } = await supabase.storage
    .from("verity-location-evidence")
    .upload(filePath, imageBlob, {
      contentType: "image/jpeg",
      upsert: false,
    });

  if (uploadError) {
    throw new Error(
      `Photograph upload failed: ${uploadError.message}`
    );
  }

  // Save all details from this scanning event in one record.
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

  // If the database insert fails, remove the uploaded photograph.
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
