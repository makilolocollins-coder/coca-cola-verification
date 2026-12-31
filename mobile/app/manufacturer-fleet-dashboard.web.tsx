import React, { useMemo, useState } from "react";
import {
  Image,
  StyleSheet,
  Text,
  View,
  ScrollView,
  TouchableOpacity,
  Linking,
} from "react-native";

import { useTheme } from "../theme-context";
import ManufacturerLiveMap from "./manufacturer-live-map";

type ScanEvidence = {
  id: string;
  barcode: string;
  latitude: number;
  longitude: number;
  gps_accuracy: number | null;
  location_label: string | null;
  captured_at: string;
};

type Props = {
  manufacturerName: string;
  logoUrl: string | null;
  manufacturerId: string;
  evidence: ScanEvidence[];
  totalScans: number;
  simulationScans: number;
  liveScans: number;
  otherScans: number;
};

export default function ManufacturerFleetDashboard({
  manufacturerName,
  logoUrl,
  manufacturerId,
  evidence,
  totalScans,
  simulationScans,
  liveScans,
  otherScans,
}: Props) {
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [logoFailed, setLogoFailed] = useState(false);

  const validEvidence = useMemo(
    () =>
      evidence.filter(
        (item) =>
          Number.isFinite(item.latitude) &&
          Number.isFinite(item.longitude)
      ),
    [evidence]
  );

  const openEvidenceLocation = async (
    latitude: number,
    longitude: number
  ) => {
    const url =
      `https://www.openstreetmap.org/?mlat=${latitude}` +
      `&mlon=${longitude}#map=16/${latitude}/${longitude}`;

    try {
      await Linking.openURL(url);
    } catch (error) {
      console.warn("Unable to open scan location:", error);
    }
  };

  return (
    <View style={styles.container}>
      <View style={styles.brandBar}>
        <View style={styles.brandIdentity}>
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

          <View style={{ flex: 1 }}>
            <Text style={styles.eyebrow}>
              VERITY / MANUFACTURER OPERATIONS
            </Text>
            <Text style={styles.brandName}>
              {manufacturerName}
            </Text>
          </View>
        </View>

        <View style={styles.securePill}>
          <Text style={styles.secureText}>SECURE</Text>
        </View>
      </View>

      <ManufacturerLiveMap manufacturerId={manufacturerId} />

      <View style={styles.section}>
        <Text style={styles.eyebrow}>
          VERITY / CONSUMER LOCATION INTELLIGENCE
        </Text>
        <Text style={styles.sectionTitle}>
          Product scan locations
        </Text>
        <Text style={styles.description}>
          Geographic locations recorded when consumers submitted
          product verification evidence.
        </Text>

        <Text style={styles.count}>
          {validEvidence.length} recorded scan location
          {validEvidence.length === 1 ? "" : "s"}
        </Text>

        {validEvidence.length > 0 ? (
          <ScrollView
            style={{ maxHeight: 360 }}
            nestedScrollEnabled
            showsVerticalScrollIndicator={false}
          >
            {validEvidence.slice(0, 50).map((item) => (
              <View key={item.id} style={styles.record}>
                <Text style={styles.recordTitle}>
                  {item.location_label?.trim() ||
                    `${item.latitude.toFixed(5)}, ${item.longitude.toFixed(5)}`}
                </Text>

                <Text style={styles.recordMeta}>
                  Product code: {item.barcode}
                </Text>

                <Text style={styles.recordMeta}>
                  {new Date(item.captured_at).toLocaleString()}
                </Text>

                <Text style={styles.recordMeta}>
                  GPS accuracy:{" "}
                  {item.gps_accuracy != null
                    ? `±${Math.round(item.gps_accuracy)} m`
                    : "Not available"}
                </Text>

                <TouchableOpacity
                  style={styles.locationButton}
                  onPress={() =>
                    openEvidenceLocation(
                      item.latitude,
                      item.longitude
                    )
                  }
                >
                  <Text style={styles.locationButtonText}>
                    Open scan location
                  </Text>
                </TouchableOpacity>
              </View>
            ))}
          </ScrollView>
        ) : (
          <View style={styles.empty}>
            <Text style={styles.description}>
              No consumer scan locations are available yet.
            </Text>
          </View>
        )}
      </View>

      <View style={styles.section}>
        <Text style={styles.eyebrow}>
          VERITY / PRODUCT INTELLIGENCE
        </Text>
        <Text style={styles.sectionTitle}>
          Brand scan overview
        </Text>
        <Text style={styles.description}>
          Recorded scans associated with your manufacturer account.
          Scan counts alone do not confirm product authenticity.
        </Text>

        <View style={styles.metrics}>
          <Metric label="TOTAL SCANS" value={totalScans} styles={styles} />
          <Metric label="LIVE SCANS" value={liveScans} styles={styles} />
          <Metric
            label="SIMULATION"
            value={simulationScans}
            styles={styles}
          />
          <Metric label="OTHER" value={otherScans} styles={styles} />
        </View>
      </View>
    </View>
  );
}

