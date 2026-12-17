
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";

import {
  Camera,
  GeoJSONSource,
  Images,
  Layer,
  Map,
} from "@maplibre/maplibre-react-native";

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

const VAN_IMAGE = require("../assets/verity-van-marker.png");

export default function VehicleMap({ vehicles }: Props) {
  const { colors } = useTheme();
  const styles = createStyles(colors);

  const cameraRef = useRef<React.ComponentRef<typeof Camera>>(null);

  const [selectedVehicleId, setSelectedVehicleId] =
    useState<string | null>(null);
  const [showVehicleList, setShowVehicleList] = useState(false);

  const selectedVehicle =
    vehicles.find((vehicle) => vehicle.id === selectedVehicleId) ||
    vehicles[0] ||
    null;

  const locatedVehicles = useMemo(
    () => vehicles.filter((vehicle) => vehicle.latestLocation !== null),
    [vehicles]
  );

  const vehicleGeoJSON = useMemo(
    () => ({
      type: "FeatureCollection" as const,
      features: locatedVehicles.map((vehicle) => ({
        type: "Feature" as const,
        id: vehicle.id,
        properties: {
          vehicle_id: vehicle.id,
          registration_number: vehicle.registration_number,
          heading: vehicle.latestLocation?.heading ?? 0,
        },
        geometry: {
          type: "Point" as const,
          coordinates: [
            vehicle.latestLocation!.longitude,
            vehicle.latestLocation!.latitude,
          ],
        },
      })),
    }),
    [locatedVehicles]
  );

  const selectedRoute = selectedVehicle?.routeCoordinates || [];

  const routeGeoJSON = useMemo(
    () => ({
      type: "FeatureCollection" as const,
      features:
        selectedRoute.length >= 2
          ? [
              {
                type: "Feature" as const,
                properties: {},
                geometry: {
                  type: "LineString" as const,
                  coordinates: selectedRoute,
                },
              },
            ]
          : [],
    }),
    [selectedRoute]
  );

  useEffect(() => {
    if (!selectedVehicle?.latestLocation) return;

    cameraRef.current?.flyTo({
      center: [
        selectedVehicle.latestLocation.longitude,
        selectedVehicle.latestLocation.latitude,
      ],
      zoom: 12,
      duration: 900,
    });
  }, [selectedVehicle?.id]);

  const selectVehicle = (vehicle: FleetMapVehicle) => {
    setSelectedVehicleId(vehicle.id);
    setShowVehicleList(false);

    if (vehicle.latestLocation) {
      cameraRef.current?.flyTo({
        center: [
          vehicle.latestLocation.longitude,
          vehicle.latestLocation.latitude,
        ],
        zoom: 14,
        duration: 1000,
      });
    }
  };

  const handleMarkerPress = (event: any) => {
    const feature = event.nativeEvent?.features?.[0];
    const vehicleId = feature?.properties?.vehicle_id;

    if (typeof vehicleId === "string") {
      setSelectedVehicleId(vehicleId);
    }

    event.stopPropagation?.();
  };

  const formatAge = (recordedAt: string | null) => {
    if (!recordedAt) return "No GPS record";

    const timestamp = new Date(recordedAt).getTime();

    if (!Number.isFinite(timestamp)) return "Unknown update time";

    const minutes = Math.max(
      0,
      Math.floor((Date.now() - timestamp) / 60000)
    );

    if (minutes < 1) return "Just updated";
    if (minutes < 60) return `${minutes} minutes ago`;

    const hours = Math.floor(minutes / 60);
    return `${hours}h ${minutes % 60}m ago`;
  };

  return (
    <View style={styles.container}>
      <View style={styles.mapHeader}>
        <View style={styles.headerText}>
          <Text style={styles.heading}>Fleet location</Text>
          <Text style={styles.subtitle}>
            Registered vehicles and recorded GPS positions
          </Text>
        </View>

        <View style={styles.vehicleCount}>
          <Text style={styles.vehicleCountNumber}>
            {vehicles.length}
          </Text>
          <Text style={styles.vehicleCountLabel}>VEHICLES</Text>
        </View>
      </View>

      <View style={styles.mapFrame}>
        <Map
          style={styles.map}
          mapStyle="https://tiles.openfreemap.org/styles/liberty"
        >
          <Camera
            ref={cameraRef}
            initialViewState={{
              center: selectedVehicle?.latestLocation
                ? [
                    selectedVehicle.latestLocation.longitude,
                    selectedVehicle.latestLocation.latitude,
                  ]
                : [8, 9],
              zoom: selectedVehicle?.latestLocation ? 12 : 5,
            }}
          />

          <Images
            images={{
              "verity-delivery-van": VAN_IMAGE,
            }}
          />

          {selectedRoute.length >= 2 ? (
            <GeoJSONSource
              id="verity-selected-route"
              data={routeGeoJSON}
            >
              <Layer
                id="verity-route-line"
                type="line"
                layout={{
                  "line-cap": "round",
                  "line-join": "round",
                }}
                paint={{
                  "line-color": colors.gold,
                  "line-width": 5,
                  "line-opacity": 0.9,
                }}
              />
            </GeoJSONSource>
          ) : null}

          <GeoJSONSource
            id="verity-vehicle-locations"
            data={vehicleGeoJSON}
            onPress={handleMarkerPress}
            hitbox={{
              top: 20,
              right: 20,
              bottom: 20,
              left: 20,
            }}
          >
            <Layer
              id="verity-vehicle-markers"
              type="symbol"
              layout={{
                "icon-image": "verity-delivery-van",
                "icon-size": 0.48,
                "icon-allow-overlap": true,
                "icon-ignore-placement": true,
                "icon-rotation-alignment": "map",
                "icon-rotate": ["get", "heading"],
                "icon-anchor": "center",
              }}
            />

            <Layer
              id="verity-vehicle-labels"
              type="symbol"
              layout={{
                "text-field": ["get", "registration_number"],
                "text-size": 10,
                "text-offset": [0, 2],
                "text-anchor": "top",
                "text-allow-overlap": true,
              }}
              paint={{
                "text-color": colors.text,
                "text-halo-color": colors.card,
                "text-halo-width": 2,
              }}
            />
          </GeoJSONSource>
        </Map>

        <TouchableOpacity
          style={styles.vehicleSelector}
          onPress={() => setShowVehicleList(!showVehicleList)}
          activeOpacity={0.85}
        >
          <Text style={styles.selectorIcon}>☰</Text>
          <Text style={styles.selectorText}>Vehicles</Text>
          <Text style={styles.selectorCount}>{vehicles.length}</Text>
        </TouchableOpacity>

        <View style={styles.mapControls}>
          <TouchableOpacity
            style={styles.mapControlButton}
            onPress={() => {
              if (!selectedVehicle?.latestLocation) return;

              cameraRef.current?.flyTo({
                center: [
                  selectedVehicle.latestLocation.longitude,
                  selectedVehicle.latestLocation.latitude,
                ],
                zoom: 14,
                duration: 700,
              });
            }}
          >
            <Text style={styles.mapControlText}>◎</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.mapControlButton}
            onPress={() =>
              cameraRef.current?.zoomTo(15, { duration: 300 })
            }
          >
            <Text style={styles.mapControlText}>+</Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.mapControlButton}
            onPress={() =>
              cameraRef.current?.zoomTo(5, { duration: 300 })
            }
          >
            <Text style={styles.mapControlText}>−</Text>
          </TouchableOpacity>
        </View>

        {showVehicleList ? (
          <View style={styles.vehiclePopup}>
            <View style={styles.popupHeader}>
              <Text style={styles.popupTitle}>Registered vehicles</Text>
              <TouchableOpacity
                onPress={() => setShowVehicleList(false)}
              >
                <Text style={styles.closeButton}>✕</Text>
              </TouchableOpacity>
            </View>

            {vehicles.length === 0 ? (
              <Text style={styles.popupEmpty}>
                No vehicles have been registered.
              </Text>
            ) : (
              <ScrollView
                style={styles.popupScroll}
                nestedScrollEnabled
              >
                {vehicles.map((vehicle) => (
                  <TouchableOpacity
                    key={vehicle.id}
                    style={[
                      styles.popupVehicle,
                      selectedVehicle?.id === vehicle.id &&
                        styles.selectedPopupVehicle,
                    ]}
                    onPress={() => selectVehicle(vehicle)}
                  >
                    <View style={styles.vehicleIcon}>
                      <Text style={styles.vehicleEmoji}>🚚</Text>
                    </View>

                    <View style={styles.popupVehicleDetails}>
                      <Text style={styles.popupRegistration}>
                        {vehicle.registration_number}
                      </Text>
                      <Text style={styles.popupCoordinates}>
                        {vehicle.latestLocation
                          ? `GPS: ${formatAge(vehicle.recordedAt)}`
                          : "No GPS position recorded"}
                      </Text>
                    </View>

                    {selectedVehicle?.id === vehicle.id ? (
                      <Text style={styles.selectedCheck}>✓</Text>
                    ) : null}
                  </TouchableOpacity>
                ))}
              </ScrollView>
            )}
          </View>
        ) : null}

        {locatedVehicles.length === 0 ? (
          <View style={styles.emptyOverlay}>
            <Text style={styles.emptyTitle}>
              No vehicle positions available
            </Text>
            <Text style={styles.emptyText}>
              Registered vehicles will appear on the map when GPS
              coordinates are recorded.
            </Text>
          </View>
        ) : null}
      </View>

      {selectedVehicle ? (
        <View style={styles.detailsPanel}>
          <View style={styles.detailsTop}>
            <View style={styles.detailsIcon}>
              <Text style={styles.detailsTruck}>🚚</Text>
            </View>

            <View style={styles.detailsHeading}>
              <Text style={styles.detailsLabel}>SELECTED VEHICLE</Text>
              <Text style={styles.registration}>
                {selectedVehicle.registration_number}
              </Text>
              {selectedVehicle.vehicle_name ? (
                <Text style={styles.vehicleName}>
                  {selectedVehicle.vehicle_name}
                </Text>
              ) : null}
            </View>

            <View
              style={[
                styles.positionBadge,
                !selectedVehicle.recordedAt && styles.noGPSBadge,
              ]}
            >
              <View
                style={[
                  styles.positionDot,
                  !selectedVehicle.recordedAt && styles.noGPSDot,
                ]}
              />
              <Text
                style={[
                  styles.positionText,
                  !selectedVehicle.recordedAt && styles.noGPSText,
                ]}
              >
                {selectedVehicle.recordedAt ? "GPS RECORDED" : "NO GPS"}
              </Text>
            </View>
          </View>

          <View style={styles.coordinateRow}>
            <View style={styles.coordinateBox}>
              <Text style={styles.coordinateLabel}>LAST GPS UPDATE</Text>
              <Text style={styles.coordinateValue}>
                {formatAge(selectedVehicle.recordedAt)}
              </Text>
            </View>

            <View style={styles.coordinateBox}>
              <Text style={styles.coordinateLabel}>TRIP STATUS</Text>
              <Text style={styles.coordinateValue}>
                {selectedVehicle.tripStatus || "No trip recorded"}
              </Text>
            </View>
          </View>

          {selectedVehicle.latestLocation ? (
            <View style={styles.coordinateRow}>
              <View style={styles.coordinateBox}>
                <Text style={styles.coordinateLabel}>LATITUDE</Text>
                <Text style={styles.coordinateValue}>
                  {selectedVehicle.latestLocation.latitude.toFixed(5)}
                </Text>
              </View>

              <View style={styles.coordinateBox}>
                <Text style={styles.coordinateLabel}>LONGITUDE</Text>
                <Text style={styles.coordinateValue}>
                  {selectedVehicle.latestLocation.longitude.toFixed(5)}
                </Text>
              </View>
            </View>
          ) : null}

          {selectedVehicle.tripStatus ? (
            <View style={styles.routeDetails}>
              <Text style={styles.routeHeading}>LATEST DELIVERY</Text>
              <Text style={styles.routeText}>
                {selectedVehicle.origin || "Origin not recorded"}
              </Text>
              <Text style={styles.routeArrow}>↓</Text>
              <Text style={styles.routeText}>
                {selectedVehicle.destination || "Destination not recorded"}
              </Text>

              {selectedRoute.length >= 2 ? (
                <Text style={styles.routeAvailable}>
                  Recorded GPS route available
                </Text>
              ) : (
                <Text style={styles.noRouteText}>
                  No route coordinates recorded for this trip.
                </Text>
              )}
            </View>
          ) : (
            <Text style={styles.noRouteText}>
              No delivery trip has been recorded for this vehicle.
            </Text>
          )}
        </View>
      ) : (
        <View style={styles.noSelection}>
          <Text style={styles.noSelectionTitle}>
            Fleet map is ready
          </Text>
          <Text style={styles.noSelectionText}>
            Registered vehicles will appear here when available.
          </Text>
        </View>
      )}

      <View style={styles.mapFooter}>
        <View style={styles.legendItem}>
          <View style={styles.legendGold} />
          <Text style={styles.legendText}>Vehicle position</Text>
        </View>

        <View style={styles.legendItem}>
          <View style={styles.legendRoute} />
          <Text style={styles.legendText}>Recorded route</Text>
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
      marginTop: 20,
      marginBottom: 20,
    },
    mapHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 13,
    },
    headerText: {
      flex: 1,
    },
    heading: {
      fontSize: 18,
      fontWeight: "800",
      color: colors.text,
    },
    subtitle: {
      fontSize: 11,
      color: colors.muted,
      marginTop: 4,
    },
    vehicleCount: {
      backgroundColor: colors.surface,
      borderRadius: 12,
      paddingHorizontal: 13,
      paddingVertical: 7,
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.border,
    },
    vehicleCountNumber: {
      fontSize: 17,
      fontWeight: "900",
      color: colors.text,
    },
    vehicleCountLabel: {
      fontSize: 8,
      fontWeight: "800",
      color: colors.muted,
      marginTop: 1,
    },
    mapFrame: {
      height: 440,
      width: "100%",
      borderRadius: 20,
      overflow: "hidden",
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    map: {
      flex: 1,
    },
    vehicleSelector: {
      position: "absolute",
      top: 13,
      left: 13,
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.card,
      paddingHorizontal: 12,
      paddingVertical: 10,
      borderRadius: 12,
      elevation: 5,
      borderWidth: 1,
      borderColor: colors.border,
    },
    selectorIcon: {
      color: colors.text,
      fontSize: 15,
      marginRight: 8,
    },
    selectorText: {
      color: colors.text,
      fontSize: 11,
      fontWeight: "800",
    },
    selectorCount: {
      color: colors.white,
      backgroundColor: colors.navy,
      borderRadius: 10,
      overflow: "hidden",
      paddingHorizontal: 6,
      paddingVertical: 3,
      marginLeft: 8,
      fontSize: 9,
      fontWeight: "800",
    },
    mapControls: {
      position: "absolute",
      right: 12,
      top: 13,
      gap: 7,
    },
    mapControlButton: {
      width: 39,
      height: 39,
      borderRadius: 11,
      backgroundColor: colors.card,
      alignItems: "center",
      justifyContent: "center",
      elevation: 4,
      borderWidth: 1,
      borderColor: colors.border,
    },
    mapControlText: {
      fontSize: 22,
      fontWeight: "700",
      color: colors.text,
    },
    vehiclePopup: {
      position: "absolute",
      top: 62,
      left: 12,
      width: "82%",
      maxHeight: 270,
      backgroundColor: colors.card,
      borderRadius: 15,
      padding: 12,
      elevation: 8,
      borderWidth: 1,
      borderColor: colors.border,
    },
    popupHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      paddingBottom: 9,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    popupTitle: {
      fontSize: 13,
      fontWeight: "800",
      color: colors.text,
    },
    closeButton: {
      color: colors.muted,
      fontSize: 17,
      paddingHorizontal: 5,
    },
    popupScroll: {
      maxHeight: 215,
    },
    popupVehicle: {
      flexDirection: "row",
      alignItems: "center",
      paddingVertical: 11,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    selectedPopupVehicle: {
      backgroundColor: colors.surface,
    },
    vehicleIcon: {
      width: 34,
      height: 34,
      borderRadius: 9,
      backgroundColor: colors.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    vehicleEmoji: {
      fontSize: 17,
    },
    popupVehicleDetails: {
      flex: 1,
      marginLeft: 9,
    },
    popupRegistration: {
      fontSize: 12,
      fontWeight: "800",
      color: colors.text,
    },
    popupCoordinates: {
      fontSize: 9,
      color: colors.muted,
      marginTop: 3,
    },
    selectedCheck: {
      color: colors.gold,
      fontSize: 17,
      fontWeight: "900",
      paddingHorizontal: 5,
    },
    popupEmpty: {
      color: colors.muted,
      fontSize: 11,
      paddingVertical: 15,
    },
    emptyOverlay: {
      position: "absolute",
      left: 20,
      right: 20,
      top: "40%",
      backgroundColor: colors.card,
      borderRadius: 15,
      padding: 17,
      alignItems: "center",
      elevation: 4,
      borderWidth: 1,
      borderColor: colors.border,
    },
    emptyTitle: {
      color: colors.text,
      fontSize: 13,
      fontWeight: "800",
      textAlign: "center",
    },
    emptyText: {
      color: colors.muted,
      fontSize: 10,
      lineHeight: 16,
      textAlign: "center",
      marginTop: 6,
    },
    detailsPanel: {
      backgroundColor: colors.card,
      borderRadius: 17,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 14,
      marginTop: 12,
    },
    detailsTop: {
      flexDirection: "row",
      alignItems: "center",
    },
    detailsIcon: {
      width: 43,
      height: 43,
      borderRadius: 12,
      backgroundColor: colors.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    detailsTruck: {
      fontSize: 22,
    },
    detailsHeading: {
      flex: 1,
      marginLeft: 10,
    },
    detailsLabel: {
      fontSize: 8,
      fontWeight: "800",
      color: colors.gold,
      letterSpacing: 0.8,
    },
    registration: {
      fontSize: 15,
      fontWeight: "900",
      color: colors.text,
      marginTop: 3,
    },
    vehicleName: {
      fontSize: 10,
      color: colors.muted,
      marginTop: 3,
    },
    positionBadge: {
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.surface,
      borderRadius: 15,
      paddingHorizontal: 8,
      paddingVertical: 6,
    },
    noGPSBadge: {
      backgroundColor: colors.elevated,
    },
    positionDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: colors.gold,
      marginRight: 5,
    },
    noGPSDot: {
      backgroundColor: colors.muted,
    },
    positionText: {
      fontSize: 8,
      fontWeight: "800",
      color: colors.goldText,
    },
    noGPSText: {
      color: colors.muted,
    },
    coordinateRow: {
      flexDirection: "row",
      marginTop: 12,
      gap: 9,
    },
    coordinateBox: {
      flex: 1,
      backgroundColor: colors.surface,
      borderRadius: 10,
      padding: 10,
    },
    coordinateLabel: {
      fontSize: 8,
      color: colors.muted,
      fontWeight: "800",
    },
    coordinateValue: {
      fontSize: 11,
      color: colors.text,
      fontWeight: "800",
      marginTop: 5,
    },
    routeDetails: {
      marginTop: 15,
      paddingTop: 12,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    routeHeading: {
      fontSize: 9,
      color: colors.gold,
      fontWeight: "900",
      marginBottom: 8,
    },
    routeText: {
      fontSize: 11,
      color: colors.text,
      fontWeight: "700",
    },
    routeArrow: {
      color: colors.gold,
      fontSize: 15,
      marginVertical: 3,
    },
    routeAvailable: {
      color: colors.blue,
      fontSize: 10,
      marginTop: 9,
      fontWeight: "700",
    },
    noRouteText: {
      fontSize: 10,
      color: colors.muted,
      marginTop: 13,
      lineHeight: 16,
    },
    noSelection: {
      backgroundColor: colors.card,
      borderRadius: 15,
      padding: 17,
      marginTop: 12,
      borderWidth: 1,
      borderColor: colors.border,
    },
    noSelectionTitle: {
      color: colors.text,
      fontSize: 13,
      fontWeight: "800",
    },
    noSelectionText: {
      color: colors.muted,
      fontSize: 10,
      marginTop: 5,
      lineHeight: 16,
    },
    mapFooter: {
      flexDirection: "row",
      alignItems: "center",
      gap: 18,
      marginTop: 12,
      paddingHorizontal: 3,
    },
    legendItem: {
      flexDirection: "row",
      alignItems: "center",
    },
    legendGold: {
      width: 9,
      height: 9,
      borderRadius: 5,
      backgroundColor: colors.gold,
      marginRight: 6,
    },
    legendRoute: {
      width: 17,
      height: 3,
      borderRadius: 2,
      backgroundColor: colors.gold,
      marginRight: 6,
    },
    legendText: {
      fontSize: 9,
      color: colors.muted,
    },
  });
}
