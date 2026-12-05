    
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
const LOCATION_TIMEOUT_MS = 60000;

function getAccuratePosition(): Promise<Location.LocationObject> {
  return new Promise((resolve, reject) => {
    let subscription: Location.LocationSubscription | null = null;
    let bestPosition: Location.LocationObject | null = null;
    let settled = false;

    const cleanup = () => {
      subscription?.remove();
      subscription = null;
    };

    const finish = (
      error?: Error,
      position?: Location.LocationObject
    ) => {
      if (settled) return;

      settled = true;
      clearTimeout(timeout);
      cleanup();

      if (error) {
        reject(error);
      } else if (position) {
        resolve(position);
      }
    };

    const timeout = setTimeout(() => {
      const accuracy = bestPosition?.coords.accuracy;

      if (typeof accuracy === "number") {
        finish(
          new Error(
            `Best available accuracy after 60 seconds is approximately ${Math.round(
              accuracy
            )} metres. VERITY requires 50 metres or better. Try moving outdoors.`
          )
        );
      } else {
        finish(
          new Error(
            "Unable to obtain a location reading. Check your phone's location settings and try again."
          )
        );
      }
    }, LOCATION_TIMEOUT_MS);

    Location.watchPositionAsync(
      {
        accuracy: Location.Accuracy.Highest,
        timeInterval: 1000,
        distanceInterval: 0,
      },
      (position) => {
        const accuracy = position.coords.accuracy;

        if (
          typeof accuracy !== "number" ||
          !Number.isFinite(accuracy)
        ) {
          return;
        }

        if (
          !bestPosition ||
          accuracy < (bestPosition.coords.accuracy ?? Infinity)
        ) {
          bestPosition = position;
        }

        if (accuracy <= MAX_LOCATION_ACCURACY_METRES) {
          finish(undefined, position);
        }
      }
    )
      .then((newSubscription) => {
        subscription = newSubscription;

        if (settled) {
          cleanup();
        }
      })
      .catch((error) => {
        finish(
          error instanceof Error
            ? error
            : new Error("Could not start location tracking.")
        );
      });
  });
}

export async function detectLocation(): Promise<ScanLocation> {
  const servicesEnabled = await Location.hasServicesEnabledAsync();

  if (!servicesEnabled) {
    throw new Error(
      "Your device location is switched off. Turn on location services and try again."
    );
  }

  const permission =
    await Location.requestForegroundPermissionsAsync();

  if (permission.status !== "granted") {
    throw new Error(
      "VERITY needs location permission. Allow location access while using the app."
    );
  }

  if (permission.android?.accuracy === "coarse") {
    throw new Error(
      "VERITY needs precise location permission. Enable Use precise location in Android settings."
    );
  }

  // Ask Android to enable network-assisted high accuracy.
  try {
    await Location.enableNetworkProviderAsync();
  } catch {
    throw new Error(
      "Please enable Google Location Accuracy on your phone and try again."
    );
  }

  // Wait for the best available location reading.
  const position = await getAccuratePosition();

  const { latitude, longitude, accuracy } = position.coords;

  let placeName = "Location identified";
  let locationText =
    `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;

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
    // Keep coordinates if address lookup is unavailable.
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
