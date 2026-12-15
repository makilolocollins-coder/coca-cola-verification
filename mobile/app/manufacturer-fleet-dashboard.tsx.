import React, { useState } from "react";
import {
  Image,
  StyleSheet,
  Text,
  View,
} from "react-native";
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

function Metric({ value, label }: { value: number; label: string }) {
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
  const [logoFailed, setLogoFailed] = useState(false);

  return (
    <View style={styles.container}>
      <View style={styles.header}>
        <View style={styles.headerCopy}>
          <Text style={styles.eyebrow}>VERITY / MANUFACTURER PORTAL</Text>
          <Text style={styles.title}>{manufacturerName}</Text>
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
              {(manufacturerName || "M").trim().charAt(0).toUpperCase()}
            </Text>
          </View>
        )}
      </View>

      <View style={styles.overview}>
        <View style={styles.sectionHeading}>
          <Text style={styles.sectionTitle}>Brand scan overview</Text>
          <Text style={styles.sectionNote}>
            Recorded scans linked to your manufacturer account. Counts do not
            confirm product authenticity.
          </Text>
        </View>

        <View style={styles.metrics}>
          <Metric value={totalScans} label="Total scans" />
          <Metric value={liveScans} label="Live scans" />
          <Metric value={simulationScans} label="Simulation scans" />
          <Metric value={otherScans} label="Other / unclassified" />
        </View>
      </View>

      <View style={styles.mapHeading}>
        <Text style={styles.sectionTitle}>Live fleet tracking</Text>
        <Text style={styles.sectionNote}>
          Vehicle positions and delivery routes appear when driver GPS updates
          are available.
        </Text>
      </View>

      <ManufacturerLiveMap manufacturerId={manufacturerId} />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
  },
  header: {
    minHeight: 160,
    width: "100%",
    backgroundColor: "#0D1920",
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
    color: "#E0C58E",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.5,
    marginBottom: 9,
  },
  title: {
    color: "#FFFFFF",
    fontSize: 25,
    fontWeight: "900",
    marginBottom: 6,
  },
  subtitle: {
    color: "#F1EEE7",
    fontSize: 12,
    lineHeight: 18,
  },
  accent: {
    width: 42,
    height: 3,
    backgroundColor: "#C5A66D",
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
    borderColor: "#C5A66D",
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255,255,255,0.08)",
  },
  logoInitial: {
    color: "#E0C58E",
    fontSize: 26,
    fontWeight: "900",
  },
  overview: {
    backgroundColor: "#F0EDE5",
    borderRadius: 18,
    padding: 15,
    marginBottom: 24,
  },
  sectionHeading: {
    marginBottom: 12,
  },
  sectionTitle: {
    color: "#0D1920",
    fontSize: 18,
    fontWeight: "900",
    marginBottom: 6,
  },
  sectionNote: {
    color: "#737772",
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
    backgroundColor: "#FFFFFF",
    borderRadius: 14,
    borderWidth: 1,
    borderColor: "#E9E5DC",
    padding: 13,
    marginBottom: 9,
    justifyContent: "center",
  },
  metricValue: {
    color: "#0D1920",
    fontSize: 25,
    fontWeight: "900",
  },
  metricLabel: {
    color: "#737772",
    fontSize: 11,
    lineHeight: 16,
    marginTop: 5,
  },
  mapHeading: {
    marginBottom: 12,
  },
});
