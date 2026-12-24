import React, { useMemo, useState } from "react";
import {
  Image,
  StyleSheet,
  Text,
  View,
} from "react-native";

import {
  Camera,
  GeoJSONSource,
  Layer,
  Map,
} from "@maplibre/maplibre-react-native";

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
function ScanMetric({
  value,
  label,
  accent,
  styles,
}: {
  value: number;
  label: string;
  accent: string;
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <View style={styles.scanMetric}>
      <Text style={[styles.scanValue, { color: accent }]}>
        {value.toLocaleString()}
      </Text>
      <Text style={styles.scanLabel}>{label}</Text>
    </View>
  );
}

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

  const evidenceGeoJSON = useMemo(
    () => ({
      type: "FeatureCollection" as const,
      features: validEvidence.map((item) => ({
        type: "Feature" as const,
        properties: {
          evidence_id: item.id,
          barcode: item.barcode,
          place: item.location_label || "Location not available",
        },
        geometry: {
          type: "Point" as const,
          coordinates: [item.longitude, item.latitude],
        },
      })),
    }),
    [validEvidence]
  );

  const firstEvidence = validEvidence[0];

  return (
    <View style={styles.container}>
      {/* Manufacturer identity */}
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

          <View style={styles.brandCopy}>
            <Text style={styles.brandEyebrow}>
              VERITY / MANUFACTURER OPERATIONS
            </Text>

            <Text style={styles.brandName} numberOfLines={1}>
              {manufacturerName}
            </Text>
          </View>
        </View>

        <View style={styles.secureIndicator}>
          <View style={styles.secureDot} />
          <Text style={styles.secureText}>SECURE</Text>
        </View>
      </View>

      {/* Main live fleet command */}
      <ManufacturerLiveMap manufacturerId={manufacturerId} />
            {/* Consumer scan locations, separate from vehicle tracking */}
      <View style={styles.locationSection}>
        <Text style={styles.locationEyebrow}>
          VERITY / CONSUMER LOCATION INTELLIGENCE
        </Text>

        <Text style={styles.locationTitle}>
          Product scan locations
        </Text>

        <Text style={styles.locationDescription}>
          Geographic locations recorded when consumers submitted
          product verification evidence.
        </Text>

        {validEvidence.length > 0 ? (
          <>
            <View style={styles.locationMap}>
              <Map
                style={styles.map}
                mapStyle="https://tiles.openfreemap.org/styles/liberty"
              >
                <Camera
                  initialViewState={{
                    center: firstEvidence
                      ? [
                          firstEvidence.longitude,
                          firstEvidence.latitude,
                        ]
                      : [8, 9],
                    zoom: firstEvidence ? 11 : 5,
                  }}
                />

                <GeoJSONSource
                  id="verity-consumer-scan-locations"
                  data={evidenceGeoJSON}
                >
                  <Layer
                    id="verity-consumer-scan-markers"
                    type="circle"
                    paint={{
                      "circle-radius": 8,
                      "circle-color": colors.gold,
                      "circle-stroke-color": "#FFFFFF",
                      "circle-stroke-width": 2,
                    }}
                  />
                </GeoJSONSource>
              </Map>
            </View>

            <Text style={styles.locationCount}>
              {validEvidence.length} recorded scan location
              {validEvidence.length === 1 ? "" : "s"}
            </Text>

            {validEvidence.slice(0, 20).map((item) => (
              <View key={item.id} style={styles.locationRecord}>
                <Text style={styles.locationPlace}>
                  {item.location_label?.trim() ||
                    `${item.latitude.toFixed(5)}, ${item.longitude.toFixed(5)}`}
                </Text>

                <Text style={styles.locationMeta}>
                  Barcode: {item.barcode}
                </Text>

                <Text style={styles.locationMeta}>
                  {new Date(item.captured_at).toLocaleString()}
                </Text>

                <Text style={styles.locationMeta}>
                  GPS accuracy:{" "}
                  {item.gps_accuracy != null
                    ? `±${Math.round(item.gps_accuracy)} m`
                    : "Not available"}
                </Text>
              </View>
            ))}
          </>
        ) : (
          <View style={styles.emptyLocation}>
            <Text style={styles.emptyLocationText}>
              No consumer scan locations are available yet.
            </Text>
          </View>
        )}
      </View>

      {/* Product intelligence kept below the fleet map */}
      <View style={styles.analyticsSection}>
        <View style={styles.analyticsHeading}>
          <View>
            <Text style={styles.analyticsEyebrow}>
              VERITY / PRODUCT INTELLIGENCE
            </Text>

            <Text style={styles.analyticsTitle}>
              Brand scan overview
            </Text>
          </View>

          <View style={styles.analyticsTag}>
            <Text style={styles.analyticsTagText}>
              SCAN DATA
            </Text>
          </View>
        </View>

        <Text style={styles.analyticsDescription}>
          Recorded scans associated with your manufacturer
          account. Scan counts alone do not confirm product
          authenticity.
        </Text>

        <View style={styles.scanGrid}>
          <ScanMetric
            value={totalScans}
            label="TOTAL SCANS"
            accent={colors.text}
            styles={styles}
          />

          <ScanMetric
            value={liveScans}
            label="LIVE SCANS"
            accent="#39C982"
            styles={styles}
          />

          <ScanMetric
            value={simulationScans}
            label="SIMULATION"
            accent={colors.gold}
            styles={styles}
          />

          <ScanMetric
            value={otherScans}
            label="OTHER"
            accent={colors.muted}
            styles={styles}
          />
        </View>
      </View>
    </View>
  );
}

