
import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
  ImageBackground,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import * as Location from "expo-location";

import { supabase } from "../supabase";
import { useAuth } from "../auth-context";

import {
  startTripLocationTracking,
  stopTripLocationTracking,
} from "./location-tracking";

import ManufacturerLiveMap from "./manufacturer-live-map";

type Vehicle = {
  id: string;
  registration_number: string;
  vehicle_name: string | null;
  tracking_source: "smartphone" | "dedicated_tracker" | "both";
  active: boolean;
};

type Trip = {
  id: string;
  vehicle_id: string;
  origin: string | null;
  destination: string | null;
  trip_status: "assigned" | "in_progress" | "completed" | "cancelled";
  created_at: string;
};

type ScanEvidence = {
  id: string;
  barcode: string;
  photo_path: string;
  latitude: number;
  longitude: number;
  gps_accuracy: number | null;
  location_label: string | null;
  captured_at: string;
  created_at: string;
  photo_url: string | null;
};

type TripAction = "in_progress" | "completed";

const BRAND_LOGOS: Record<string, string> = {
  "coca-cola":
    "https://thumb.wikimedia.org/wikipedia/commons/thumb/c/ce/Coca-Cola_logo.svg/960px-Coca-Cola_logo.svg.png",

  "dano":
    "https://images.seeklogo.com/logo-png/49/1/dano-milk-logo-png_seeklogo-492445.png",

  "golden penny":
    "https://cdn.brandfetch.io/idEudMyKF9/w/142/h/250/theme/dark/logo.png?c=1bxid64Mup7aczewSAYMX&t=1764816583310",

  "golden-penny":
    "https://cdn.brandfetch.io/idEudMyKF9/w/142/h/250/theme/dark/logo.png?c=1bxid64Mup7aczewSAYMX&t=1764816583310",

  "indomie":
    "https://upload.wikimedia.org/wikipedia/commons/f/fb/Indomie_Logo.png",

  "peak":
    "https://www.peakmilk.com.ng/wp-content/themes/peakmilk/assets/images/logo.png",
};

function getManufacturerLogo(name: string | null | undefined) {
  const brand = (name || "").trim().toLowerCase();
  return BRAND_LOGOS[brand] || null;
}

function formatDate(value: string) {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Date unavailable";
  }

  return date.toLocaleString();
}

