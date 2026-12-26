
import React, { useMemo } from "react";
import { StyleSheet, Text, View } from "react-native";
import { useTheme } from "../theme-context";

type DeliveryTrip = {
  id: string;
  vehicle_id: string;
  origin: string | null;
  destination: string | null;
  trip_status: string;
  created_at: string;
};

type Props = {
  trips: DeliveryTrip[];
};

function normaliseStatus(value: string | null | undefined) {
  return (value || "").trim().toLowerCase().replace(/[ -]+/g, "_");
}

function Metric({
  value,
  label,
  colors,
}: {
  value: string;
  label: string;
  colors: ReturnType<typeof useTheme>["colors"];
}) {
  return (
    <View
      style={[
        styles.metric,
        {
          backgroundColor: colors.card,
          borderColor: colors.border,
        },
      ]}
    >
      <Text style={[styles.metricValue, { color: colors.gold }]}>
        {value}
      </Text>
      <Text style={[styles.metricLabel, { color: colors.muted }]}>
        {label}
      </Text>
    </View>
  );
}

export default function ManufacturerDeliveryAnalytics({
  trips,
}: Props) {
  const { colors } = useTheme();

  const stats = useMemo(() => {
    const counts = {
      assigned: 0,
      inProgress: 0,
      completed: 0,
      cancelled: 0,
      other: 0,
    };

    trips.forEach((trip) => {
      const status = normaliseStatus(trip.trip_status);

      if (status === "assigned") counts.assigned += 1;
      else if (status === "in_progress") counts.inProgress += 1;
      else if (status === "completed") counts.completed += 1;
      else if (status === "cancelled") counts.cancelled += 1;
      else counts.other += 1;
    });

    return {
      ...counts,
      total: trips.length,
      completionRate:
        trips.length > 0
          ? Math.round((counts.completed / trips.length) * 100)
          : 0,
    };
  }, [trips]);

  const recentTrips = useMemo(
    () =>
      [...trips]
        .sort(
          (a, b) =>
            new Date(b.created_at).getTime() -
            new Date(a.created_at).getTime()
        )
        .slice(0, 5),
    [trips]
  );

  const statusLabel = (status: string) =>
    status
      .replace(/_/g, " ")
      .replace(/\b\w/g, (letter) => letter.toUpperCase());

  return (
    <View style={styles.container}>
      <Text style={[styles.eyebrow, { color: colors.gold }]}>
        VERITY / DISTRIBUTION INTELLIGENCE
      </Text>

      <Text style={[styles.title, { color: colors.text }]}>
        Delivery performance
      </Text>

      <Text style={[styles.description, { color: colors.muted }]}>
        Trip activity recorded against this manufacturer account.
        Completion rate is calculated from all trips currently returned
        by the dashboard.
      </Text>

      <View style={styles.grid}>
        <Metric value={stats.total.toLocaleString()} label="Total trips" colors={colors} />
        <Metric value={stats.inProgress.toLocaleString()} label="In progress" colors={colors} />
        <Metric value={stats.completed.toLocaleString()} label="Completed" colors={colors} />
        <Metric value={`${stats.completionRate}%`} label="Completion rate" colors={colors} />
      </View>

      <View
        style={[
          styles.statusPanel,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.panelTitle, { color: colors.text }]}>
          Trip status breakdown
        </Text>

        {[
          ["Assigned", stats.assigned],
          ["In progress", stats.inProgress],
          ["Completed", stats.completed],
          ["Cancelled", stats.cancelled],
          ["Other / unclassified", stats.other],
        ].map(([label, value]) => (
          <View key={String(label)} style={styles.statusRow}>
            <Text style={[styles.statusLabel, { color: colors.textSecondary }]}>
              {label}
            </Text>
            <Text style={[styles.statusValue, { color: colors.text }]}>
              {Number(value).toLocaleString()}
            </Text>
          </View>
        ))}
      </View>

      <View
        style={[
          styles.statusPanel,
          { backgroundColor: colors.card, borderColor: colors.border },
        ]}
      >
        <Text style={[styles.panelTitle, { color: colors.text }]}>
          Recent delivery trips
        </Text>

        {recentTrips.length === 0 ? (
          <Text style={[styles.emptyText, { color: colors.muted }]}>
            No delivery trips have been recorded for this manufacturer
            account yet.
          </Text>
        ) : (
          recentTrips.map((trip) => (
            <View
              key={trip.id}
              style={[
                styles.tripRow,
                { borderBottomColor: colors.border },
              ]}
            >
              <View style={styles.tripCopy}>
                <Text style={[styles.tripRoute, { color: colors.text }]}>
                  {trip.origin || "Origin not recorded"} →{" "}
                  {trip.destination || "Destination not recorded"}
                </Text>

                <Text style={[styles.tripDate, { color: colors.muted }]}>
                  {new Date(trip.created_at).toLocaleString()}
                </Text>
              </View>

              <Text style={[styles.tripStatus, { color: colors.gold }]}>
                {statusLabel(trip.trip_status)}
              </Text>
            </View>
          ))
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    marginTop: 22,
    gap: 12,
  },
  eyebrow: {
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.4,
  },
  title: {
    fontSize: 21,
    fontWeight: "800",
  },
  description: {
    fontSize: 12,
    lineHeight: 18,
  },
  grid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  metric: {
    width: "48%",
    minHeight: 88,
    borderWidth: 1,
    borderRadius: 14,
    padding: 13,
    justifyContent: "center",
  },
  metricValue: {
    fontSize: 23,
    fontWeight: "900",
  },
  metricLabel: {
    fontSize: 11,
    marginTop: 5,
  },
  statusPanel: {
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
  },
  panelTitle: {
    fontSize: 14,
    fontWeight: "800",
    marginBottom: 12,
  },
  statusRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    paddingVertical: 7,
  },
  statusLabel: {
    fontSize: 12,
  },
  statusValue: {
    fontSize: 12,
    fontWeight: "800",
  },
  tripRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  tripCopy: {
    flex: 1,
  },
  tripRoute: {
    fontSize: 12,
    fontWeight: "700",
  },
  tripDate: {
    fontSize: 10,
    marginTop: 4,
  },
  tripStatus: {
    fontSize: 10,
    fontWeight: "800",
  },
  emptyText: {
    fontSize: 12,
    lineHeight: 18,
  },
});
