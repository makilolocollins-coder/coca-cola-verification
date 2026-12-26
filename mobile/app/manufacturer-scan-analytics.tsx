
import React, { useMemo } from "react";
import { ScrollView, StyleSheet, Text, View } from "react-native";
import { useTheme } from "../context/ThemeContext";

type ScanRecord = {
  id: number;
  serial_number: string;
  scanned_at: string;
  scan_location: string | null;
  scan_channel: string | null;
  scan_result: string | null;
  environment: string | null;
  latitude: number | null;
  longitude: number | null;
  scan_place: string | null;
};

type Props = {
  scans: ScanRecord[];
};

const normalise = (value: string | null | undefined) =>
  (value || "UNKNOWN").trim().toLowerCase().replace(/[\s-]+/g, "_");

const formatLabel = (value: string) =>
  value.replace(/_/g, " ").replace(/\b\w/g, (letter) => letter.toUpperCase());

const formatDate = (value: string) => {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Unknown date";

  return date.toLocaleString(undefined, {
    day: "numeric",
    month: "short",
    hour: "2-digit",
    minute: "2-digit",
  });
};

export default function ManufacturerScanAnalytics({ scans }: Props) {
  const { colors } = useTheme();

  const analytics = useMemo(() => {
    const suspiciousTerms = [
      "suspicious",
      "unregistered",
      "invalid",
      "revoked",
      "duplicate",
      "counterfeit",
      "rejected",
      "tampered",
    ];

    const suspicious = scans.filter((scan) => {
      const result = normalise(scan.scan_result);
      return suspiciousTerms.some((term) => result.includes(term));
    });

    const simulation = scans.filter(
      (scan) => normalise(scan.environment) === "simulation"
    ).length;

    const live = scans.filter(
      (scan) => normalise(scan.environment) === "live"
    ).length;

    const channels = scans.reduce<Record<string, number>>((acc, scan) => {
      const channel = normalise(scan.scan_channel);
      acc[channel] = (acc[channel] || 0) + 1;
      return acc;
    }, {});

    const outcomes = scans.reduce<Record<string, number>>((acc, scan) => {
      const outcome = normalise(scan.scan_result);
      acc[outcome] = (acc[outcome] || 0) + 1;
      return acc;
    }, {});

    const today = new Date();
    const dailyTrend = Array.from({ length: 7 }, (_, index) => {
      const date = new Date(today);
      date.setHours(0, 0, 0, 0);
      date.setDate(today.getDate() - (6 - index));

      const count = scans.filter((scan) => {
        const scannedAt = new Date(scan.scanned_at);
        return (
          !Number.isNaN(scannedAt.getTime()) &&
          scannedAt.getFullYear() === date.getFullYear() &&
          scannedAt.getMonth() === date.getMonth() &&
          scannedAt.getDate() === date.getDate()
        );
      }).length;

      return {
        label: date.toLocaleDateString(undefined, { weekday: "short" }),
        count,
      };
    });

    return {
      total: scans.length,
      suspicious: suspicious.length,
      simulation,
      live,
      channels,
      outcomes,
      dailyTrend,
      recent: [...scans]
        .sort(
          (a, b) =>
            new Date(b.scanned_at).getTime() -
            new Date(a.scanned_at).getTime()
        )
        .slice(0, 5),
    };
  }, [scans]);

  const maxDaily = Math.max(
    1,
    ...analytics.dailyTrend.map((day) => day.count)
  );

  const cardStyle = {
    backgroundColor: colors.card,
    borderColor: colors.border,
  };

  const mutedText = { color: colors.textSecondary };
  const mainText = { color: colors.text };

  return (
    <View style={styles.container}>
      <View style={styles.heading}>
        <Text style={[styles.title, mainText]}>Scan intelligence</Text>
        <Text style={[styles.subtitle, mutedText]}>
          Manufacturer scanning activity and verification outcomes
        </Text>
      </View>

      <View style={styles.metricGrid}>
        <View style={[styles.metricCard, cardStyle]}>
          <Text style={[styles.metricValue, mainText]}>
            {analytics.total.toLocaleString()}
          </Text>
          <Text style={[styles.metricLabel, mutedText]}>
            Loaded scan records
          </Text>
        </View>

        <View style={[styles.metricCard, cardStyle]}>
          <Text style={[styles.metricValue, mainText]}>
            {analytics.suspicious.toLocaleString()}
          </Text>
          <Text style={[styles.metricLabel, mutedText]}>
            Suspicious outcomes
          </Text>
        </View>

        <View style={[styles.metricCard, cardStyle]}>
          <Text style={[styles.metricValue, mainText]}>
            {analytics.live.toLocaleString()}
          </Text>
          <Text style={[styles.metricLabel, mutedText]}>
            Live environment
          </Text>
        </View>

        <View style={[styles.metricCard, cardStyle]}>
          <Text style={[styles.metricValue, mainText]}>
            {analytics.simulation.toLocaleString()}
          </Text>
          <Text style={[styles.metricLabel, mutedText]}>
            Simulation environment
          </Text>
        </View>
      </View>

      <View style={[styles.section, cardStyle]}>
        <Text style={[styles.sectionTitle, mainText]}>
          Seven-day scan activity
        </Text>
        <Text style={[styles.helper, mutedText]}>
          Daily scans represented in the records currently loaded
        </Text>

        <View style={styles.chart}>
          {analytics.dailyTrend.map((day) => (
            <View key={day.label} style={styles.chartColumn}>
              <Text style={[styles.chartValue, mutedText]}>
                {day.count}
              </Text>
              <View style={styles.barTrack}>
                <View
                  style={[
                    styles.bar,
                    {
                      height: `${(day.count / maxDaily) * 100}%`,
                      backgroundColor: colors.gold,
                    },
                  ]}
                />
              </View>
              <Text style={[styles.chartLabel, mutedText]}>
                {day.label}
              </Text>
            </View>
          ))}
        </View>
      </View>

      <View style={[styles.section, cardStyle]}>
        <Text style={[styles.sectionTitle, mainText]}>
          Scan channels
        </Text>

        {Object.entries(analytics.channels).length === 0 ? (
          <Text style={[styles.emptyText, mutedText]}>
            No channel data available yet.
          </Text>
        ) : (
          Object.entries(analytics.channels)
            .sort((a, b) => b[1] - a[1])
            .map(([channel, count]) => (
              <View key={channel} style={styles.breakdownRow}>
                <Text style={[styles.breakdownLabel, mainText]}>
                  {formatLabel(channel)}
                </Text>
                <Text style={[styles.breakdownValue, mainText]}>
                  {count.toLocaleString()}
                </Text>
              </View>
            ))
        )}
      </View>

      <View style={[styles.section, cardStyle]}>
        <Text style={[styles.sectionTitle, mainText]}>
          Verification outcomes
        </Text>

        {Object.entries(analytics.outcomes).length === 0 ? (
          <Text style={[styles.emptyText, mutedText]}>
            No verification outcomes available yet.
          </Text>
        ) : (
          Object.entries(analytics.outcomes)
            .sort((a, b) => b[1] - a[1])
            .map(([outcome, count]) => (
              <View key={outcome} style={styles.breakdownRow}>
                <Text style={[styles.breakdownLabel, mainText]}>
                  {formatLabel(outcome)}
                </Text>
                <Text style={[styles.breakdownValue, mainText]}>
                  {count.toLocaleString()}
                </Text>
              </View>
            ))
        )}
      </View>

      <View style={[styles.section, cardStyle]}>
        <Text style={[styles.sectionTitle, mainText]}>
          Recent scans
        </Text>

        {analytics.recent.length === 0 ? (
          <Text style={[styles.emptyText, mutedText]}>
            No scans recorded yet.
          </Text>
        ) : (
          analytics.recent.map((scan) => (
            <View key={scan.id} style={styles.recentItem}>
              <View style={styles.recentTop}>
                <Text style={[styles.serial, mainText]} numberOfLines={1}>
                  {scan.serial_number || "Unknown serial"}
                </Text>
                <Text style={[styles.outcome, mutedText]}>
                  {formatLabel(normalise(scan.scan_result))}
                </Text>
              </View>

              <Text style={[styles.recentMeta, mutedText]}>
                {formatDate(scan.scanned_at)} ·{" "}
                {formatLabel(normalise(scan.scan_channel))}
              </Text>

              <Text style={[styles.recentMeta, mutedText]}>
                {scan.scan_place ||
                  scan.scan_location ||
                  "Location unavailable"}
              </Text>
            </View>
          ))
        )}
      </View>

      <Text style={[styles.disclaimer, mutedText]}>
        Analytics are calculated from the scan records currently loaded by the
        dashboard. They should not be interpreted as a complete historical
        total.
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    gap: 14,
    marginTop: 18,
  },
  heading: {
    gap: 4,
  },
  title: {
    fontSize: 19,
    fontWeight: "800",
  },
  subtitle: {
    fontSize: 12,
    lineHeight: 18,
  },
  metricGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 10,
  },
  metricCard: {
    width: "48%",
    flexGrow: 1,
    borderWidth: 1,
    borderRadius: 14,
    padding: 14,
    gap: 6,
  },
  metricValue: {
    fontSize: 25,
    fontWeight: "800",
  },
  metricLabel: {
    fontSize: 11,
    fontWeight: "600",
  },
  section: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 15,
    gap: 12,
  },
  sectionTitle: {
    fontSize: 15,
    fontWeight: "800",
  },
  helper: {
    fontSize: 11,
  },
  chart: {
    height: 125,
    flexDirection: "row",
    justifyContent: "space-between",
    gap: 8,
  },
  chartColumn: {
    flex: 1,
    alignItems: "center",
    justifyContent: "flex-end",
    gap: 6,
  },
  chartValue: {
    fontSize: 10,
    fontWeight: "700",
  },
  barTrack: {
    height: 78,
    width: "100%",
    justifyContent: "flex-end",
    borderRadius: 6,
    overflow: "hidden",
    backgroundColor: "rgba(128,128,128,0.12)",
  },
  bar: {
    width: "100%",
    borderRadius: 6,
    minHeight: 2,
  },
  chartLabel: {
    fontSize: 10,
  },
  breakdownRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 7,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(128,128,128,0.25)",
  },
  breakdownLabel: {
    fontSize: 12,
    fontWeight: "600",
  },
  breakdownValue: {
    fontSize: 13,
    fontWeight: "800",
  },
  recentItem: {
    paddingVertical: 9,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: "rgba(128,128,128,0.25)",
    gap: 5,
  },
  recentTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  serial: {
    flex: 1,
    fontSize: 12,
    fontWeight: "700",
  },
  outcome: {
    fontSize: 10,
    fontWeight: "700",
  },
  recentMeta: {
    fontSize: 10,
  },
  emptyText: {
    fontSize: 12,
    paddingVertical: 8,
  },
  disclaimer: {
    fontSize: 10,
    lineHeight: 15,
    paddingHorizontal: 3,
  },
});
