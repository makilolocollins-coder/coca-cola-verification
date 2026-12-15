
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import { supabase } from "../supabase";
import VehicleMap, { VehicleLocation } from "./vehicle-map";

type VehicleRecord = {
  id: string;
  registration_number: string;
  vehicle_name: string | null;
  active: boolean;
  tracking_source: string | null;
  tracker_device_id: string | null;
};

type TripRecord = {
  id: string;
  vehicle_id: string;
  driver_id: string | null;
  trip_status: string;
  origin: string | null;
  destination: string | null;
  started_at: string | null;
  completed_at: string | null;
  created_at: string;
};

type GPSRecord = {
  trip_id: string;
  latitude: number;
  longitude: number;
  accuracy: number | null;
  source: string | null;
  recorded_at: string;
  heading: number | null;
};

type FleetVehicle = VehicleRecord & {
  latestLocation: VehicleLocation | null;
  recordedAt: string | null;
  trip: TripRecord | null;
};

type Props = {
  manufacturerId: string;
};

const STALE_AFTER_MS = 2 * 60 * 1000;

export default function ManufacturerLiveMap({
  manufacturerId,
}: Props) {
  const [vehicles, setVehicles] = useState<FleetVehicle[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [lastUpdated, setLastUpdated] = useState<Date | null>(null);
  const [errorMessage, setErrorMessage] = useState("");

  const loadFleet = useCallback(async () => {
    try {
      setErrorMessage("");

      const [
        { data: vehicleData, error: vehicleError },
        { data: tripData, error: tripError },
      ] = await Promise.all([
        supabase
          .from("verity_vehicles")
          .select(
            "id, registration_number, vehicle_name, active, tracking_source, tracker_device_id"
          )
          .eq("manufacturer_id", manufacturerId)
          .order("created_at", { ascending: false }),

        supabase
          .from("verity_delivery_trips")
          .select(
            "id, vehicle_id, driver_id, trip_status, origin, destination, started_at, completed_at, created_at"
          )
          .eq("manufacturer_id", manufacturerId)
          .order("created_at", { ascending: false }),
      ]);

      if (vehicleError) throw vehicleError;
      if (tripError) throw tripError;

      const registeredVehicles = (vehicleData || []) as VehicleRecord[];
      const trips = (tripData || []) as TripRecord[];

      const tripMap = new Map<string, TripRecord>();

      for (const trip of trips) {
        if (!tripMap.has(trip.vehicle_id)) {
          tripMap.set(trip.vehicle_id, trip);
        }
      }

      const tripIds = trips.map((trip) => trip.id);

      let gpsRecords: GPSRecord[] = [];

      if (tripIds.length > 0) {
        const { data, error } = await supabase
          .from("verity_vehicle_locations")
          .select(
            "trip_id, latitude, longitude, accuracy, source, recorded_at, heading"
          )
          .in("trip_id", tripIds)
          .order("recorded_at", { ascending: false });

        if (error) throw error;

        gpsRecords = (data || []) as GPSRecord[];
      }

      const tripVehicleMap = new Map<string, string>();

      for (const trip of trips) {
        tripVehicleMap.set(trip.id, trip.vehicle_id);
      }

      const latestGPSByVehicle = new Map<
        string,
        { record: GPSRecord; trip: TripRecord }
      >();

      for (const record of gpsRecords) {
        const vehicleId = tripVehicleMap.get(record.trip_id);

        if (!vehicleId || latestGPSByVehicle.has(vehicleId)) {
          continue;
        }

        const trip = trips.find((item) => item.id === record.trip_id);

        if (!trip) continue;

        const latitude = Number(record.latitude);
        const longitude = Number(record.longitude);

        if (
          record.latitude === null ||
          record.longitude === null ||
          !Number.isFinite(latitude) ||
          !Number.isFinite(longitude) ||
          latitude < -90 ||
          latitude > 90 ||
          longitude < -180 ||
          longitude > 180
        ) {
          continue;
        }

        latestGPSByVehicle.set(vehicleId, { record, trip });
      }

      const fleet: FleetVehicle[] = registeredVehicles.map((vehicle) => {
        const gps = latestGPSByVehicle.get(vehicle.id);

        if (!gps) {
          return {
            ...vehicle,
            latestLocation: null,
            recordedAt: null,
            trip: tripMap.get(vehicle.id) || null,
          };
        }

        const { record, trip } = gps;

        return {
          ...vehicle,
          latestLocation: {
            id: vehicle.id,
            latitude: Number(record.latitude),
            longitude: Number(record.longitude),
            registration_number: vehicle.registration_number,
            heading:
              record.heading !== null &&
              record.heading !== undefined
                ? Number(record.heading)
                : null,
          },
          recordedAt: record.recorded_at,
          trip,
        };
      });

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
    loadFleet();

    const interval = setInterval(() => {
      loadFleet();
    }, 15000);

    return () => clearInterval(interval);
  }, [loadFleet]);

  const refresh = () => {
    setRefreshing(true);
    loadFleet();
  };

  const isStale = (recordedAt: string) => {
    const timestamp = new Date(recordedAt).getTime();

    return (
      !Number.isFinite(timestamp) ||
      Date.now() - timestamp > STALE_AFTER_MS
    );
  };

  const formatAge = (recordedAt: string | null) => {
    if (!recordedAt) return "No GPS record";

    const timestamp = new Date(recordedAt).getTime();

    if (!Number.isFinite(timestamp)) {
      return "Unknown update time";
    }

    const seconds = Math.max(
      0,
      Math.floor((Date.now() - timestamp) / 1000)
    );

    if (seconds < 60) return `${seconds}s ago`;

    const minutes = Math.floor(seconds / 60);

    if (minutes < 60) return `${minutes}m ago`;

    const hours = Math.floor(minutes / 60);

    return `${hours}h ${minutes % 60}m ago`;
  };

  const mapLocations = vehicles
    .filter((vehicle) => vehicle.latestLocation !== null)
    .map((vehicle) => vehicle.latestLocation as VehicleLocation);

  const reportingCount = vehicles.filter(
    (vehicle) =>
      vehicle.recordedAt !== null &&
      !isStale(vehicle.recordedAt)
  ).length;

  const staleCount = vehicles.filter(
    (vehicle) =>
      vehicle.recordedAt !== null &&
      isStale(vehicle.recordedAt)
  ).length;

  const noGPSCount = vehicles.filter(
    (vehicle) => vehicle.recordedAt === null
  ).length;

  return (
    <View style={styles.container}>
      <View style={styles.headingRow}>
        <View style={styles.headingContent}>
          <Text style={styles.heading}>Fleet control centre</Text>
          <Text style={styles.description}>
            Registered vehicles and their latest available GPS information.
          </Text>
        </View>

        <TouchableOpacity
          style={styles.refreshButton}
          onPress={refresh}
          disabled={refreshing}
        >
          {refreshing ? (
            <ActivityIndicator size="small" color="#0D1920" />
          ) : (
            <Text style={styles.refreshButtonText}>Refresh</Text>
          )}
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator
          size="large"
          color="#C5A66D"
          style={styles.loader}
        />
      ) : (
        <>
          <View style={styles.summaryGrid}>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryNumber}>
                {vehicles.length}
              </Text>
              <Text style={styles.summaryLabel}>
                Registered vehicles
              </Text>
            </View>

            <View style={styles.summaryCard}>
              <Text style={styles.summaryNumber}>
                {reportingCount}
              </Text>
              <Text style={styles.summaryLabel}>
                Recent GPS
              </Text>
            </View>

            <View style={styles.summaryCard}>
              <Text style={styles.summaryNumber}>
                {staleCount}
              </Text>
              <Text style={styles.summaryLabel}>
                Stale GPS
              </Text>
            </View>

            <View style={styles.summaryCard}>
              <Text style={styles.summaryNumber}>
                {noGPSCount}
              </Text>
              <Text style={styles.summaryLabel}>
                No GPS record
              </Text>
            </View>
          </View>

          <VehicleMap locations={mapLocations} />

          <View style={styles.info}>
            <Text style={styles.count}>
              {mapLocations.length} vehicles with recorded positions
            </Text>

            <Text style={styles.time}>
              {lastUpdated
                ? `Checked ${lastUpdated.toLocaleTimeString()}`
                : "Not updated yet"}
            </Text>
          </View>

          <View style={styles.vehicleList}>
            <Text style={styles.listHeading}>
              Registered fleet
            </Text>

            {vehicles.length === 0 ? (
              <View style={styles.emptyState}>
                <Text style={styles.emptyTitle}>
                  No vehicles registered
                </Text>
                <Text style={styles.emptyDescription}>
                  Vehicles registered to this manufacturer will appear here.
                </Text>
              </View>
            ) : (
              vehicles.map((vehicle) => {
                const hasGPS = vehicle.recordedAt !== null;
                const stale =
                  hasGPS && isStale(vehicle.recordedAt as string);

                const status = !hasGPS
                  ? "NO GPS"
                  : stale
                    ? "STALE"
                    : "RECENT";

                return (
                  <View
                    key={vehicle.id}
                    style={styles.vehicleRow}
                  >
                    <View style={styles.vehicleDetails}>
                      <Text style={styles.registration}>
                        {vehicle.registration_number}
                      </Text>

                      {vehicle.vehicle_name ? (
                        <Text style={styles.vehicleName}>
                          {vehicle.vehicle_name}
                        </Text>
                      ) : null}

                      <Text style={styles.gpsTime}>
                        Last GPS update: {formatAge(vehicle.recordedAt)}
                      </Text>

                      {vehicle.trip ? (
                        <Text style={styles.tripText}>
                          Latest trip: {vehicle.trip.trip_status}
                        </Text>
                      ) : (
                        <Text style={styles.tripText}>
                          No trip record
                        </Text>
                      )}
                    </View>

                    <View
                      style={[
                        styles.statusBadge,
                        !hasGPS
                          ? styles.noGPSBadge
                          : stale
                            ? styles.staleBadge
                            : styles.recentBadge,
                      ]}
                    >
                      <Text
                        style={[
                          styles.statusText,
                          !hasGPS
                            ? styles.noGPSText
                            : stale
                              ? styles.staleText
                              : styles.recentText,
                        ]}
                      >
                        {status}
                      </Text>
                    </View>
                  </View>
                );
              })
            )}
          </View>

          {errorMessage ? (
            <Text style={styles.error}>{errorMessage}</Text>
          ) : null}
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 22,
    marginBottom: 25,
  },
  headingRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  headingContent: {
    flex: 1,
    marginRight: 10,
  },
  heading: {
    fontSize: 19,
    fontWeight: "800",
    color: "#0D1920",
    marginBottom: 5,
  },
  description: {
    fontSize: 12,
    color: "#737772",
    lineHeight: 19,
  },
  refreshButton: {
    minWidth: 72,
    height: 38,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: "#C5A66D",
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 10,
  },
  refreshButtonText: {
    color: "#0D1920",
    fontSize: 11,
    fontWeight: "800",
  },
  loader: {
    marginTop: 30,
  },
  summaryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    marginTop: 16,
    marginHorizontal: -4,
  },
  summaryCard: {
    width: "48%",
    flexGrow: 1,
    margin: 4,
    padding: 13,
    backgroundColor: "#FFFFFF",
    borderRadius: 13,
    borderWidth: 1,
    borderColor: "#E9E5DC",
  },
  summaryNumber: {
    fontSize: 22,
    fontWeight: "800",
    color: "#0D1920",
  },
  summaryLabel: {
    fontSize: 10,
    color: "#737772",
    marginTop: 4,
  },
  info: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    marginTop: 12,
  },
  count: {
    color: "#0D1920",
    fontSize: 11,
    fontWeight: "800",
  },
  time: {
    color: "#737772",
    fontSize: 10,
    marginTop: 3,
  },
  vehicleList: {
    marginTop: 18,
    backgroundColor: "#FFFFFF",
    borderRadius: 15,
    borderWidth: 1,
    borderColor: "#E9E5DC",
    padding: 13,
  },
  listHeading: {
    color: "#0D1920",
    fontSize: 14,
    fontWeight: "800",
    marginBottom: 10,
  },
  emptyState: {
    paddingVertical: 20,
    alignItems: "center",
  },
  emptyTitle: {
    color: "#0D1920",
    fontSize: 13,
    fontWeight: "800",
  },
  emptyDescription: {
    color: "#737772",
    fontSize: 11,
    textAlign: "center",
    marginTop: 6,
    lineHeight: 17,
  },
  vehicleRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 13,
    borderTopWidth: 1,
    borderTopColor: "#F0EDE6",
  },
  vehicleDetails: {
    flex: 1,
    marginRight: 8,
  },
  registration: {
    color: "#0D1920",
    fontSize: 13,
    fontWeight: "800",
  },
  vehicleName: {
    color: "#737772",
    fontSize: 11,
    marginTop: 3,
  },
  gpsTime: {
    color: "#737772",
    fontSize: 10,
    marginTop: 5,
  },
  tripText: {
    color: "#737772",
    fontSize: 10,
    marginTop: 3,
  },
  statusBadge: {
    borderRadius: 20,
    paddingHorizontal: 9,
    paddingVertical: 7,
  },
  recentBadge: {
    backgroundColor: "#E8F3EB",
  },
  staleBadge: {
    backgroundColor: "#F8EAE7",
  },
  noGPSBadge: {
    backgroundColor: "#F0EEE9",
  },
  statusText: {
    fontSize: 9,
    fontWeight: "800",
  },
  recentText: {
    color: "#36834B",
  },
  staleText: {
    color: "#A34E45",
  },
  noGPSText: {
    color: "#737772",
  },
  error: {
    color: "#A34E45",
    fontSize: 12,
    marginTop: 10,
  },
});
