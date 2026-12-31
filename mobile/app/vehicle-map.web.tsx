import React, { useMemo, useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
  Linking,
} from "react-native";

import { useTheme } from "../theme-context";

export type VehicleLocation = {
  id: string;
  latitude: number;
  longitude: number;
  registration_number: string;
  heading?: number | null;
};

export type FleetMapVehicle = {
  id: string;
  registration_number: string;
  vehicle_name: string | null;
  latestLocation: VehicleLocation | null;
  recordedAt: string | null;
  tripStatus: string | null;
  origin: string | null;
  destination: string | null;
  routeCoordinates: [number, number][];
};

type Props = {
  vehicles: FleetMapVehicle[];
};

type TrackingState = "live" | "delayed" | "offline";

function getTrackingState(vehicle: FleetMapVehicle): TrackingState {
  if (!vehicle.latestLocation || !vehicle.recordedAt) {
    return "offline";
  }

  const age = Date.now() - new Date(vehicle.recordedAt).getTime();

  if (!Number.isFinite(age) || age > 15 * 60 * 1000) {
    return "offline";
  }

  if (age > 2 * 60 * 1000) {
    return "delayed";
  }

  return "live";
}

function getAge(recordedAt: string | null) {
  if (!recordedAt) return "No GPS received";

  const timestamp = new Date(recordedAt).getTime();

  if (!Number.isFinite(timestamp)) return "Unknown update";

  const minutes = Math.max(
    0,
    Math.floor((Date.now() - timestamp) / 60000)
  );

  if (minutes < 1) return "Just now";
  if (minutes < 60) return `${minutes} min ago`;

  const hours = Math.floor(minutes / 60);
  return `${hours}h ${minutes % 60}m ago`;
}

