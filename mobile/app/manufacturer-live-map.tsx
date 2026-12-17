
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { supabase } from "../supabase";
import { useTheme } from "../theme-context";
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
  const { colors } = useTheme();
  const styles = createStyles(colors);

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
        <ActivityIndicator
          size="large"
          color={colors.gold}
        />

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
          style={[
            styles.refreshButton,
            refreshing && styles.disabledButton,
          ]}
          onPress={() => loadFleetMap(true)}
          disabled={refreshing}
          activeOpacity={0.8}
        >
          {refreshing ? (
            <ActivityIndicator
              size="small"
              color={colors.white}
            />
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

function createStyles(
  colors: ReturnType<typeof useTheme>["colors"]
) {
  return StyleSheet.create({
    container: {
      width: "100%",
    },
    loadingContainer: {
      minHeight: 180,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: colors.card,
      borderRadius: 16,
      marginTop: 16,
      borderWidth: 1,
      borderColor: colors.border,
    },
    loadingText: {
      marginTop: 12,
      fontSize: 12,
      color: colors.muted,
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
      color: colors.text,
    },
    statusDescription: {
      fontSize: 11,
      color: colors.muted,
      marginTop: 4,
    },
    updateText: {
      fontSize: 9,
      color: colors.gold,
      marginTop: 4,
    },
    refreshButton: {
      minWidth: 75,
      minHeight: 36,
      borderRadius: 10,
      backgroundColor: colors.navy,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 12,
      marginLeft: 10,
    },
    disabledButton: {
      opacity: 0.6,
    },
    refreshButtonText: {
      fontSize: 10,
      fontWeight: "800",
      color: colors.white,
    },
    errorPanel: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      padding: 16,
      marginTop: 12,
    },
    errorTitle: {
      fontSize: 13,
      fontWeight: "900",
      color: colors.text,
    },
    errorText: {
      fontSize: 11,
      lineHeight: 17,
      color: colors.muted,
      marginTop: 7,
    },
    retryButton: {
      alignSelf: "flex-start",
      backgroundColor: colors.navy,
      paddingHorizontal: 14,
      paddingVertical: 9,
      borderRadius: 9,
      marginTop: 12,
    },
    retryButtonText: {
      color: colors.white,
      fontSize: 10,
      fontWeight: "800",
    },
  });
}
