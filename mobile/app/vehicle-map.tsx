
import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import {
  Camera,
  GeoJSONSource,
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

const SATELLITE_MAP_STYLE = {
  version: 8 as const,
  glyphs: "https://demotiles.maplibre.org/font/{fontstack}/{range}.pbf",
  sources: {
    veritySatellite: {
      type: "raster" as const,
      tiles: [
        "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}",
      ],
      tileSize: 256,
      attribution: "Imagery © Esri and its contributors",
      maxzoom: 19,
    },
    verityPlaceLabels: {
      type: "raster" as const,
      tiles: [
        "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Boundaries_and_Places/MapServer/tile/{z}/{y}/{x}",
      ],
      tileSize: 256,
      attribution: "Place labels © Esri",
      maxzoom: 19,
    },
    verityRoadLabels: {
      type: "raster" as const,
      tiles: [
        "https://server.arcgisonline.com/ArcGIS/rest/services/Reference/World_Transportation/MapServer/tile/{z}/{y}/{x}",
      ],
      tileSize: 256,
      attribution: "Road overlays © Esri",
      maxzoom: 19,
    },
  },
  layers: [
    {
      id: "verity-satellite-base",
      type: "raster" as const,
      source: "veritySatellite",
      paint: {
        "raster-saturation": -0.18,
        "raster-contrast": 0.12,
        "raster-brightness-min": 0.02,
        "raster-brightness-max": 0.82,
      },
    },
    {
      id: "verity-satellite-roads",
      type: "raster" as const,
      source: "verityRoadLabels",
      paint: {
        "raster-opacity": 0.82,
      },
    },
    {
      id: "verity-satellite-place-labels",
      type: "raster" as const,
      source: "verityPlaceLabels",
      paint: {
        "raster-opacity": 0.95,
      },
    },
  ],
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

  if (!Number.isFinite(timestamp)) {
    return "Unknown update";
  }

  const minutes = Math.max(
    0,
    Math.floor((Date.now() - timestamp) / 60000)
  );

  if (minutes < 1) return "Just now";

  if (minutes < 60) {
    return `${minutes} min ago`;
  }

  const hours = Math.floor(minutes / 60);

  return `${hours}h ${minutes % 60}m ago`;
}

function statusLabel(vehicle: FleetMapVehicle) {
  const state = getTrackingState(vehicle);

  if (state === "live") return "LIVE GPS";
  if (state === "delayed") return "GPS DELAYED";

  return "OFFLINE";
}

export default function VehicleMap({ vehicles }: Props) {
  const { colors, resolvedMode } = useTheme();

  const styles = createStyles(colors);

  const cameraRef =
    useRef<React.ComponentRef<typeof Camera>>(null);

  const [selectedVehicleId, setSelectedVehicleId] =
    useState<string | null>(null);

  const [showVehicleList, setShowVehicleList] =
    useState(false);

  const [vehicleSearch, setVehicleSearch] = useState("");

  const [showDetails, setShowDetails] = useState(true);

  const filteredVehicles = vehicles.filter((vehicle) =>
    `${vehicle.registration_number} ${vehicle.vehicle_name || ""}`
      .toLowerCase()
      .includes(vehicleSearch.trim().toLowerCase())
  );

  const selectedVehicle =
    vehicles.find(
      (vehicle) => vehicle.id === selectedVehicleId
    ) ||
    vehicles[0] ||
    null;

  const locatedVehicles = useMemo(
    () =>
      vehicles.filter(
        (vehicle) => vehicle.latestLocation !== null
      ),
    [vehicles]
  );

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
    [
      "in_progress",
      "in progress",
      "started",
      "ongoing",
    ].includes(
      (vehicle.tripStatus || "").trim().toLowerCase()
    )
  ).length;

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
          tracking_state: getTrackingState(vehicle),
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

  const selectedRoute =
    selectedVehicle?.routeCoordinates || [];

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
    setShowDetails(true);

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
      setShowDetails(true);
    }

    event.stopPropagation?.();
  };

  const focusFleet = () => {
    if (
      locatedVehicles.length === 1 &&
      locatedVehicles[0].latestLocation
    ) {
      const point = locatedVehicles[0].latestLocation;

      cameraRef.current?.flyTo({
        center: [point.longitude, point.latitude],
        zoom: 12,
        duration: 800,
      });

      return;
    }

    if (selectedVehicle?.latestLocation) {
      const point = selectedVehicle.latestLocation;

      cameraRef.current?.flyTo({
        center: [point.longitude, point.latitude],
        zoom: 12,
        duration: 800,
      });

      return;
    }

    cameraRef.current?.flyTo({
      center: [8, 9],
      zoom: 5,
      duration: 800,
    });
  };

  return (
    <View style={styles.container}>
      <View style={styles.commandHeader}>
        <View style={styles.commandCopy}>
          <Text style={styles.eyebrow}>
            VERITY / DISTRIBUTION NETWORK
          </Text>

          <Text style={styles.heading}>
            Fleet command
          </Text>

          <Text style={styles.subtitle}>
            Live vehicle positions and delivery operations
          </Text>
        </View>

        <View style={styles.livePill}>
          <View style={styles.liveDot} />

          <Text style={styles.livePillText}>
            TRACKING
          </Text>
        </View>
      </View>

      <View style={styles.metricsRow}>
        <View style={styles.metric}>
          <Text style={styles.metricValue}>
            {vehicles.length}
          </Text>

          <Text style={styles.metricLabel}>
            FLEET
          </Text>
        </View>

        <View style={styles.metric}>
          <Text
            style={[
              styles.metricValue,
              styles.liveValue,
            ]}
          >
            {liveCount}
          </Text>

          <Text style={styles.metricLabel}>
            LIVE GPS
          </Text>
        </View>

        <View style={styles.metric}>
          <Text
            style={[
              styles.metricValue,
              styles.delayedValue,
            ]}
          >
            {delayedCount}
          </Text>

          <Text style={styles.metricLabel}>
            DELAYED
          </Text>
        </View>

        <View style={styles.metric}>
          <Text
            style={[
              styles.metricValue,
              styles.offlineValue,
            ]}
          >
            {offlineCount}
          </Text>

          <Text style={styles.metricLabel}>
            OFFLINE
          </Text>
        </View>
      </View>

      <View style={styles.mapTopline}>
        <View>
          <Text style={styles.mapTitle}>
            NETWORK MAP
          </Text>

          <Text style={styles.mapSubtitle}>
            {activeTrips} active deliveries
          </Text>
        </View>

        <TouchableOpacity
          style={styles.focusButton}
          onPress={focusFleet}
          activeOpacity={0.8}
        >
          <Text style={styles.focusButtonText}>
            ◎ FOCUS FLEET
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.mapFrame}>
        <Map
          style={styles.map}
          mapStyle={
            resolvedMode === "dark"
              ? SATELLITE_MAP_STYLE
              : "https://tiles.openfreemap.org/styles/liberty"
          }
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

              zoom: selectedVehicle?.latestLocation
                ? 11
                : 5,
            }}
          />

          {selectedRoute.length >= 2 ? (
            <GeoJSONSource
              id="verity-selected-route"
              data={routeGeoJSON}
            >
              <Layer
                id="verity-route-casing"
                type="line"
                layout={{
                  "line-cap": "round",
                  "line-join": "round",
                }}
                paint={{
                  "line-color": "#071522",
                  "line-width": 9,
                  "line-opacity": 0.65,
                }}
              />

              <Layer
                id="verity-route-line"
                type="line"
                layout={{
                  "line-cap": "round",
                  "line-join": "round",
                }}
                paint={{
                  "line-color": colors.gold,
                  "line-width": 4,
                  "line-opacity": 0.98,
                }}
              />
            </GeoJSONSource>
          ) : null}

          <GeoJSONSource
            id="verity-vehicle-locations"
            data={vehicleGeoJSON}
            onPress={handleMarkerPress}
            hitbox={{
              top: 22,
              right: 22,
              bottom: 22,
              left: 22,
            }}
          >
            <Layer
              id="verity-vehicle-markers"
              type="circle"
              paint={{
                "circle-radius": 11,
                "circle-color": [
                  "match",
                  ["get", "tracking_state"],
                  "live", "#39C982",
                  "delayed", "#E9B84F",
                  "offline", "#E36C6C",
                  colors.gold,
                ],
                "circle-stroke-color": "#071522",
                "circle-stroke-width": 4,
                "circle-opacity": 1,
              }}
            />

            <Layer
              id="verity-vehicle-labels"
              type="symbol"
              layout={{
                "text-field": [
                  "get",
                  "registration_number",
                ],
                "text-size": 11,
                "text-offset": [0, 2],
                "text-anchor": "top",
                "text-allow-overlap": true,
              }}
              paint={{
                "text-color": "#FFFFFF",
                "text-halo-color": "#071522",
                "text-halo-width": 2.5,
              }}
            />
          </GeoJSONSource>
        </Map>

        <TouchableOpacity
          style={styles.vehicleSelector}
          onPress={() => {
            setShowVehicleList(!showVehicleList);
            setVehicleSearch("");
          }}
          activeOpacity={0.85}
        >
          <Text style={styles.selectorIcon}>
            ☷
          </Text>

          <Text style={styles.selectorText}>
            ALL VEHICLES
          </Text>

          <Text style={styles.selectorCount}>
            {vehicles.length}
          </Text>
        </TouchableOpacity>

        <View style={styles.mapControls}>
          <TouchableOpacity
            style={styles.mapControlButton}
            onPress={focusFleet}
          >
            <Text style={styles.mapControlText}>
              ◎
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.mapControlButton}
            onPress={() =>
              cameraRef.current?.zoomTo(
                15,
                { duration: 300 }
              )
            }
          >
            <Text style={styles.mapControlText}>
              +
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.mapControlButton}
            onPress={() =>
              cameraRef.current?.zoomTo(
                5,
                { duration: 300 }
              )
            }
          >
            <Text style={styles.mapControlText}>
              −
            </Text>
          </TouchableOpacity>
        </View>

        {showVehicleList ? (
          <View style={styles.vehiclePopup}>
            <View style={styles.popupHeader}>
              <Text style={styles.popupTitle}>
                ALL VEHICLES
              </Text>

              <TouchableOpacity
                onPress={() =>
                  setShowVehicleList(false)
                }
              >
                <Text style={styles.closeButton}>
                  ✕
                </Text>
              </TouchableOpacity>
            </View>

            <TextInput
              value={vehicleSearch}
              onChangeText={setVehicleSearch}
              placeholder="Search vehicles..."
              placeholderTextColor={colors.muted}
              style={styles.vehicleSearchInput}
              autoCapitalize="characters"
              returnKeyType="search"
            />

            {vehicles.length === 0 ? (
              <Text style={styles.popupEmpty}>
                No vehicles registered yet.
              </Text>
            ) : (
              <ScrollView
                style={styles.popupScroll}
                nestedScrollEnabled
              >
                {filteredVehicles.map((vehicle) => {
                  const state = getTrackingState(vehicle);

                  return (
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
                        <Text style={styles.vehicleEmoji}>
                          ▰
                        </Text>
                      </View>

                      <View style={styles.popupVehicleDetails}>
                        <Text style={styles.popupRegistration}>
                          {vehicle.registration_number}
                        </Text>

                        <Text style={styles.popupCoordinates}>
                          {vehicle.vehicle_name ||
                            "Delivery vehicle"}{" "}
                          · {getAge(vehicle.recordedAt)}
                        </Text>
                      </View>

                      <View
                        style={[
                          styles.stateDot,
                          state === "live"
                            ? styles.dotLive
                            : state === "delayed"
                              ? styles.dotDelayed
                              : styles.dotOffline,
                        ]}
                      />
                    </TouchableOpacity>
                  );
                })}
              </ScrollView>
            )}

            {vehicles.length > 0 && filteredVehicles.length === 0 ? (
              <Text style={styles.popupEmpty}>
                No vehicles match that search.
              </Text>
            ) : null}
          </View>
        ) : null}

        {locatedVehicles.length === 0 ? (
          <View style={styles.emptyOverlay}>
            <Text style={styles.emptyTitle}>
              AWAITING GPS SIGNAL
            </Text>

            <Text style={styles.emptyText}>
              Vehicles are registered, but no delivery
              GPS positions have been received yet.
              Start an assigned delivery from the
              driver's VERITY app to begin tracking.
            </Text>
          </View>
        ) : null}
      </View>

      <View style={styles.legend}>
        <View style={styles.legendItem}>
          <View style={styles.legendLive} />

          <Text style={styles.legendText}>
            Live · under 2 min
          </Text>
        </View>

        <View style={styles.legendItem}>
          <View style={styles.legendDelayed} />

          <Text style={styles.legendText}>
            Delayed · 2–15 min
          </Text>
        </View>

        <View style={styles.legendItem}>
          <View style={styles.legendOffline} />

          <Text style={styles.legendText}>
            Offline · over 15 min
          </Text>
        </View>
      </View>

      {selectedVehicle ? (
        <View style={styles.detailsPanel}>
          <View style={styles.detailsHandle} />

          <TouchableOpacity
            style={styles.detailsTop}
            onPress={() =>
              setShowDetails(!showDetails)
            }
            activeOpacity={0.85}
          >
            <View style={styles.vehicleGlyph}>
              <Text style={styles.vehicleGlyphText}>
                ▰
              </Text>
            </View>

            <View style={styles.detailsHeading}>
              <Text style={styles.detailsLabel}>
                SELECTED DELIVERY VEHICLE
              </Text>

              <Text style={styles.registration}>
                {selectedVehicle.registration_number}
              </Text>

              <Text style={styles.vehicleName}>
                {selectedVehicle.vehicle_name ||
                  "Delivery vehicle"}
              </Text>
            </View>

            <View style={styles.detailsRight}>
              <View
                style={[
                  styles.statusBadge,
                  getTrackingState(selectedVehicle) ===
                    "live"
                    ? styles.badgeLive
                    : getTrackingState(selectedVehicle) ===
                        "delayed"
                      ? styles.badgeDelayed
                      : styles.badgeOffline,
                ]}
              >
                <Text style={styles.statusBadgeText}>
                  {statusLabel(selectedVehicle)}
                </Text>
              </View>

              <Text style={styles.expandText}>
                {showDetails
                  ? "HIDE DETAILS －"
                  : "VIEW DETAILS ＋"}
              </Text>
            </View>
          </TouchableOpacity>

          {showDetails ? (
            <>
              <View style={styles.detailGrid}>
                <View style={styles.detailCell}>
                  <Text style={styles.detailLabel}>
                    LAST GPS SIGNAL
                  </Text>

                  <Text style={styles.detailValue}>
                    {getAge(selectedVehicle.recordedAt)}
                  </Text>
                </View>

                <View style={styles.detailCell}>
                  <Text style={styles.detailLabel}>
                    DELIVERY STATUS
                  </Text>

                  <Text style={styles.detailValue}>
                    {(selectedVehicle.tripStatus ||
                      "No trip")
                      .replace(/_/g, " ")
                      .toUpperCase()}
                  </Text>
                </View>
              </View>

              {selectedVehicle.latestLocation ? (
                <View style={styles.coordinates}>
                  <Text style={styles.detailLabel}>
                    LAST REPORTED COORDINATES
                  </Text>

                  <Text style={styles.coordinateValue}>
                    {selectedVehicle.latestLocation.latitude.toFixed(5)}
                    ,{" "}
                    {selectedVehicle.latestLocation.longitude.toFixed(5)}
                  </Text>
                </View>
              ) : null}

              <View style={styles.routePanel}>
                <Text style={styles.routeHeading}>
                  DELIVERY ROUTE
                </Text>

                <View style={styles.routePointRow}>
                  <View style={styles.originDot} />

                  <View style={styles.routePointText}>
                    <Text style={styles.routePointLabel}>
                      ORIGIN
                    </Text>

                    <Text style={styles.routeText}>
                      {selectedVehicle.origin ||
                        "Not recorded"}
                    </Text>
                  </View>
                </View>

                <View style={styles.routeConnector} />

                <View style={styles.routePointRow}>
                  <View style={styles.destinationDot} />

                  <View style={styles.routePointText}>
                    <Text style={styles.routePointLabel}>
                      DESTINATION
                    </Text>

                    <Text style={styles.routeText}>
                      {selectedVehicle.destination ||
                        "Not recorded"}
                    </Text>
                  </View>
                </View>

                <Text style={styles.routeFootnote}>
                  {selectedRoute.length >= 2
                    ? `${selectedRoute.length} recorded GPS points in this route`
                    : "Route line appears as GPS points are recorded during delivery."}
                </Text>
              </View>
            </>
          ) : null}
        </View>
      ) : (
        <View style={styles.noSelection}>
          <Text style={styles.noSelectionTitle}>
            Fleet command is ready
          </Text>

          <Text style={styles.noSelectionText}>
            Register a vehicle and assign a delivery
            to begin monitoring operations.
          </Text>
        </View>
      )}
    </View>
  );
}

