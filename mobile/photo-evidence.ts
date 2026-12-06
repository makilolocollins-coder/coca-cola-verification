
import * as ImagePicker from "expo-image-picker";
import { supabase } from "./supabase";
import { ScanLocation } from "./app/location-service";

export async function captureLocationPhoto(): Promise<string> {
  const permission =
    await ImagePicker.requestCameraPermissionsAsync();

  if (!permission.granted) {
    throw new Error(
      "Camera permission is required to photograph the scan surroundings."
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
  const {
    data: { user },
    error: userError,
  } = await supabase.auth.getUser();

  if (userError || !user) {
    throw new Error("Please sign in before saving scan evidence.");
  }

  const filePath = `${user.id}/${Date.now()}.jpg`;

  const imageResponse = await fetch(photoUri);

  if (!imageResponse.ok) {
    throw new Error("Could not read the captured location photograph.");
  }

  const imageBlob = await imageResponse.blob();

  const { error: uploadError } = await supabase.storage
    .from("verity-location-evidence")
    .upload(filePath, imageBlob, {
      contentType: "image/jpeg",
      upsert: false,
    });

  if (uploadError) {
    throw new Error(`Location photo upload failed: ${uploadError.message}`);
  }

  const { error: recordError } = await supabase
    .from("scan_evidence")
    .insert({
      user_id: user.id,
      barcode,
      photo_path: filePath,
      latitude: location.latitude,
      longitude: location.longitude,
      gps_accuracy: location.accuracy,
      captured_at: new Date().toISOString(),
      location_label: locationLabel.trim() || null,
    });

  if (recordError) {
    throw new Error(
      `Location evidence record could not be saved: ${recordError.message}`
    );
  }

  return filePath;
}
