
import * as Location from "expo-location";

export type ScanLocation = {
  latitude: number;
  longitude: number;
  accuracy: number;
  capturedAt: string;
  placeName: string;
  locationText: string;
};

const MAX_LOCATION_ACCURACY_METRES = 50;
const LOCATION_TIMEOUT_MS = 25000;

export async function detectLocation(): Promise<ScanLocation> {
  const servicesEnabled = await Location.hasServicesEnabledAsync();

  if (!servicesEnabled) {
    throw new Error(
      "Your device location is switched off. Turn on GPS and try again."
    );
  }

  const permission = await Location.requestForegroundPermissionsAsync();

  if (permission.status !== "granted") {
    throw new Error(
      "VERITY needs location permission before you can scan a product. Allow location access in your phone settings and try again."
    );
  }

  let timeout: ReturnType<typeof setTimeout> | undefined;
  let position: Location.LocationObject;

  try {
    position = await Promise.race([
      Location.getCurrentPositionAsync({
        accuracy: Location.Accuracy.High,
      }),
      new Promise<never>((_, reject) => {
        timeout = setTimeout(() => {
          reject(
            new Error(
              "VERITY could not get a GPS reading within 25 seconds. Move near a window or outdoors, make sure GPS is on, and try again."
            )
          );
        }, LOCATION_TIMEOUT_MS);
      }),
    ]);
  } finally {
    if (timeout) clearTimeout(timeout);
  }

  const { latitude, longitude, accuracy } = position.coords;

  if (
    typeof accuracy !== "number" ||
    !Number.isFinite(accuracy) ||
    accuracy > MAX_LOCATION_ACCURACY_METRES
  ) {
    const measuredAccuracy =
      typeof accuracy === "number" && Number.isFinite(accuracy)
        ? Math.round(accuracy)
        : null;

    throw new Error(
      measuredAccuracy === null
        ? "GPS returned a location without an accuracy reading. Move outdoors and try again."
        : `GPS accuracy is currently about ${measuredAccuracy} metres. VERITY requires 50 metres or better. Move to a clearer area and try again.`
    );
  }

  let placeName = "Location identified";
  let locationText = `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;

  try {
    const addresses = await Location.reverseGeocodeAsync({
      latitude,
      longitude,
    });

    if (addresses.length > 0) {
      const address = addresses[0];

      placeName =
        address.name ||
        address.street ||
        address.district ||
        address.city ||
        address.region ||
        "Location identified";

      const formattedAddress = [
        address.name,
        address.street,
        address.district,
        address.city,
        address.region,
        address.country,
      ]
        .filter(Boolean)
        .join(", ");

      if (formattedAddress) {
        locationText = formattedAddress;
      }
    }
  } catch {
    // Keep GPS coordinates if address lookup is unavailable.
  }

  return {
    latitude,
    longitude,
    accuracy,
    capturedAt: new Date().toISOString(),
    placeName,
    locationText,
  };
}