function createStyles(
  colors: ReturnType<typeof useTheme>["colors"]
) {
  return StyleSheet.create({
    container: {
      marginTop: 14,
      marginBottom: 22,
    },

    commandHeader: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 15,
    },

    commandCopy: {
      flex: 1,
    },

    eyebrow: {
      color: colors.gold,
      fontSize: 9,
      fontWeight: "900",
      letterSpacing: 1.7,
      marginBottom: 6,
    },

    heading: {
      color: colors.text,
      fontSize: 23,
      fontWeight: "900",
      letterSpacing: -0.5,
    },

    subtitle: {
      color: colors.muted,
      fontSize: 11,
      marginTop: 4,
    },

    livePill: {
      flexDirection: "row",
      alignItems: "center",
      borderWidth: 1,
      borderColor: colors.gold,
      borderRadius: 20,
      paddingHorizontal: 10,
      paddingVertical: 7,
      marginLeft: 8,
    },

    liveDot: {
      width: 7,
      height: 7,
      borderRadius: 4,
      backgroundColor: colors.gold,
      marginRight: 6,
    },

    livePillText: {
      color: colors.goldText,
      fontSize: 8,
      fontWeight: "900",
      letterSpacing: 0.7,
    },

    metricsRow: {
      flexDirection: "row",
      backgroundColor: colors.navy,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: colors.border,
      paddingVertical: 14,
      paddingHorizontal: 5,
      marginBottom: 20,
    },

    metric: {
      flex: 1,
      alignItems: "center",
      borderRightWidth: 1,
      borderRightColor: "rgba(255,255,255,0.13)",
    },

    metricValue: {
      color: colors.white,
      fontSize: 21,
      fontWeight: "900",
    },

    metricLabel: {
      color: "rgba(255,255,255,0.68)",
      fontSize: 7,
      fontWeight: "900",
      letterSpacing: 0.5,
      marginTop: 4,
    },

    liveValue: {
      color: "#69E0A4",
    },

    delayedValue: {
      color: "#F2C66D",
    },

    offlineValue: {
      color: "#FF8585",
    },

    mapTopline: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 10,
    },

    mapTitle: {
      color: colors.text,
      fontSize: 11,
      fontWeight: "900",
      letterSpacing: 1.1,
    },

    mapSubtitle: {
      color: colors.muted,
      fontSize: 10,
      marginTop: 3,
    },

    focusButton: {
      borderWidth: 1,
      borderColor: colors.gold,
      borderRadius: 9,
      paddingHorizontal: 10,
      paddingVertical: 8,
    },

    focusButtonText: {
      color: colors.goldText,
      fontSize: 8,
      fontWeight: "900",
      letterSpacing: 0.5,
    },

    mapFrame: {
      height: 560,
      width: "100%",
      borderRadius: 18,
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
      top: 12,
      left: 12,
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.card,
      paddingHorizontal: 11,
      paddingVertical: 10,
      borderRadius: 10,
      elevation: 6,
      borderWidth: 1,
      borderColor: colors.border,
    },

    selectorIcon: {
      color: colors.text,
      fontSize: 15,
      marginRight: 7,
    },

    selectorText: {
      color: colors.text,
      fontSize: 9,
      fontWeight: "900",
      letterSpacing: 0.4,
    },

    selectorCount: {
      color: colors.white,
      backgroundColor: colors.navy,
      borderRadius: 8,
      overflow: "hidden",
      paddingHorizontal: 6,
      paddingVertical: 3,
      marginLeft: 7,
      fontSize: 9,
      fontWeight: "900",
    },

    mapControls: {
      position: "absolute",
      right: 11,
      top: 12,
      gap: 7,
    },

    mapControlButton: {
      width: 40,
      height: 40,
      borderRadius: 11,
      backgroundColor: colors.card,
      alignItems: "center",
      justifyContent: "center",
      elevation: 5,
      borderWidth: 1,
      borderColor: colors.border,
    },

    mapControlText: {
      fontSize: 21,
      fontWeight: "800",
      color: colors.text,
    },

    vehiclePopup: {
      position: "absolute",
      top: 59,
      left: 11,
      width: "84%",
      maxHeight: 290,
      backgroundColor: colors.card,
      borderRadius: 13,
      padding: 11,
      elevation: 9,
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
      fontSize: 10,
      fontWeight: "900",
      color: colors.text,
      letterSpacing: 0.7,
    },

    closeButton: {
      color: colors.muted,
      fontSize: 17,
      paddingHorizontal: 5,
    },

    popupScroll: {
      maxHeight: 205,
    },

    vehicleSearchInput: {
      height: 42,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      paddingHorizontal: 12,
      marginTop: 10,
      marginBottom: 6,
      color: colors.text,
      backgroundColor: colors.surface,
      fontSize: 12,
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
      width: 31,
      height: 31,
      borderRadius: 9,
      backgroundColor: colors.surface,
      alignItems: "center",
      justifyContent: "center",
    },

    vehicleEmoji: {
      color: colors.gold,
      fontSize: 17,
    },

    popupVehicleDetails: {
      flex: 1,
      marginLeft: 9,
    },

    popupRegistration: {
      fontSize: 11,
      fontWeight: "900",
      color: colors.text,
    },

    popupCoordinates: {
      fontSize: 9,
      color: colors.muted,
      marginTop: 3,
    },

    stateDot: {
      width: 8,
      height: 8,
      borderRadius: 4,
      marginHorizontal: 7,
    },

    dotLive: {
      backgroundColor: "#39C982",
    },

    dotDelayed: {
      backgroundColor: "#E9B84F",
    },

    dotOffline: {
      backgroundColor: "#E36C6C",
    },

    popupEmpty: {
      color: colors.muted,
      fontSize: 11,
      paddingVertical: 15,
    },

    emptyOverlay: {
      position: "absolute",
      left: 18,
      right: 18,
      top: "38%",
      backgroundColor: colors.card,
      borderRadius: 14,
      padding: 17,
      alignItems: "center",
      elevation: 5,
      borderWidth: 1,
      borderColor: colors.border,
    },

    emptyTitle: {
      color: colors.goldText,
      fontSize: 11,
      fontWeight: "900",
      letterSpacing: 0.8,
      textAlign: "center",
    },

    emptyText: {
      color: colors.muted,
      fontSize: 10,
      lineHeight: 16,
      textAlign: "center",
      marginTop: 7,
    },

    legend: {
      flexDirection: "row",
      flexWrap: "wrap",
      alignItems: "center",
      gap: 12,
      paddingVertical: 11,
    },

    legendItem: {
      flexDirection: "row",
      alignItems: "center",
    },

    legendLive: {
      width: 7,
      height: 7,
      borderRadius: 4,
      backgroundColor: "#39C982",
      marginRight: 5,
    },

    legendDelayed: {
      width: 7,
      height: 7,
      borderRadius: 4,
      backgroundColor: "#E9B84F",
      marginRight: 5,
    },

    legendOffline: {
      width: 7,
      height: 7,
      borderRadius: 4,
      backgroundColor: "#E36C6C",
      marginRight: 5,
    },

    legendText: {
      color: colors.muted,
      fontSize: 8,
      fontWeight: "700",
    },

    detailsPanel: {
      backgroundColor: colors.navy,
      borderRadius: 20,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 14,
      marginTop: 3,
    },

    detailsHandle: {
      width: 42,
      height: 5,
      borderRadius: 4,
      backgroundColor: colors.muted,
      opacity: 0.45,
      alignSelf: "center",
      marginBottom: 15,
    },

    detailsTop: {
      flexDirection: "row",
      alignItems: "center",
    },

    vehicleGlyph: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: "center",
      justifyContent: "center",
    },

    vehicleGlyphText: {
      color: colors.gold,
      fontSize: 22,
      fontWeight: "900",
    },

    detailsHeading: {
      flex: 1,
      marginLeft: 10,
    },

    detailsLabel: {
      fontSize: 8,
      fontWeight: "900",
      color: colors.goldLight,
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

    detailsRight: {
      alignItems: "flex-end",
      marginLeft: 5,
    },

    statusBadge: {
      borderRadius: 7,
      paddingHorizontal: 7,
      paddingVertical: 6,
    },

    badgeLive: {
      backgroundColor: "rgba(57,201,130,0.16)",
    },

    badgeDelayed: {
      backgroundColor: "rgba(233,184,79,0.16)",
    },

    badgeOffline: {
      backgroundColor: "rgba(227,108,108,0.15)",
    },

    statusBadgeText: {
      color: colors.text,
      fontSize: 7,
      fontWeight: "900",
      letterSpacing: 0.3,
    },

    expandText: {
      color: colors.muted,
      fontSize: 7,
      fontWeight: "800",
      marginTop: 7,
    },

    detailGrid: {
      flexDirection: "row",
      gap: 8,
      marginTop: 14,
    },

    detailCell: {
      flex: 1,
      backgroundColor: colors.surface,
      borderRadius: 10,
      padding: 10,
    },

    detailLabel: {
      color: colors.muted,
      fontSize: 7,
      fontWeight: "900",
      letterSpacing: 0.4,
    },

    detailValue: {
      color: colors.text,
      fontSize: 10,
      fontWeight: "800",
      marginTop: 5,
    },

    coordinates: {
      backgroundColor: colors.surface,
      borderRadius: 10,
      padding: 10,
      marginTop: 8,
    },

    coordinateValue: {
      color: colors.text,
      fontSize: 11,
      fontWeight: "800",
      marginTop: 5,
    },

    routePanel: {
      borderTopWidth: 1,
      borderTopColor: colors.border,
      marginTop: 13,
      paddingTop: 12,
    },

    routeHeading: {
      color: colors.gold,
      fontSize: 8,
      fontWeight: "900",
      letterSpacing: 0.8,
      marginBottom: 10,
    },

    routePointRow: {
      flexDirection: "row",
      alignItems: "center",
    },

    originDot: {
      width: 9,
      height: 9,
      borderRadius: 5,
      borderWidth: 2,
      borderColor: colors.gold,
      marginHorizontal: 2,
    },

    destinationDot: {
      width: 9,
      height: 9,
      borderRadius: 2,
      backgroundColor: colors.gold,
      marginHorizontal: 2,
    },

    routePointText: {
      marginLeft: 9,
      flex: 1,
    },

    routePointLabel: {
      color: colors.muted,
      fontSize: 7,
      fontWeight: "900",
      letterSpacing: 0.6,
    },

    routeText: {
      color: colors.text,
      fontSize: 11,
      fontWeight: "700",
      marginTop: 2,
    },

    routeConnector: {
      height: 13,
      borderLeftWidth: 1,
      borderStyle: "dashed",
      borderColor: colors.gold,
      marginLeft: 6,
    },

    routeFootnote: {
      color: colors.muted,
      fontSize: 9,
      marginTop: 10,
      lineHeight: 14,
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
      fontWeight: "900",
    },

    noSelectionText: {
      color: colors.muted,
      fontSize: 10,
      marginTop: 5,
      lineHeight: 16,
    },
  });
}