export default function VehicleMap({ vehicles }: Props) {
  const { colors } = useTheme();
  const styles = createStyles(colors);

  const [search, setSearch] = useState("");
  const [selectedId, setSelectedId] = useState<string | null>(null);

  const filteredVehicles = useMemo(
    () =>
      vehicles.filter((vehicle) =>
        `${vehicle.registration_number} ${vehicle.vehicle_name || ""}`
          .toLowerCase()
          .includes(search.trim().toLowerCase())
      ),
    [vehicles, search]
  );

  const selectedVehicle =
    vehicles.find((vehicle) => vehicle.id === selectedId) ||
    filteredVehicles[0] ||
    vehicles[0] ||
    null;

  const liveCount = vehicles.filter(
    (vehicle) => getTrackingState(vehicle) === "live"
  ).length;

  const delayedCount = vehicles.filter(
    (vehicle) => getTrackingState(vehicle) === "delayed"
  ).length;

  const offlineCount = vehicles.filter(
    (vehicle) => getTrackingState(vehicle) === "offline"
  ).length;

  const activeTrips = vehicles.filter((vehicle) =>
    ["in_progress", "in progress", "started", "ongoing"].includes(
      (vehicle.tripStatus || "").trim().toLowerCase()
    )
  ).length;

  const openVehicleLocation = async (vehicle: FleetMapVehicle) => {
    const point = vehicle.latestLocation;
    if (!point) return;

    const url =
      `https://www.openstreetmap.org/?mlat=${point.latitude}` +
      `&mlon=${point.longitude}#map=16/${point.latitude}/${point.longitude}`;

    try {
      await Linking.openURL(url);
    } catch (error) {
      console.warn("Unable to open vehicle location:", error);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.eyebrow}>
            VERITY / DISTRIBUTION NETWORK
          </Text>

          <Text style={styles.heading}>Fleet command</Text>

          <Text style={styles.subtitle}>
            Vehicle positions and delivery operations
          </Text>
        </View>

        <View style={styles.trackingPill}>
          <View style={styles.trackingDot} />
          <Text style={styles.trackingText}>TRACKING</Text>
        </View>
      </View>

      <View style={styles.metrics}>
        <Metric value={vehicles.length} label="FLEET" styles={styles} />
        <Metric value={liveCount} label="LIVE GPS" styles={styles} />
        <Metric value={delayedCount} label="DELAYED" styles={styles} />
        <Metric value={offlineCount} label="OFFLINE" styles={styles} />
      </View>

      <View style={styles.mapHeading}>
        <View>
          <Text style={styles.mapTitle}>NETWORK OVERVIEW</Text>
          <Text style={styles.subtitle}>
            {activeTrips} active deliveries
          </Text>
        </View>
      </View>

      <TextInput
        value={search}
        onChangeText={setSearch}
        placeholder="Search vehicle registration..."
        placeholderTextColor={colors.muted}
        style={styles.search}
      />

      {selectedVehicle ? (
        <View style={styles.selectedCard}>
          <Text style={styles.cardEyebrow}>SELECTED VEHICLE</Text>

          <Text style={styles.vehicleName}>
            {selectedVehicle.registration_number}
          </Text>

          <Text style={styles.detail}>
            {selectedVehicle.vehicle_name || "Vehicle name not provided"}
          </Text>

          <Text style={styles.detail}>
            Status: {selectedVehicle.tripStatus || "No active trip"}
          </Text>

          <Text style={styles.detail}>
            Route: {selectedVehicle.origin || "Unknown"} →{" "}
            {selectedVehicle.destination || "Unknown"}
          </Text>

          {selectedVehicle.latestLocation ? (
            <>
              <Text style={styles.detail}>
                GPS: {selectedVehicle.latestLocation.latitude.toFixed(6)},{" "}
                {selectedVehicle.latestLocation.longitude.toFixed(6)}
              </Text>

              <Text style={styles.detail}>
                Last update: {getAge(selectedVehicle.recordedAt)}
              </Text>

              <TouchableOpacity
                style={styles.mapButton}
                onPress={() => openVehicleLocation(selectedVehicle)}
                activeOpacity={0.8}
              >
                <Text style={styles.mapButtonText}>
                  Open vehicle position in map
                </Text>
              </TouchableOpacity>
            </>
          ) : (
            <Text style={styles.noLocation}>
              No GPS position has been received for this vehicle.
            </Text>
          )}
        </View>
      ) : (
        <View style={styles.emptyCard}>
          <Text style={styles.detail}>
            No vehicles match your search.
          </Text>
        </View>
      )}

      <Text style={styles.listHeading}>REGISTERED VEHICLES</Text>

      <ScrollView
        style={styles.vehicleList}
        nestedScrollEnabled
        showsVerticalScrollIndicator={false}
      >
        {filteredVehicles.map((vehicle) => {
          const state = getTrackingState(vehicle);
          const selected = selectedVehicle?.id === vehicle.id;

          return (
            <TouchableOpacity
              key={vehicle.id}
              style={[
                styles.vehicleRow,
                selected && styles.vehicleRowSelected,
              ]}
              onPress={() => setSelectedId(vehicle.id)}
              activeOpacity={0.8}
            >
              <View style={styles.vehicleRowTop}>
                <View style={{ flex: 1 }}>
                  <Text style={styles.vehicleRegistration}>
                    {vehicle.registration_number}
                  </Text>

                  <Text style={styles.detail}>
                    {vehicle.vehicle_name || "Vehicle"}
                  </Text>
                </View>

                <View
                  style={[
                    styles.statusPill,
                    state === "live"
                      ? styles.livePill
                      : state === "delayed"
                        ? styles.delayedPill
                        : styles.offlinePill,
                  ]}
                >
                  <Text style={styles.statusText}>
                    {state.toUpperCase()}
                  </Text>
                </View>
              </View>

              <Text style={styles.detail}>
                {getAge(vehicle.recordedAt)}
              </Text>
            </TouchableOpacity>
          );
        })}

        {filteredVehicles.length === 0 && (
          <Text style={styles.detail}>
            No registered vehicles found.
          </Text>
        )}
      </ScrollView>
    </View>
  );
}

