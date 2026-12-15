
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { supabase } from "../supabase";
import VehicleMap, { FleetMapVehicle } from "./vehicle-map";

type Props = {
  manufacturerId: string;
};

type VehicleRow = {
  id: string;
  registration_number: string;
  vehicle_name: string | null;
};

type TripRow = {
  id: string;
  vehicle_id: string;
  trip_status: string | null;
  origin: string | null;
  destination: string | null;
  created_at: string;
};

type LocationRow = {
  trip_id: string;
  latitude: number;
  longitude: number;
  accuracy: number | null;
  source: string | null;
  recorded_at: string;
  heading: number | null;
};

function isValidCoordinate(
  latitude: unknown,
  longitude: unknown
): latitude is number {
  return (
    typeof latitude === "number" &&
    typeof longitude === "number" &&
    Number.isFinite(latitude) &&
    Number.isFinite(longitude) &&
    latitude >= -90 &&
    latitude <= 90 &&
    longitude >= -180 &&
    longitude <= 180
  );
}

export default function ManufacturerLiveMap({
  manufacturerId,
}: Props) {
  const [vehicles, setVehicles] = useState<FleetMapVehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);

  const loadFleetMap = useCallback(async (silent = false) => {
    if (!manufacturerId) {
      setVehicles([]);
      setLoading(false);
      return;
    }

    if (silent) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    setErrorMessage(null);

    try {
      // Load every vehicle registered to this manufacturer's Auth user ID.
      const { data: vehicleData, error: vehicleError } =
        await supabase
          .from("verity_vehicles")
          .select(
            "id, registration_number, vehicle_name"
          )
          .eq("manufacturer_id", manufacturerId)
          .order("created_at", { ascending: false });

      if (vehicleError) throw vehicleError;

      const vehicleRows = (vehicleData || []) as VehicleRow[];

      if (vehicleRows.length === 0) {
        setVehicles([]);
        setLastUpdated(new Date());
        return;
      }

      // Load the manufacturer's delivery trips.
      const { data: tripData, error: tripError } =
        await supabase
          .from("verity_delivery_trips")
          .select(
            "id, vehicle_id, trip_status, origin, destination, created_at"
          )
          .eq("manufacturer_id", manufacturerId)
          .order("created_at", { ascending: false });

      if (tripError) throw tripError;

      const tripRows = (tripData || []) as TripRow[];

      const tripIds = tripRows.map((trip) => trip.id);

      let locationRows: LocationRow[] = [];

      // Do not query GPS locations when no trips exist.
      if (tripIds.length > 0) {
        const { data: locationData, error: locationError } =
          await supabase
            .from("verity_vehicle_locations")
            .select(
              "trip_id, latitude, longitude, accuracy, source, recorded_at, heading"
            )
            .in("trip_id", tripIds)
            .order("recorded_at", { ascending: false })
            .limit(1000);

        if (locationError) throw locationError;

        locationRows = (locationData || []) as LocationRow[];
      }

      // Group trips by vehicle. The first trip is the latest
      // because the database query is ordered newest first.
      const latestTripByVehicle = new Map<string, TripRow>();

      for (const trip of tripRows) {
        if (!latestTripByVehicle.has(trip.vehicle_id)) {
          latestTripByVehicle.set(trip.vehicle_id, trip);
        }
      }

      const tripById = new Map<string, TripRow>();

      for (const trip of tripRows) {
        tripById.set(trip.id, trip);
      }

      // Keep the newest valid GPS record for each vehicle.
      const latestLocationByVehicle = new Map<
        string,
        LocationRow
      >();

      for (const location of locationRows) {
        if (
          !isValidCoordinate(
            location.latitude,
            location.longitude
          )
        ) {
          continue;
        }

        const trip = tripById.get(location.trip_id);

        if (!trip) continue;

        if (!latestLocationByVehicle.has(trip.vehicle_id)) {
          latestLocationByVehicle.set(
            trip.vehicle_id,
            location
          );
        }
      }

      // Build a chronological route for each vehicle's latest trip.
      const routeByVehicle = new Map<
        string,
        [number, number][]
      >();

      for (const vehicle of vehicleRows) {
        const latestTrip = latestTripByVehicle.get(vehicle.id);

        if (!latestTrip) {
          routeByVehicle.set(vehicle.id, []);
          continue;
        }

        const tripLocations = locationRows
          .filter(
            (location) =>
              location.trip_id === latestTrip.id &&
              isValidCoordinate(
                location.latitude,
                location.longitude
              )
          )
          .sort(
            (a, b) =>
              new Date(a.recorded_at).getTime() -
              new Date(b.recorded_at).getTime()
          );

        const coordinates: [number, number][] =
          tripLocations.map((location) => [
            location.longitude,
            location.latitude,
          ]);

        routeByVehicle.set(vehicle.id, coordinates);
      }

      const fleet: FleetMapVehicle[] = vehicleRows.map(
        (vehicle) => {
          const latestTrip = latestTripByVehicle.get(vehicle.id);
          const latestLocation =
            latestLocationByVehicle.get(vehicle.id);

          return {
            id: vehicle.id,
            registration_number: vehicle.registration_number,
            vehicle_name: vehicle.vehicle_name || null,

            latestLocation: latestLocation
              ? {
                  id: vehicle.id,
                  latitude: latestLocation.latitude,
                  longitude: latestLocation.longitude,
                  registration_number:
                    vehicle.registration_number,
                  heading: latestLocation.heading,
                }
              : null,

            recordedAt: latestLocation?.recorded_at || null,
            tripStatus: latestTrip?.trip_status || null,
            origin: latestTrip?.origin || null,
            destination: latestTrip?.destination || null,

            routeCoordinates:
              routeByVehicle.get(vehicle.id) || [],
          };
        }
      );

      setVehicles(fleet);
      setLastUpdated(new Date());
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : "Unable to retrieve fleet information.";

      setErrorMessage(message);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [manufacturerId]);

  useEffect(() => {
    loadFleetMap();

    const interval = setInterval(() => {
      loadFleetMap(true);
    }, 15000);

    return () => clearInterval(interval);
  }, [loadFleetMap]);

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color="#9A7B42" />
        <Text style={styles.loadingText}>
          Loading fleet locations...
        </Text>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <View style={styles.statusHeader}>
        <View style={styles.statusTextContainer}>
          <Text style={styles.sectionTitle}>
            Fleet tracking
          </Text>

          <Text style={styles.statusDescription}>
            {vehicles.length} registered vehicle
            {vehicles.length === 1 ? "" : "s"}
          </Text>

          <Text style={styles.updateText}>
            {lastUpdated
              ? `Last refreshed: ${lastUpdated.toLocaleTimeString()}`
              : "Waiting for fleet data"}
          </Text>
        </View>

        <TouchableOpacity
          style={styles.refreshButton}
          onPress={() => loadFleetMap(true)}
          disabled={refreshing}
          activeOpacity={0.8}
        >
          {refreshing ? (
            <ActivityIndicator size="small" color="#FFFFFF" />
          ) : (
            <Text style={styles.refreshButtonText}>
              Refresh
            </Text>
          )}
        </TouchableOpacity>
      </View>

      {errorMessage ? (
        <View style={styles.errorPanel}>
          <Text style={styles.errorTitle}>
            Fleet data unavailable
          </Text>

          <Text style={styles.errorText}>
            {errorMessage}
          </Text>

          <TouchableOpacity
            style={styles.retryButton}
            onPress={() => loadFleetMap()}
          >
            <Text style={styles.retryButtonText}>
              Try again
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        <VehicleMap vehicles={vehicles} />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
  },
  loadingContainer: {
    minHeight: 180,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    marginTop: 16,
  },
  loadingText: {
    marginTop: 12,
    fontSize: 12,
    color: "#737772",
  },
  statusHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginTop: 14,
    marginBottom: 4,
  },
  statusTextContainer: {
    flex: 1,
  },
  sectionTitle: {
    fontSize: 17,
    fontWeight: "900",
    color: "#0D1920",
  },
  statusDescription: {
    fontSize: 11,
    color: "#737772",
    marginTop: 4,
  },
  updateText: {
    fontSize: 9,
    color: "#9A7B42",
    marginTop: 4,
  },
  refreshButton: {
    minWidth: 75,
    minHeight: 36,
    borderRadius: 10,
    backgroundColor: "#0D1920",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 12,
    marginLeft: 10,
  },
  refreshButtonText: {
    fontSize: 10,
    fontWeight: "800",
    color: "#FFFFFF",
  },
  errorPanel: {
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E9D8D3",
    borderRadius: 14,
    padding: 16,
    marginTop: 12,
  },
  errorTitle: {
    fontSize: 13,
    fontWeight: "900",
    color: "#0D1920",
  },
  errorText: {
    fontSize: 11,
    lineHeight: 17,
    color: "#737772",
    marginTop: 7,
  },
  retryButton: {
    alignSelf: "flex-start",
    backgroundColor: "#0D1920",
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: 9,
    marginTop: 12,
  },
  retryButtonText: {
    color: "#FFFFFF",
    fontSize: 10,
    fontWeight: "800",
  },
});