function createStyles(
  colors: ReturnType<typeof useTheme>["colors"]
) {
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
      paddingHorizontal: 2,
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

    brandCopy: {
      flex: 1,
      minWidth: 0,
    },

    brandEyebrow: {
      color: colors.gold,
      fontSize: 8,
      fontWeight: "900",
      letterSpacing: 1,
      marginBottom: 4,
    },

    brandName: {
      color: colors.text,
      fontSize: 16,
      fontWeight: "900",
    },

    secureIndicator: {
      flexDirection: "row",
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 20,
      paddingHorizontal: 9,
      paddingVertical: 7,
      marginLeft: 7,
    },

    secureDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: "#39C982",
      marginRight: 6,
    },

    secureText: {
      color: colors.muted,
      fontSize: 8,
      fontWeight: "900",
      letterSpacing: 0.6,
    },
    locationSection: {
      marginTop: 20,
      padding: 15,
      borderRadius: 16,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
    },

    locationEyebrow: {
      color: colors.gold,
      fontSize: 8,
      fontWeight: "900",
      letterSpacing: 1,
      marginBottom: 5,
    },

    locationTitle: {
      color: colors.text,
      fontSize: 17,
      fontWeight: "900",
    },

    locationDescription: {
      color: colors.muted,
      fontSize: 10,
      lineHeight: 15,
      marginTop: 7,
      marginBottom: 12,
    },

    locationMap: {
      width: "100%",
      height: 230,
      overflow: "hidden",
      borderRadius: 12,
      backgroundColor: colors.surface,
    },

    map: {
      flex: 1,
    },

    locationCount: {
      color: colors.gold,
      fontSize: 10,
      fontWeight: "900",
      marginTop: 12,
      marginBottom: 7,
    },

    locationRecord: {
      paddingVertical: 11,
      paddingHorizontal: 10,
      marginTop: 7,
      borderRadius: 10,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },

    locationPlace: {
      color: colors.text,
      fontSize: 12,
      fontWeight: "900",
      marginBottom: 5,
    },

    locationMeta: {
      color: colors.muted,
      fontSize: 10,
      lineHeight: 16,
    },

    emptyLocation: {
      padding: 18,
      borderRadius: 10,
      backgroundColor: colors.surface,
    },

    emptyLocationText: {
      color: colors.muted,
      fontSize: 11,
    },
    analyticsSection: {
      marginTop: 22,
      padding: 15,
      borderRadius: 16,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
    },

    analyticsHeading: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },

    analyticsEyebrow: {
      color: colors.gold,
      fontSize: 8,
      fontWeight: "900",
      letterSpacing: 1,
      marginBottom: 5,
    },

    analyticsTitle: {
      color: colors.text,
      fontSize: 17,
      fontWeight: "900",
    },

    analyticsTag: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 7,
      paddingHorizontal: 8,
      paddingVertical: 6,
    },

    analyticsTagText: {
      color: colors.muted,
      fontSize: 7,
      fontWeight: "900",
      letterSpacing: 0.6,
    },

    analyticsDescription: {
      color: colors.muted,
      fontSize: 10,
      lineHeight: 15,
      marginTop: 8,
      marginBottom: 13,
    },

    scanGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
    },

    scanMetric: {
      width: "48%",
      flexGrow: 1,
      minHeight: 73,
      justifyContent: "center",
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 11,
      paddingHorizontal: 11,
      paddingVertical: 10,
    },

    scanValue: {
      fontSize: 21,
      fontWeight: "900",
    },

    scanLabel: {
      color: colors.muted,
      fontSize: 8,
      fontWeight: "900",
      letterSpacing: 0.5,
      marginTop: 4,
    },
  });
}