function Metric({
  value,
  label,
  styles,
}: {
  value: number;
  label: string;
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricValue}>{value}</Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

function createStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
    container: {
      width: "100%",
      padding: 14,
      borderRadius: 18,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      marginTop: 12,
    },
    header: {
      flexDirection: "row",
      alignItems: "center",
      marginBottom: 18,
      gap: 10,
    },
    eyebrow: {
      color: colors.gold,
      fontSize: 9,
      fontWeight: "900",
      letterSpacing: 1,
    },
    heading: {
      color: colors.text,
      fontSize: 21,
      fontWeight: "900",
      marginTop: 5,
    },
    subtitle: {
      color: colors.muted,
      fontSize: 10,
      marginTop: 5,
    },
    trackingPill: {
      flexDirection: "row",
      alignItems: "center",
      padding: 8,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.border,
    },
    trackingDot: {
      width: 7,
      height: 7,
      borderRadius: 4,
      backgroundColor: colors.gold,
      marginRight: 6,
    },
    trackingText: {
      color: colors.text,
      fontSize: 8,
      fontWeight: "900",
    },
    metrics: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 7,
      marginBottom: 20,
    },
    metric: {
      flexGrow: 1,
      flexBasis: "21%",
      minWidth: 65,
      padding: 10,
      borderRadius: 11,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    metricValue: {
      color: colors.gold,
      fontSize: 20,
      fontWeight: "900",
    },
    metricLabel: {
      color: colors.muted,
      fontSize: 8,
      fontWeight: "800",
      marginTop: 4,
    },
    mapHeading: {
      marginBottom: 10,
    },
    mapTitle: {
      color: colors.text,
      fontSize: 12,
      fontWeight: "900",
      letterSpacing: 0.8,
    },
    search: {
      minHeight: 44,
      borderRadius: 10,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      color: colors.text,
      paddingHorizontal: 12,
      marginBottom: 12,
      fontSize: 12,
    },
    selectedCard: {
      padding: 14,
      borderRadius: 13,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.gold,
      marginBottom: 18,
    },
    cardEyebrow: {
      color: colors.gold,
      fontSize: 8,
      fontWeight: "900",
      letterSpacing: 1,
    },
    vehicleName: {
      color: colors.text,
      fontSize: 18,
      fontWeight: "900",
      marginTop: 7,
    },
    detail: {
      color: colors.muted,
      fontSize: 10,
      lineHeight: 17,
      marginTop: 5,
    },
    mapButton: {
      backgroundColor: colors.navy,
      borderRadius: 9,
      minHeight: 42,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 13,
      paddingHorizontal: 10,
    },
    mapButtonText: {
      color: colors.white,
      fontSize: 10,
      fontWeight: "900",
    },
    noLocation: {
      color: colors.gold,
      fontSize: 10,
      marginTop: 12,
    },
    emptyCard: {
      padding: 16,
      borderRadius: 12,
      backgroundColor: colors.surface,
      marginBottom: 18,
    },
    listHeading: {
      color: colors.text,
      fontSize: 11,
      fontWeight: "900",
      letterSpacing: 0.8,
      marginBottom: 8,
    },
    vehicleList: {
      maxHeight: 320,
    },
    vehicleRow: {
      padding: 12,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 8,
      backgroundColor: colors.surface,
    },
    vehicleRowSelected: {
      borderColor: colors.gold,
    },
    vehicleRowTop: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
    },
    vehicleRegistration: {
      color: colors.text,
      fontSize: 12,
      fontWeight: "900",
    },
    statusPill: {
      borderRadius: 20,
      paddingHorizontal: 8,
      paddingVertical: 5,
    },
    livePill: {
      backgroundColor: "#D9C9A5",
    },
    delayedPill: {
      backgroundColor: "#E9DDBD",
    },
    offlinePill: {
      backgroundColor: "#D5D5D5",
    },
    statusText: {
      color: "#26313A",
      fontSize: 8,
      fontWeight: "900",
    },
  });
}
