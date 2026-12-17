
import React, { useState } from "react";
import {
  Image,
  StyleSheet,
  Text,
  View,
} from "react-native";
import { useTheme } from "../theme-context";
import ManufacturerLiveMap from "./manufacturer-live-map";

type Props = {
  manufacturerName: string;
  logoUrl: string | null;
  manufacturerId: string;
  totalScans: number;
  simulationScans: number;
  liveScans: number;
  otherScans: number;
};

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

export default function ManufacturerFleetDashboard({
  manufacturerName,
  logoUrl,
  manufacturerId,
  totalScans,
  simulationScans,
  liveScans,
  otherScans,
}: Props) {
  const { colors } = useTheme();
  const styles = createStyles(colors);

  const [logoFailed, setLogoFailed] = useState(false);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerCopy}>
          <Text style={styles.eyebrow}>
            VERITY / MANUFACTURER PORTAL
          </Text>

          <Text style={styles.title}>
            {manufacturerName}
          </Text>

          <Text style={styles.subtitle}>
            Fleet and distribution intelligence
          </Text>

          <View style={styles.accent} />
        </View>

        {logoUrl && !logoFailed ? (
          <View style={styles.logoFrame}>
            <Image
              source={{ uri: logoUrl }}
              style={styles.logo}
              resizeMode="contain"
              onError={() => setLogoFailed(true)}
            />
          </View>
        ) : (
          <View style={styles.logoFallback}>
            <Text style={styles.logoInitial}>
              {(manufacturerName || "M")
                .trim()
                .charAt(0)
                .toUpperCase()}
            </Text>
          </View>
        )}
      </View>

      <View style={styles.overview}>
        <View style={styles.sectionHeading}>
          <Text style={styles.sectionTitle}>
            Brand scan overview
          </Text>

          <Text style={styles.sectionNote}>
            Recorded scans linked to your manufacturer account.
            Counts do not confirm product authenticity.
          </Text>
        </View>

        <View style={styles.metrics}>
          <Metric
            value={totalScans}
            label="Total scans"
            styles={styles}
          />

          <Metric
            value={liveScans}
            label="Live scans"
            styles={styles}
          />

          <Metric
            value={simulationScans}
            label="Simulation scans"
            styles={styles}
          />

          <Metric
            value={otherScans}
            label="Other / unclassified"
            styles={styles}
          />
        </View>
      </View>

      <View style={styles.mapHeading}>
        <Text style={styles.sectionTitle}>
          Live fleet tracking
        </Text>

        <Text style={styles.sectionNote}>
          Vehicle positions and delivery routes appear when
          driver GPS updates are available.
        </Text>
      </View>

      <ManufacturerLiveMap manufacturerId={manufacturerId} />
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
    header: {
      minHeight: 160,
      width: "100%",
      backgroundColor: colors.navy,
      borderRadius: 20,
      padding: 18,
      marginBottom: 22,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 12,
    },
    headerCopy: {
      flex: 1,
    },
    eyebrow: {
      color: colors.goldLight,
      fontSize: 10,
      fontWeight: "800",
      letterSpacing: 1.5,
      marginBottom: 9,
    },
    title: {
      color: colors.white,
      fontSize: 25,
      fontWeight: "900",
      marginBottom: 6,
    },
    subtitle: {
      color: colors.white,
      fontSize: 12,
      lineHeight: 18,
      opacity: 0.85,
    },
    accent: {
      width: 42,
      height: 3,
      backgroundColor: colors.gold,
      borderRadius: 3,
      marginTop: 13,
    },
    logoFrame: {
      width: 94,
      height: 76,
      borderRadius: 12,
      backgroundColor: "#FFFFFF",
      padding: 8,
      alignItems: "center",
      justifyContent: "center",
    },
    logo: {
      width: "100%",
      height: "100%",
    },
    logoFallback: {
      width: 68,
      height: 68,
      borderRadius: 34,
      borderWidth: 1,
      borderColor: colors.gold,
      alignItems: "center",
      justifyContent: "center",
      backgroundColor: "rgba(255,255,255,0.08)",
    },
    logoInitial: {
      color: colors.goldLight,
      fontSize: 26,
      fontWeight: "900",
    },
    overview: {
      backgroundColor: colors.surface,
      borderRadius: 18,
      padding: 15,
      marginBottom: 24,
    },
    sectionHeading: {
      marginBottom: 12,
    },
    sectionTitle: {
      color: colors.text,
      fontSize: 18,
      fontWeight: "900",
      marginBottom: 6,
    },
    sectionNote: {
      color: colors.muted,
      fontSize: 12,
      lineHeight: 18,
    },
    metrics: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "space-between",
    },
    metric: {
      width: "48.5%",
      minHeight: 88,
      backgroundColor: colors.card,
      borderRadius: 14,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 13,
      marginBottom: 9,
      justifyContent: "center",
    },
    metricValue: {
      color: colors.text,
      fontSize: 25,
      fontWeight: "900",
    },
    metricLabel: {
      color: colors.muted,
      fontSize: 11,
      lineHeight: 16,
      marginTop: 5,
    },
    mapHeading: {
      marginBottom: 12,
    },
  });
}