function Metric({
  label,
  value,
  styles,
}: {
  label: string;
  value: number;
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <View style={styles.metric}>
      <Text style={styles.metricValue}>
        {value.toLocaleString()}
      </Text>
      <Text style={styles.metricLabel}>{label}</Text>
    </View>
  );
}

function createStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
    container: {
      width: "100%",
      paddingBottom: 18,
    },
    brandBar: {
      minHeight: 65,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 7,
    },
    brandIdentity: {
      flexDirection: "row",
      alignItems: "center",
      flex: 1,
      minWidth: 0,
    },
    logoFrame: {
      width: 43,
      height: 43,
      borderRadius: 11,
      backgroundColor: "#FFFFFF",
      padding: 5,
      alignItems: "center",
      justifyContent: "center",
      marginRight: 10,
    },
    logo: {
      width: "100%",
      height: "100%",
    },
    logoFallback: {
      width: 43,
      height: 43,
      borderRadius: 11,
      backgroundColor: colors.navy,
      borderWidth: 1,
      borderColor: colors.gold,
      alignItems: "center",
      justifyContent: "center",
      marginRight: 10,
    },
    logoInitial: {
      color: colors.gold,
      fontSize: 20,
      fontWeight: "900",
    },
    eyebrow: {
      color: colors.gold,
      fontSize: 8,
      fontWeight: "900",
      letterSpacing: 1,
      marginBottom: 5,
    },
    brandName: {
      color: colors.text,
      fontSize: 16,
      fontWeight: "900",
    },
    securePill: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 20,
      paddingHorizontal: 10,
      paddingVertical: 7,
      marginLeft: 8,
    },
    secureText: {
      color: colors.muted,
      fontSize: 8,
      fontWeight: "900",
    },
    section: {
      marginTop: 18,
      padding: 15,
      borderRadius: 16,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
    },
    sectionTitle: {
      color: colors.text,
      fontSize: 17,
      fontWeight: "900",
      marginTop: 4,
    },
    description: {
      color: colors.muted,
      fontSize: 10,
      lineHeight: 16,
      marginTop: 7,
    },
    count: {
      color: colors.gold,
      fontSize: 10,
      fontWeight: "900",
      marginTop: 14,
      marginBottom: 5,
    },
    record: {
      padding: 12,
      marginTop: 8,
      borderRadius: 11,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    recordTitle: {
      color: colors.text,
      fontSize: 12,
      fontWeight: "900",
    },
    recordMeta: {
      color: colors.muted,
      fontSize: 10,
      lineHeight: 16,
      marginTop: 4,
    },
    locationButton: {
      alignSelf: "flex-start",
      marginTop: 10,
      backgroundColor: colors.navy,
      paddingHorizontal: 12,
      paddingVertical: 9,
      borderRadius: 8,
    },
    locationButtonText: {
      color: colors.white,
      fontSize: 9,
      fontWeight: "900",
    },
    empty: {
      padding: 14,
      marginTop: 10,
      borderRadius: 10,
      backgroundColor: colors.surface,
    },
    metrics: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
      marginTop: 14,
    },
    metric: {
      flexGrow: 1,
      flexBasis: "40%",
      minHeight: 72,
      justifyContent: "center",
      padding: 12,
      borderRadius: 11,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    metricValue: {
      color: colors.text,
      fontSize: 21,
      fontWeight: "900",
    },
    metricLabel: {
      color: colors.muted,
      fontSize: 8,
      fontWeight: "900",
      marginTop: 5,
    },
  });
}