export default function FleetScreen() {
  const { session, profile, signOut } = useAuth();

  const userId = session?.user?.id;
  const isManufacturer = profile?.role === "manufacturer";
  const isDriver = profile?.role === "driver";

  const manufacturerName = profile?.full_name || "Manufacturer";
  const manufacturerLogo = getManufacturerLogo(profile?.full_name);

  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [evidence, setEvidence] = useState<ScanEvidence[]>([]);

  const [registration, setRegistration] = useState("");
  const [vehicleName, setVehicleName] = useState("");

  const [trackingSource, setTrackingSource] = useState<
    "smartphone" | "dedicated_tracker" | "both"
  >("smartphone");

  const [selectedVehicle, setSelectedVehicle] = useState("");
  const [driverId, setDriverId] = useState("");
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updatingTripId, setUpdatingTripId] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    if (!userId || !profile) {
      setLoading(false);
      return;
    }

    setLoading(true);

    try {
      if (isManufacturer) {
        const [vehicleResult, evidenceResult] = await Promise.all([
          supabase
            .from("verity_vehicles")
            .select(
              "id, registration_number, vehicle_name, tracking_source, active"
            )
            .eq("manufacturer_id", userId)
            .order("created_at", { ascending: false }),

          supabase
            .from("scan_evidence")
            .select(
              "id, barcode, photo_path, latitude, longitude, gps_accuracy, location_label, captured_at, created_at"
            )
            .order("created_at", { ascending: false })
            .limit(50),
        ]);

        if (vehicleResult.error) {
          throw vehicleResult.error;
        }

        if (evidenceResult.error) {
          throw evidenceResult.error;
        }

        setVehicles((vehicleResult.data || []) as Vehicle[]);

        const evidenceWithPhotos = await Promise.all(
          (evidenceResult.data || []).map(async (record) => {
            const { data, error } = await supabase.storage
              .from("verity-location-evidence")
              .createSignedUrl(record.photo_path, 3600);

            return {
              ...record,
              photo_url: error ? null : data?.signedUrl || null,
            } as ScanEvidence;
          })
        );

        setEvidence(evidenceWithPhotos);
      } else if (isDriver) {
        const { data, error } = await supabase
          .from("verity_delivery_trips")
          .select(
            "id, vehicle_id, origin, destination, trip_status, created_at"
          )
          .eq("driver_id", userId)
          .order("created_at", { ascending: false });

        if (error) throw error;

        setTrips((data || []) as Trip[]);
      }
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : "Unable to load dashboard information.";

      Alert.alert("Dashboard unavailable", message);
    } finally {
      setLoading(false);
    }
  }, [userId, profile, isManufacturer, isDriver]);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  useEffect(() => {
    return () => {
      stopTripLocationTracking();
    };
  }, []);

  const registerVehicle = async () => {
    if (!registration.trim()) {
      Alert.alert(
        "Registration required",
        "Enter the vehicle registration number."
      );
      return;
    }

    if (!userId || !isManufacturer || saving) return;

    setSaving(true);

    try {
      const { error } = await supabase
        .from("verity_vehicles")
        .insert({
          manufacturer_id: userId,
          registration_number: registration.trim().toUpperCase(),
          vehicle_name: vehicleName.trim() || null,
          tracking_source: trackingSource,
          active: true,
        });

      if (error) throw error;

      setRegistration("");
      setVehicleName("");

      Alert.alert("Vehicle registered", "The vehicle has been added.");

      await loadDashboard();
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : "Unable to register this vehicle.";

      Alert.alert("Registration failed", message);
    } finally {
      setSaving(false);
    }
  };

  const createTrip = async () => {
    if (
      !selectedVehicle ||
      !driverId.trim() ||
      !origin.trim() ||
      !destination.trim()
    ) {
      Alert.alert(
        "Missing information",
        "Complete all delivery trip fields."
      );
      return;
    }

    if (!userId || !isManufacturer || saving) return;

    setSaving(true);

    try {
      const { error } = await supabase.rpc(
        "create_manufacturer_trip",
        {
          p_vehicle_id: selectedVehicle,
          p_driver_id: driverId.trim(),
          p_origin: origin.trim(),
          p_destination: destination.trim(),
        }
      );

      if (error) throw error;

      setSelectedVehicle("");
      setDriverId("");
      setOrigin("");
      setDestination("");

      Alert.alert(
        "Trip created",
        "The delivery has been securely assigned to the driver."
      );

      await loadDashboard();
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : "Unable to create this delivery.";

      Alert.alert("Trip creation failed", message);
    } finally {
      setSaving(false);
    }
  };

  const updateTripStatus = async (
    tripId: string,
    newStatus: TripAction
  ) => {
    if (!isDriver || !userId || updatingTripId) return;

    setUpdatingTripId(tripId);

    try {
      if (newStatus === "in_progress") {
        const permission =
          await Location.requestForegroundPermissionsAsync();

        if (permission.status !== "granted") {
          Alert.alert(
            "Location permission required",
            "Allow VERITY to access your location before starting this delivery."
          );
          return;
        }
      }

      const { error } = await supabase.rpc(
        "update_driver_trip_status",
        {
          p_trip_id: tripId,
          p_new_status: newStatus,
        }
      );

      if (error) throw error;

      if (newStatus === "in_progress") {
        const tracking =
          await startTripLocationTracking(tripId);

        if (!tracking.success) {
          Alert.alert(
            "Delivery started",
            `Your delivery is active, but GPS tracking could not start: ${tracking.message}`
          );
        } else {
          Alert.alert(
            "Delivery started",
            "Your delivery is active and foreground GPS tracking has started."
          );
        }
      } else {
        stopTripLocationTracking();

        Alert.alert(
          "Delivery completed",
          "Your delivery has been marked as completed. GPS tracking has stopped."
        );
      }

      await loadDashboard();
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : "Unable to update this delivery.";

      Alert.alert("Delivery update failed", message);
    } finally {
      setUpdatingTripId(null);
    }
  };

  const handleSignOut = () => {
    Alert.alert(
      "Sign out of VERITY?",
      "Your current account session will end. Active delivery tracking will also stop.",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Sign out",
          style: "destructive",
          onPress: async () => {
            try {
              stopTripLocationTracking();
              await signOut();
            } catch (error: unknown) {
              const message =
                error instanceof Error
                  ? error.message
                  : "Please try again.";

              Alert.alert("Sign out failed", message);
            }
          },
        },
      ]
    );
  };

  if (!profile || (!isManufacturer && !isDriver)) {
    return (
      <View style={styles.center}>
        <Text style={styles.title}>VERITY Fleet</Text>

        <Text style={styles.muted}>
          This account does not have an authorised fleet role.
        </Text>

        <TouchableOpacity
          style={styles.button}
          onPress={handleSignOut}
        >
          <Text style={styles.buttonText}>Sign out</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      {isManufacturer ? (
        <ImageBackground
          source={
            manufacturerLogo
              ? { uri: manufacturerLogo }
              : undefined
          }
          style={styles.brandHeader}
          imageStyle={styles.brandBackgroundImage}
          resizeMode="contain"
        >
          <View style={styles.brandOverlay}>
            <Text style={styles.brandEyebrow}>
              VERITY / MANUFACTURER PORTAL
            </Text>

            <Text style={styles.brandTitle}>
              {manufacturerName}
            </Text>

            <Text style={styles.brandSubtitle}>
              Manufacturer account
            </Text>

            <View style={styles.brandAccent} />
          </View>

          {!manufacturerLogo && (
            <View style={styles.brandFallback}>
              <Text style={styles.brandFallbackText}>
                {manufacturerName.charAt(0).toUpperCase()}
              </Text>
            </View>
          )}
        </ImageBackground>
      ) : (
        <>
          <Text style={styles.eyebrow}>
            VERITY / FLEET MANAGEMENT
          </Text>

          <Text style={styles.title}>
            Driver dashboard
          </Text>

          <Text style={styles.muted}>
            Signed in as {profile.full_name || "VERITY user"}
          </Text>
        </>
      )}

      {loading ? (
        <ActivityIndicator
          size="large"
          color="#C5A66D"
          style={{ marginTop: 35 }}
        />
      ) : isManufacturer ? (
        <>
          {userId ? (
            <ManufacturerLiveMap manufacturerId={userId} />
          ) : null}

          <View style={styles.evidenceSection}>
            <Text style={styles.sectionTitle}>
              Consumer location evidence
            </Text>

            <Text style={styles.muted}>
              Photographs and location information submitted by consumers
              for products registered to your brand.
            </Text>

            <View style={styles.evidenceCount}>
              <Text style={styles.evidenceCountNumber}>
                {evidence.length}
              </Text>

              <Text style={styles.evidenceCountLabel}>
                Evidence records retrieved
              </Text>
            </View>

            {evidence.length === 0 ? (
              <View style={styles.empty}>
                <Text style={styles.emptyTitle}>
                  No consumer evidence yet
                </Text>

                <Text style={styles.muted}>
                  Consumer-submitted photographs and location records
                  will appear here when they are available for your brand.
                </Text>
              </View>
            ) : (
              evidence.map((item) => (
                <View key={item.id} style={styles.evidenceCard}>
                  {item.photo_url ? (
                    <Image
                      source={{ uri: item.photo_url }}
                      style={styles.evidenceImage}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={styles.photoUnavailable}>
                      <Text style={styles.photoUnavailableText}>
                        Photograph could not be loaded
                      </Text>
                    </View>
                  )}

                  <View style={styles.evidenceDetails}>
                    <Text style={styles.evidenceTitle}>
                      Consumer-submitted evidence
                    </Text>

                    <Text style={styles.detailLabel}>
                      Product barcode
                    </Text>

                    <Text style={styles.detailValue}>
                      {item.barcode}
                    </Text>

                    <Text style={styles.detailLabel}>
                      Location label
                    </Text>

                    <Text style={styles.detailValue}>
                      {item.location_label || "No location label supplied"}
                    </Text>

                    <Text style={styles.detailLabel}>
                      GPS coordinates
                    </Text>

                    <Text style={styles.detailValue}>
                      {Number(item.latitude).toFixed(6)},{" "}
                      {Number(item.longitude).toFixed(6)}
                    </Text>

                    <Text style={styles.detailLabel}>
                      GPS accuracy
                    </Text>

                    <Text style={styles.detailValue}>
                      {item.gps_accuracy !== null
                        ? `${Number(item.gps_accuracy).toFixed(1)} metres`
                        : "Not recorded"}
                    </Text>

                    <Text style={styles.detailLabel}>
                      Captured
                    </Text>

                    <Text style={styles.detailValue}>
                      {formatDate(item.captured_at)}
                    </Text>
                  </View>
                </View>
              ))
            )}
          </View>

          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              Register a vehicle
            </Text>

            <Text style={styles.muted}>
              Add a delivery vehicle to your authorised fleet.
            </Text>

            <Text style={styles.label}>
              Vehicle registration number
            </Text>

            <TextInput
              style={styles.input}
              value={registration}
              onChangeText={setRegistration}
              placeholder="e.g. ABC-123XY"
              autoCapitalize="characters"
              maxLength={20}
              editable={!saving}
            />

            <Text style={styles.label}>
              Vehicle name (optional)
            </Text>

            <TextInput
              style={styles.input}
              value={vehicleName}
              onChangeText={setVehicleName}
              placeholder="e.g. Lagos delivery truck"
              maxLength={80}
              editable={!saving}
            />

            <Text style={styles.label}>
              Tracking equipment
            </Text>

            {(
              [
                ["smartphone", "Driver's smartphone"],
                ["dedicated_tracker", "Dedicated GPS tracker"],
                ["both", "Both"],
              ] as const
            ).map(([value, label]) => (
              <TouchableOpacity
                key={value}
                style={[
                  styles.choice,
                  trackingSource === value && styles.choiceActive,
                ]}
                onPress={() => setTrackingSource(value)}
                disabled={saving}
              >
                <Text
                  style={[
                    styles.choiceText,
                    trackingSource === value &&
                      styles.choiceTextActive,
                  ]}
                >
                  {label}
                </Text>
              </TouchableOpacity>
            ))}

            <TouchableOpacity
              style={[
                styles.button,
                saving && styles.buttonDisabled,
              ]}
              onPress={registerVehicle}
              disabled={saving}
            >
              <Text style={styles.buttonText}>
                {saving ? "Registering..." : "Register vehicle"}
              </Text>
            </TouchableOpacity>
          </View>

          <Text style={styles.sectionTitle}>
            Your registered vehicles ({vehicles.length})
          </Text>

          {vehicles.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.muted}>
                No vehicles registered yet.
              </Text>
            </View>
          ) : (
            vehicles.map((vehicle) => (
              <View key={vehicle.id} style={styles.listCard}>
                <Text style={styles.vehicleName}>
                  {vehicle.vehicle_name || "Delivery vehicle"}
                </Text>

                <Text style={styles.muted}>
                  Registration: {vehicle.registration_number}
                </Text>

                <Text style={styles.muted}>
                  Tracking: {vehicle.tracking_source}
                </Text>

                <Text style={styles.status}>
                  {vehicle.active ? "ACTIVE" : "INACTIVE"}
                </Text>
              </View>
            ))
          )}

          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              Create delivery trip
            </Text>

            <Text style={styles.muted}>
              Assign a registered vehicle to a driver.
            </Text>

            <Text style={styles.label}>
              Select vehicle
            </Text>

            {vehicles.filter((v) => v.active).length === 0 ? (
              <Text style={styles.muted}>
                Register an active vehicle before creating a trip.
              </Text>
            ) : (
              vehicles
                .filter((vehicle) => vehicle.active)
                .map((vehicle) => (
                  <TouchableOpacity
                    key={vehicle.id}
                    style={[
                      styles.choice,
                      selectedVehicle === vehicle.id &&
                        styles.choiceActive,
                    ]}
                    onPress={() => setSelectedVehicle(vehicle.id)}
                    disabled={saving}
                  >
                    <Text
                      style={[
                        styles.choiceText,
                        selectedVehicle === vehicle.id &&
                          styles.choiceTextActive,
                      ]}
                    >
                      {vehicle.registration_number}
                      {vehicle.vehicle_name
                        ? ` - ${vehicle.vehicle_name}`
                        : ""}
                    </Text>
                  </TouchableOpacity>
                ))
            )}

            <Text style={styles.label}>
              Driver account ID
            </Text>

            <TextInput
              style={styles.input}
              value={driverId}
              onChangeText={setDriverId}
              placeholder="Enter driver's account UUID"
              autoCapitalize="none"
              editable={!saving}
            />

            <Text style={styles.label}>
              Delivery origin
            </Text>

            <TextInput
              style={styles.input}
              value={origin}
              onChangeText={setOrigin}
              placeholder="e.g. Lagos warehouse"
              maxLength={150}
              editable={!saving}
            />

            <Text style={styles.label}>
              Delivery destination
            </Text>

            <TextInput
              style={styles.input}
              value={destination}
              onChangeText={setDestination}
              placeholder="e.g. Abuja distribution centre"
              maxLength={150}
              editable={!saving}
            />

            <TouchableOpacity
              style={[
                styles.button,
                saving && styles.buttonDisabled,
              ]}
              onPress={createTrip}
              disabled={
                saving ||
                vehicles.filter((v) => v.active).length === 0
              }
            >
              <Text style={styles.buttonText}>
                {saving ? "Creating trip..." : "Assign delivery"}
              </Text>
            </TouchableOpacity>
          </View>
        </>
      ) : (
        <>
          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              Assigned deliveries
            </Text>

            <Text style={styles.muted}>
              Deliveries assigned to your driver account appear here.
            </Text>
          </View>

          {trips.length === 0 ? (
            <View style={styles.empty}>
              <Text style={styles.muted}>
                No delivery trips have been assigned to you.
              </Text>
            </View>
          ) : (
            trips.map((trip) => (
              <View key={trip.id} style={styles.listCard}>
                <Text style={styles.vehicleName}>
                  Delivery trip
                </Text>

                <Text style={styles.muted}>
                  From: {trip.origin || "Not specified"}
                </Text>

                <Text style={styles.muted}>
                  To: {trip.destination || "Not specified"}
                </Text>

                <Text style={styles.status}>
                  {trip.trip_status.toUpperCase()}
                </Text>

                {trip.trip_status === "assigned" && (
                  <TouchableOpacity
                    style={[
                      styles.button,
                      updatingTripId !== null &&
                        styles.buttonDisabled,
                    ]}
                    disabled={updatingTripId !== null}
                    onPress={() =>
                      updateTripStatus(trip.id, "in_progress")
                    }
                  >
                    <Text style={styles.buttonText}>
                      {updatingTripId === trip.id
                        ? "Updating..."
                        : "Start Delivery"}
                    </Text>
                  </TouchableOpacity>
                )}

                {trip.trip_status === "in_progress" && (
                  <TouchableOpacity
                    style={[
                      styles.button,
                      updatingTripId !== null &&
                        styles.buttonDisabled,
                    ]}
                    disabled={updatingTripId !== null}
                    onPress={() =>
                      updateTripStatus(trip.id, "completed")
                    }
                  >
                    <Text style={styles.buttonText}>
                      {updatingTripId === trip.id
                        ? "Updating..."
                        : "Complete Delivery"}
                    </Text>
                  </TouchableOpacity>
                )}
              </View>
            ))
          )}
        </>
      )}

      <TouchableOpacity
        style={styles.refreshButton}
        onPress={loadDashboard}
        disabled={loading || saving || updatingTripId !== null}
      >
        <Text style={styles.refreshText}>
          {loading ? "Refreshing..." : "Refresh dashboard"}
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.signOutButton}
        onPress={handleSignOut}
      >
        <Text style={styles.signOutText}>
          Sign out
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: "#F7F5EF",
  },
  content: {
    padding: 22,
    paddingBottom: 45,
  },
  center: {
    flex: 1,
    backgroundColor: "#F7F5EF",
    justifyContent: "center",
    padding: 25,
  },
  brandHeader: {
    height: 205,
    width: "100%",
    backgroundColor: "#0D1920",
    borderRadius: 20,
    overflow: "hidden",
    marginBottom: 22,
    justifyContent: "flex-end",
  },
  brandBackgroundImage: {
    resizeMode: "contain",
    opacity: 0.95,
  },
  brandOverlay: {
    flex: 1,
    justifyContent: "flex-end",
    paddingHorizontal: 20,
    paddingVertical: 19,
    backgroundColor: "rgba(13, 25, 32, 0.48)",
  },
  brandEyebrow: {
    color: "#E0C58E",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.7,
    marginBottom: 9,
  },
  brandTitle: {
    color: "#FFFFFF",
    fontSize: 29,
    fontWeight: "900",
    marginBottom: 5,
  },
  brandSubtitle: {
    color: "#F1EEE7",
    fontSize: 13,
    fontWeight: "600",
  },
  brandAccent: {
    width: 43,
    height: 3,
    backgroundColor: "#C5A66D",
    borderRadius: 3,
    marginTop: 14,
  },
  brandFallback: {
    position: "absolute",
    right: 20,
    top: 18,
    width: 58,
    height: 58,
    borderRadius: 29,
    borderWidth: 1,
    borderColor: "rgba(197, 166, 109, 0.8)",
    backgroundColor: "rgba(255,255,255,0.08)",
    alignItems: "center",
    justifyContent: "center",
  },
  brandFallbackText: {
    color: "#E0C58E",
    fontSize: 27,
    fontWeight: "900",
  },
  eyebrow: {
    color: "#99845D",
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.5,
    marginBottom: 12,
  },
  title: {
    color: "#0D1920",
    fontSize: 25,
    fontWeight: "800",
    marginBottom: 8,
  },
  muted: {
    color: "#737772",
    fontSize: 13,
    lineHeight: 20,
  },
  card: {
    backgroundColor: "#FFFFFF",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#E9E5DC",
    padding: 18,
    marginTop: 23,
    marginBottom: 25,
  },
  cardTitle: {
    color: "#0D1920",
    fontSize: 19,
    fontWeight: "800",
    marginBottom: 8,
  },
  label: {
    color: "#0D1920",
    fontSize: 12,
    fontWeight: "700",
    marginTop: 17,
    marginBottom: 7,
  },
  input: {
    minHeight: 49,
    borderWidth: 1,
    borderColor: "#E9E5DC",
    borderRadius: 12,
    paddingHorizontal: 13,
    color: "#0D1920",
    backgroundColor: "#F7F5EF",
  },
  choice: {
    padding: 13,
    borderRadius: 11,
    borderWidth: 1,
    borderColor: "#E9E5DC",
    marginBottom: 8,
  },
  choiceActive: {
    borderColor: "#C5A66D",
    backgroundColor: "#F4EFE4",
  },
  choiceText: {
    color: "#737772",
    fontSize: 13,
  },
  choiceTextActive: {
    color: "#0D1920",
    fontWeight: "700",
  },
  button: {
    minHeight: 51,
    backgroundColor: "#0D1920",
    borderRadius: 13,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 20,
  },
  buttonDisabled: {
    opacity: 0.55,
  },
  buttonText: {
    color: "#FFFFFF",
    fontWeight: "800",
    fontSize: 14,
  },
  sectionTitle: {
    color: "#0D1920",
    fontSize: 18,
    fontWeight: "800",
    marginBottom: 12,
  },
  empty: {
    padding: 20,
    borderRadius: 15,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E9E5DC",
    marginTop: 14,
  },
  emptyTitle: {
    color: "#0D1920",
    fontSize: 15,
    fontWeight: "800",
    marginBottom: 7,
  },
  listCard: {
    padding: 16,
    borderRadius: 15,
    backgroundColor: "#FFFFFF",
    borderWidth: 1,
    borderColor: "#E9E5DC",
    marginBottom: 11,
  },
  vehicleName: {
    color: "#0D1920",
    fontSize: 15,
    fontWeight: "800",
    marginBottom: 7,
  },
  status: {
    color: "#99845D",
    fontSize: 11,
    fontWeight: "800",
    marginTop: 9,
  },
  evidenceSection: {
    marginTop: 25,
    marginBottom: 10,
  },
  evidenceCount: {
    backgroundColor: "#0D1920",
    borderRadius: 15,
    padding: 18,
    marginTop: 16,
    marginBottom: 14,
  },
  evidenceCountNumber: {
    color: "#E0C58E",
    fontSize: 30,
    fontWeight: "900",
  },
  evidenceCountLabel: {
    color: "#FFFFFF",
    fontSize: 12,
    marginTop: 4,
  },
  evidenceCard: {
    backgroundColor: "#FFFFFF",
    borderRadius: 16,
    borderWidth: 1,
    borderColor: "#E9E5DC",
    overflow: "hidden",
    marginBottom: 16,
  },
  evidenceImage: {
    width: "100%",
    height: 220,
    backgroundColor: "#E9E5DC",
  },
  photoUnavailable: {
    width: "100%",
    height: 150,
    backgroundColor: "#ECE9E1",
    alignItems: "center",
    justifyContent: "center",
    padding: 15,
  },
  photoUnavailableText: {
    color: "#737772",
    fontSize: 13,
    textAlign: "center",
  },
  evidenceDetails: {
    padding: 16,
  },
  evidenceTitle: {
    color: "#0D1920",
    fontSize: 16,
    fontWeight: "800",
    marginBottom: 12,
  },
  detailLabel: {
    color: "#99845D",
    fontSize: 11,
    fontWeight: "800",
    marginTop: 11,
    marginBottom: 3,
  },
  detailValue: {
    color: "#0D1920",
    fontSize: 13,
    lineHeight: 19,
  },
  refreshButton: {
    minHeight: 47,
    borderWidth: 1,
    borderColor: "#C5A66D",
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 22,
  },
  refreshText: {
    color: "#0D1920",
    fontWeight: "700",
  },
  signOutButton: {
    minHeight: 47,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 10,
  },
  signOutText: {
    color: "#A34E45",
    fontWeight: "700",
  },
});
