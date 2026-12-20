
import React, { useMemo } from "react";
import {
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { useTheme } from "../theme-context";

type Trip = {
  id: string;
  vehicle_id: string;
  origin: string | null;
  destination: string | null;
  trip_status: "assigned" | "in_progress" | "completed" | "cancelled";
  created_at: string;
};

type TripAction = "in_progress" | "completed";

type DriverDashboardProps = {
  fullName: string | null | undefined;
  trips: Trip[];
  updatingTripId: string | null;
  onUpdateTripStatus: (
    tripId: string,
    newStatus: TripAction
  ) => void;
};

function formatDate(value: string | null | undefined) {
  if (!value) return "Date unavailable";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Date unavailable";
  }

  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function getFirstName(fullName: string | null | undefined) {
  const name = (fullName || "").trim();

  return name ? name.split(/\s+/)[0] : "Driver";
}

export default function DriverDashboard({
  fullName,
  trips,
  updatingTripId,
  onUpdateTripStatus,
}: DriverDashboardProps) {
  const { colors } = useTheme();
  const styles = createStyles(colors);

  const firstName = getFirstName(fullName);

  const stats = useMemo(() => {
    return {
      assigned: trips.filter(
        (trip) => trip.trip_status === "assigned"
      ).length,
      active: trips.filter(
        (trip) => trip.trip_status === "in_progress"
      ).length,
      completed: trips.filter(
        (trip) => trip.trip_status === "completed"
      ).length,
    };
  }, [trips]);

  const activeTrip = useMemo(
    () =>
      trips.find(
        (trip) => trip.trip_status === "in_progress"
      ) || null,
    [trips]
  );

  const initials = firstName.charAt(0).toUpperCase();

  return (
    <View style={styles.container}>
      {/* DRIVER WELCOME HEADER */}
      <View style={styles.hero}>
        <View style={styles.heroTop}>
          <View style={styles.heroText}>
            <Text style={styles.eyebrow}>
              VERITY / DRIVER OPERATIONS
            </Text>

            <Text style={styles.greeting}>
              Welcome back, {firstName}
            </Text>

            <Text style={styles.heroDescription}>
              Your delivery workspace. Everything you need
              to manage today's assignments.
            </Text>
          </View>

          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>
        </View>

        <View style={styles.statsRow}>
          <View style={styles.statCard}>
            <Text style={styles.statNumber}>
              {stats.assigned}
            </Text>
            <Text style={styles.statLabel}>Assigned</Text>
          </View>

          <View style={styles.statCard}>
            <Text style={styles.statNumber}>
              {stats.active}
            </Text>
            <Text style={styles.statLabel}>Active</Text>
          </View>

          <View style={styles.statCard}>
            <Text style={styles.statNumber}>
              {stats.completed}
            </Text>
            <Text style={styles.statLabel}>Completed</Text>
          </View>
        </View>
      </View>

      {/* ACTIVE DELIVERY */}
      <View style={styles.sectionHeader}>
        <View>
          <Text style={styles.sectionTitle}>
            Current delivery
          </Text>
          <Text style={styles.sectionSubtitle}>
            Your active assignment
          </Text>
        </View>

        {activeTrip ? (
          <View style={styles.liveBadge}>
            <View style={styles.liveDot} />
            <Text style={styles.liveBadgeText}>ACTIVE</Text>
          </View>
        ) : null}
      </View>

      {activeTrip ? (
        <View style={styles.activeCard}>
          <Text style={styles.cardEyebrow}>
            DELIVERY IN PROGRESS
          </Text>

          <Text style={styles.activeTitle}>
            You're on an active assignment
          </Text>

          <View style={styles.route}>
            <View style={styles.routeIndicators}>
              <View style={styles.originDot} />
              <View style={styles.routeLine} />
              <View style={styles.destinationDot} />
            </View>

            <View style={styles.routeDetails}>
              <View style={styles.routeLocation}>
                <Text style={styles.locationLabel}>
                  PICKUP
                </Text>
                <Text style={styles.locationValue}>
                  {activeTrip.origin || "Origin not specified"}
                </Text>
              </View>

              <View style={styles.routeLocation}>
                <Text style={styles.locationLabel}>
                  DESTINATION
                </Text>
                <Text style={styles.locationValue}>
                  {activeTrip.destination ||
                    "Destination not specified"}
                </Text>
              </View>
            </View>
          </View>

          <View style={styles.gpsPanel}>
            <View style={styles.gpsHeader}>
              <Text style={styles.gpsTitle}>
                Location tracking
              </Text>
              <Text style={styles.gpsLabel}>
                FOREGROUND GPS
              </Text>
            </View>

            <Text style={styles.gpsDescription}>
              VERITY uses your phone's foreground location
              while this delivery is active. Keep the app
              open for continued tracking.
            </Text>
          </View>

          <TouchableOpacity
            style={[
              styles.primaryButton,
              updatingTripId !== null && styles.disabledButton,
            ]}
            disabled={updatingTripId !== null}
            onPress={() =>
              onUpdateTripStatus(activeTrip.id, "completed")
            }
            activeOpacity={0.85}
          >
            <Text style={styles.primaryButtonText}>
              {updatingTripId === activeTrip.id
                ? "Updating delivery..."
                : "Complete delivery"}
            </Text>
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.emptyActiveCard}>
          <View style={styles.emptyIcon}>
            <Text style={styles.emptyIconText}>V</Text>
          </View>

          <Text style={styles.emptyTitle}>
            No active delivery
          </Text>

          <Text style={styles.emptyDescription}>
            You're currently off route. When you start an
            assigned delivery, its details will appear here.
          </Text>
        </View>
      )}

      {/* ASSIGNMENT LIST */}
      <View style={styles.sectionHeader}>
        <View>
          <Text style={styles.sectionTitle}>
            My deliveries
          </Text>
          <Text style={styles.sectionSubtitle}>
            Your delivery assignment history
          </Text>
        </View>

        <View style={styles.countBadge}>
          <Text style={styles.countText}>
            {trips.length}
          </Text>
        </View>
      </View>

      {trips.length === 0 ? (
        <View style={styles.emptyListCard}>
          <Text style={styles.emptyListTitle}>
            No assignments yet
          </Text>

          <Text style={styles.emptyDescription}>
            New delivery assignments from your manufacturer
            will appear here.
          </Text>
        </View>
      ) : (
        trips.map((trip) => {
          const isAssigned = trip.trip_status === "assigned";
          const isActive = trip.trip_status === "in_progress";
          const isCompleted = trip.trip_status === "completed";
          const isCancelled = trip.trip_status === "cancelled";

          const status = isAssigned
            ? "ASSIGNED"
            : isActive
              ? "IN PROGRESS"
              : isCompleted
                ? "COMPLETED"
                : "CANCELLED";

          return (
            <View key={trip.id} style={styles.tripCard}>
              <View style={styles.tripCardHeader}>
                <View style={styles.tripHeaderText}>
                  <Text style={styles.tripEyebrow}>
                    DELIVERY ASSIGNMENT
                  </Text>

                  <Text style={styles.tripDate}>
                    {formatDate(trip.created_at)}
                  </Text>
                </View>

                <View
                  style={[
                    styles.statusBadge,
                    isActive && styles.activeStatusBadge,
                    isCompleted && styles.completedStatusBadge,
                    isCancelled && styles.cancelledStatusBadge,
                  ]}
                >
                  <Text style={styles.statusText}>
                    {status}
                  </Text>
                </View>
              </View>

              <View style={styles.tripRoute}>
                <View style={styles.tripRouteIndicators}>
                  <View style={styles.originDot} />
                  <View style={styles.tripRouteLine} />
                  <View style={styles.destinationDot} />
                </View>

                <View style={styles.tripRouteDetails}>
                  <View style={styles.tripLocation}>
                    <Text style={styles.locationLabel}>
                      FROM
                    </Text>
                    <Text style={styles.tripLocationValue}>
                      {trip.origin || "Not specified"}
                    </Text>
                  </View>

                  <View style={styles.tripLocation}>
                    <Text style={styles.locationLabel}>
                      TO
                    </Text>
                    <Text style={styles.tripLocationValue}>
                      {trip.destination || "Not specified"}
                    </Text>
                  </View>
                </View>
              </View>

              {isAssigned ? (
                <TouchableOpacity
                  style={[
                    styles.primaryButton,
                    updatingTripId !== null &&
                      styles.disabledButton,
                  ]}
                  disabled={updatingTripId !== null}
                  onPress={() =>
                    onUpdateTripStatus(trip.id, "in_progress")
                  }
                  activeOpacity={0.85}
                >
                  <Text style={styles.primaryButtonText}>
                    {updatingTripId === trip.id
                      ? "Starting delivery..."
                      : "Start delivery"}
                  </Text>
                </TouchableOpacity>
              ) : null}

              {isActive ? (
                <Text style={styles.activeTripNote}>
                  This is your current active delivery.
                </Text>
              ) : null}

              {isCompleted ? (
                <Text style={styles.completedNote}>
                  This delivery has been completed.
                </Text>
              ) : null}

              {isCancelled ? (
                <Text style={styles.completedNote}>
                  This delivery has been cancelled.
                </Text>
              ) : null}
            </View>
          );
        })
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
    hero: {
      backgroundColor: colors.navy,
      borderRadius: 23,
      padding: 19,
      marginTop: 8,
      marginBottom: 27,
    },
    heroTop: {
      flexDirection: "row",
      alignItems: "flex-start",
      justifyContent: "space-between",
    },
    heroText: {
      flex: 1,
      paddingRight: 12,
    },
    eyebrow: {
      color: colors.goldLight,
      fontSize: 9,
      fontWeight: "900",
      letterSpacing: 1.5,
      marginBottom: 12,
    },
    greeting: {
      color: colors.white,
      fontSize: 25,
      fontWeight: "900",
      lineHeight: 31,
      marginBottom: 8,
    },
    heroDescription: {
      color: colors.white,
      opacity: 0.78,
      fontSize: 11,
      lineHeight: 18,
    },
    avatar: {
      width: 43,
      height: 43,
      borderRadius: 22,
      backgroundColor: colors.gold,
      alignItems: "center",
      justifyContent: "center",
    },
    avatarText: {
      color: colors.navy,
      fontSize: 18,
      fontWeight: "900",
    },
    statsRow: {
      flexDirection: "row",
      gap: 8,
      marginTop: 23,
    },
    statCard: {
      flex: 1,
      minHeight: 75,
      padding: 10,
      borderRadius: 13,
      backgroundColor: "rgba(255,255,255,0.09)",
      borderWidth: 1,
      borderColor: "rgba(255,255,255,0.13)",
    },
    statNumber: {
      color: colors.goldLight,
      fontSize: 25,
      fontWeight: "900",
    },
    statLabel: {
      color: colors.white,
      fontSize: 10,
      marginTop: 5,
      fontWeight: "700",
    },
    sectionHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: 5,
      marginBottom: 13,
    },
    sectionTitle: {
      color: colors.text,
      fontSize: 19,
      fontWeight: "900",
    },
    sectionSubtitle: {
      color: colors.muted,
      fontSize: 11,
      marginTop: 4,
    },
    liveBadge: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      borderWidth: 1,
      borderColor: colors.gold,
      borderRadius: 20,
      paddingHorizontal: 10,
      paddingVertical: 7,
    },
    liveDot: {
      width: 7,
      height: 7,
      borderRadius: 4,
      backgroundColor: colors.gold,
    },
    liveBadgeText: {
      color: colors.text,
      fontSize: 9,
      fontWeight: "900",
    },
    activeCard: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.gold,
      borderRadius: 19,
      padding: 17,
      marginBottom: 27,
    },
    cardEyebrow: {
      color: colors.gold,
      fontSize: 9,
      fontWeight: "900",
      letterSpacing: 1.2,
    },
    activeTitle: {
      color: colors.text,
      fontSize: 19,
      fontWeight: "900",
      marginTop: 12,
      marginBottom: 20,
    },
    route: {
      flexDirection: "row",
      minHeight: 120,
    },
    routeIndicators: {
      width: 22,
      alignItems: "center",
      paddingTop: 5,
    },
    originDot: {
      width: 11,
      height: 11,
      borderRadius: 6,
      backgroundColor: colors.gold,
      borderWidth: 2,
      borderColor: colors.card,
    },
    routeLine: {
      width: 2,
      flex: 1,
      minHeight: 35,
      backgroundColor: colors.border,
      marginVertical: 3,
    },
    destinationDot: {
      width: 11,
      height: 11,
      borderRadius: 6,
      backgroundColor: colors.navy,
      borderWidth: 2,
      borderColor: colors.gold,
    },
    routeDetails: {
      flex: 1,
      paddingLeft: 9,
      justifyContent: "space-between",
    },
    routeLocation: {
      marginBottom: 17,
    },
    locationLabel: {
      color: colors.gold,
      fontSize: 9,
      fontWeight: "900",
      letterSpacing: 1,
      marginBottom: 5,
    },
    locationValue: {
      color: colors.text,
      fontSize: 14,
      fontWeight: "700",
      lineHeight: 20,
    },
    gpsPanel: {
      backgroundColor: colors.surface,
      borderRadius: 12,
      padding: 13,
      marginTop: 7,
    },
    gpsHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
      marginBottom: 7,
    },
    gpsTitle: {
      color: colors.text,
      fontSize: 11,
      fontWeight: "900",
    },
    gpsLabel: {
      color: colors.gold,
      fontSize: 8,
      fontWeight: "900",
      letterSpacing: 0.7,
    },
    gpsDescription: {
      color: colors.muted,
      fontSize: 10,
      lineHeight: 17,
    },
    primaryButton: {
      minHeight: 49,
      backgroundColor: colors.navy,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 12,
      marginTop: 16,
    },
    primaryButtonText: {
      color: colors.white,
      fontSize: 12,
      fontWeight: "900",
    },
    disabledButton: {
      opacity: 0.55,
    },
    emptyActiveCard: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 18,
      padding: 19,
      marginBottom: 27,
    },
    emptyIcon: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.gold,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 13,
    },
    emptyIconText: {
      color: colors.gold,
      fontWeight: "900",
      fontSize: 17,
    },
    emptyTitle: {
      color: colors.text,
      fontSize: 18,
      fontWeight: "900",
      marginBottom: 7,
    },
    emptyDescription: {
      color: colors.muted,
      fontSize: 11,
      lineHeight: 18,
    },
    countBadge: {
      minWidth: 32,
      height: 32,
      paddingHorizontal: 8,
      borderRadius: 16,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: "center",
      justifyContent: "center",
    },
    countText: {
      color: colors.text,
      fontSize: 12,
      fontWeight: "900",
    },
    emptyListCard: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 16,
      padding: 17,
      marginBottom: 15,
    },
    emptyListTitle: {
      color: colors.text,
      fontSize: 15,
      fontWeight: "900",
      marginBottom: 7,
    },
    tripCard: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 17,
      padding: 15,
      marginBottom: 12,
    },
    tripCardHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
    },
    tripHeaderText: {
      flex: 1,
    },
    tripEyebrow: {
      color: colors.gold,
      fontSize: 9,
      fontWeight: "900",
      letterSpacing: 0.8,
    },
    tripDate: {
      color: colors.muted,
      fontSize: 10,
      marginTop: 5,
    },
    statusBadge: {
      borderRadius: 20,
      paddingHorizontal: 9,
      paddingVertical: 7,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    activeStatusBadge: {
      borderColor: colors.gold,
    },
    completedStatusBadge: {
      borderColor: colors.gold,
    },
    cancelledStatusBadge: {
      borderColor: colors.border,
    },
    statusText: {
      color: colors.text,
      fontSize: 8,
      fontWeight: "900",
    },
    tripRoute: {
      flexDirection: "row",
      marginTop: 19,
      minHeight: 100,
    },
    tripRouteIndicators: {
      width: 20,
      alignItems: "center",
      paddingTop: 5,
    },
    tripRouteLine: {
      width: 2,
      flex: 1,
      minHeight: 25,
      backgroundColor: colors.border,
      marginVertical: 3,
    },
    tripRouteDetails: {
      flex: 1,
      paddingLeft: 9,
      justifyContent: "space-between",
    },
    tripLocation: {
      marginBottom: 13,
    },
    tripLocationValue: {
      color: colors.text,
      fontSize: 13,
      fontWeight: "700",
      lineHeight: 19,
    },
    activeTripNote: {
      color: colors.gold,
      fontSize: 10,
      fontWeight: "700",
      marginTop: 13,
    },
    completedNote: {
      color: colors.muted,
      fontSize: 10,
      fontWeight: "600",
      marginTop: 13,
    },
  });
}
