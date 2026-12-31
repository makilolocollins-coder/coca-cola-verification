import { supabase } from "../supabase";

let activeWatchId: number | null = null;

export async function startTripLocationTracking(
  tripId: string
): Promise<{ success: boolean; message: string }> {
  try {
    if (!navigator.geolocation) {
      return {
        success: false,
        message: "This browser does not support GPS tracking.",
      };
    }

    if (!window.isSecureContext) {
      return {
        success: false,
        message: "GPS tracking requires a secure HTTPS connection.",
      };
    }

    stopTripLocationTracking();

    const { data: trip, error: tripError } = await supabase
      .from("verity_delivery_trips")
      .select("id, trip_status")
      .eq("id", tripId)
      .single();

    if (tripError) throw tripError;

    if (trip.trip_status !== "in_progress") {
      return {
        success: false,
        message: "This delivery is not currently active.",
      };
    }

    activeWatchId = navigator.geolocation.watchPosition(
      async (position) => {
        const {
          latitude,
          longitude,
          accuracy,
          heading,
        } = position.coords;

        const { error } = await supabase
          .from("verity_vehicle_locations")
          .insert({
            trip_id: tripId,
            latitude,
            longitude,
            accuracy,
            heading:
              heading !== null &&
              Number.isFinite(heading) &&
              heading >= 0
                ? heading
                : null,
            source: "smartphone",
          });

        if (error) {
          console.warn(
            "VERITY location upload failed:",
            error.message
          );
        }
      },
      (error) => {
        console.warn(
          "VERITY browser GPS error:",
          error.message
        );
      },
      {
        enableHighAccuracy: true,
        maximumAge: 5000,
        timeout: 20000,
      }
    );

    return {
      success: true,
      message: "Browser GPS tracking started.",
    };
  } catch (error: unknown) {
    const message =
      error instanceof Error
        ? error.message
        : "Unable to start GPS tracking.";

    return {
      success: false,
      message,
    };
  }
}

export function stopTripLocationTracking(): void {
  if (activeWatchId !== null && navigator.geolocation) {
    navigator.geolocation.clearWatch(activeWatchId);
    activeWatchId = null;
  }
}
