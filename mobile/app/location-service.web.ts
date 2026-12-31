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

type BrowserPosition = {
  latitude: number;
  longitude: number;
  accuracy: number;
};

function getAccuratePosition(): Promise<BrowserPosition> {
  return new Promise((resolve, reject) => {
    if (!("geolocation" in navigator)) {
      reject(
        new Error(
          "This browser does not support location services."
        )
      );
      return;
    }

    let bestPosition: BrowserPosition | null = null;
    let watchId: number | null = null;
    let settled = false;

    const cleanup = () => {
      if (watchId !== null) {
        navigator.geolocation.clearWatch(watchId);
        watchId = null;
      }
    };

    const finish = (
      error?: Error,
      position?: BrowserPosition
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
      if (bestPosition) {
        finish(
          new Error(
            `The best available GPS accuracy is approximately ${Math.round(
              bestPosition.accuracy
            )} metres. VERITY requires 50 metres or better. Move to an area with a clearer GPS signal and try again.`
          )
        );
      } else {
        finish(
          new Error(
            "VERITY could not obtain your location. Check your device location settings and browser permission."
          )
        );
      }
    }, LOCATION_TIMEOUT_MS);

    watchId = navigator.geolocation.watchPosition(
      (position) => {
        const current: BrowserPosition = {
          latitude: position.coords.latitude,
          longitude: position.coords.longitude,
          accuracy: position.coords.accuracy,
        };

        if (
          !Number.isFinite(current.latitude) ||
          !Number.isFinite(current.longitude) ||
          !Number.isFinite(current.accuracy)
        ) {
          return;
        }

        if (
          !bestPosition ||
          current.accuracy < bestPosition.accuracy
        ) {
          bestPosition = current;
        }

        if (
          current.accuracy <=
          MAX_LOCATION_ACCURACY_METRES
        ) {
          finish(undefined, current);
        }
      },
      (error) => {
        let message =
          "Unable to obtain your location.";

        if (error.code === error.PERMISSION_DENIED) {
          message =
            "Location permission was denied. Allow VERITY to access your location in your browser settings.";
        } else if (
          error.code === error.POSITION_UNAVAILABLE
        ) {
          message =
            "Your device could not determine its location. Check GPS and try again.";
        } else if (error.code === error.TIMEOUT) {
          message =
            "Location detection timed out. Move to an area with a clearer GPS signal.";
        }

        finish(new Error(message));
      },
      {
        enableHighAccuracy: true,
        maximumAge: 0,
        timeout: LOCATION_TIMEOUT_MS,
      }
    );
  });
}

export async function detectLocation(): Promise<ScanLocation> {
  if (!window.isSecureContext) {
    throw new Error(
      "VERITY location access requires a secure HTTPS connection. Open the official HTTPS version of the app."
    );
  }

  const position = await getAccuratePosition();

  const { latitude, longitude, accuracy } = position;

  if (accuracy > MAX_LOCATION_ACCURACY_METRES) {
    throw new Error(
      "GPS accuracy is not sufficient. VERITY requires 50 metres or better."
    );
  }

  const coordinates =
    `${latitude.toFixed(6)}, ${longitude.toFixed(6)}`;

  return {
    latitude,
    longitude,
    accuracy,
    capturedAt: new Date().toISOString(),
    placeName: "Location identified",
    locationText: coordinates,
  };
}
