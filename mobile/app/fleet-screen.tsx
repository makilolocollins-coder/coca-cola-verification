import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Image,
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
import DriverDashboard from "./driver-dashboard";
import { useTheme } from "../theme-context";
import {
  startTripLocationTracking,
  stopTripLocationTracking,
} from "./location-tracking";
import ManufacturerFleetDashboard from "./manufacturer-fleet-dashboard";

type Vehicle = {
  id: string;
  registration_number: string;
  vehicle_name: string | null;
  tracking_source: "smartphone" | "dedicated_tracker" | "both";
  active: boolean;
  verification_provider?: string | null;
  verification_status?: string | null;
  verification_environment?: string | null;
  verification_response_code?: string | null;
  verified_at?: string | null;
};

type Trip = {
  id: string;
  vehicle_id: string;
  origin: string | null;
  destination: string | null;
  trip_status: "assigned" | "in_progress" | "completed" | "cancelled";
  created_at: string;
};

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

type ConsumerReport = {
  id: string;
  barcode: string | null;
  product_name: string | null;
  brand: string | null;
  report_type: string;
  description: string;
  photo_path: string | null;
  status: string;
  created_at: string;
  photo_url: string | null;
};

type ProductAlert = {
  id: string;
  alert_type: string;
  barcode: string | null;
  brand: string;
  created_at: string;
  description: string | null;
  is_published: boolean;
  product_name: string | null;
  reviewed_at: string | null;
  reviewed_by: string | null;
  risk_level: string | null;
  source_user_id: string | null;
  status: string;
  title: string;
};

type TripAction = "in_progress" | "completed";

type ManufacturerBrand = {
  name: string | null;
  brandName: string | null;
};

const BRAND_LOGOS: Record<string, string> = {
  "coca-cola":
    "https://upload.wikimedia.org/wikipedia/commons/c/ce/Coca-Cola_logo.svg",
  dano:
    "https://images.seeklogo.com/logo-png/49/1/dano-milk-logo-png_seeklogo-492445.png",
  "golden penny":
    "https://cdn.brandfetch.io/idEudMyKF9/w/142/h/250/theme/dark/logo.png?c=1bxid64Mup7aczewSAYMX&t=1764816583310",
  "golden-penny":
    "https://cdn.brandfetch.io/idEudMyKF9/w/142/h/250/theme/dark/logo.png?c=1bxid64Mup7aczewSAYMX&t=1764816583310",
  indomie:
    "https://upload.wikimedia.org/wikipedia/commons/f/fb/Indomie_Logo.png",
  peak:
    "https://www.peakmilk.com.ng/wp-content/themes/peakmilk/assets/images/logo.png",
};

function getManufacturerLogo(name: string | null | undefined) {
  const key = (name || "").trim().toLowerCase();
  return BRAND_LOGOS[key] || null;
}

function formatDate(value: string | null | undefined) {
  if (!value) return "Date unavailable";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : date.toLocaleString();
}

function displayValue(value: string | null | undefined) {
  return value && value.trim() ? value : "Not provided";
}

function normaliseStatus(value: string | null | undefined) {
  return (value || "").trim().toLowerCase().replace(/[\s-]+/g, "_");
}

function getOutcomeLabel(value: string | null | undefined) {
  const status = normaliseStatus(value);
  if (!status) return "Not specified";

  return status
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function getBrandAliases(
  name: string | null | undefined,
  brandName: string | null | undefined
) {
  const values = [name, brandName].filter(Boolean) as string[];
  const normalised = values.map((value) => value.trim().toLowerCase());

  if (normalised.some((value) => value.includes("coca"))) {
    return ["Coca-Cola", "COCA-COLA", "coca cola"];
  }

  if (normalised.some((value) => value.includes("dano"))) {
    return ["DANO", "Dano", "dano"];
  }

  if (normalised.some((value) => value.includes("golden"))) {
    return [
      "Golden Penny",
      "GOLDEN-PENNY",
      "GOLDEN PENNY",
      "golden penny",
    ];
  }

  if (normalised.some((value) => value.includes("indomie"))) {
    return ["Indomie", "INDOMIE", "indomie"];
  }

  if (normalised.some((value) => value.includes("peak"))) {
    return ["Peak", "PEAK", "peak"];
  }

  return Array.from(new Set(values));
}

function StatCard({
  number,
  label,
  styles,
}: {
  number: number;
  label: string;
  styles: ReturnType<typeof createStyles>;
}) {
  return (
    <View style={styles.statCard}>
      <Text style={styles.statNumber}>{number}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );
}

type ManufacturerTab =
  | "overview"
  | "fleet"
  | "deliveries"
  | "intelligence"
  | "reports";

const MANUFACTURER_TABS: {
  key: ManufacturerTab;
  label: string;
  icon: string;
}[] = [
  { key: "overview", label: "Overview", icon: "⌂" },
  { key: "fleet", label: "Fleet", icon: "▣" },
  { key: "deliveries", label: "Deliveries", icon: "⇄" },
  { key: "intelligence", label: "Insights", icon: "◉" },
  { key: "reports", label: "Reports", icon: "▤" },
];

export default function FleetScreen() {
  const { colors } = useTheme();
  const styles = createStyles(colors);

  const { session, profile, signOut } = useAuth();
  const userId = session?.user?.id;
  const isManufacturer = profile?.role === "manufacturer";
  const isDriver = profile?.role === "driver";

  const [activeManufacturerTab, setActiveManufacturerTab] =
    useState<ManufacturerTab>("overview");

  const [manufacturerBrand, setManufacturerBrand] =
    useState<ManufacturerBrand | null>(null);

  const manufacturerName =
    manufacturerBrand?.brandName ||
    manufacturerBrand?.name ||
    profile?.full_name ||
    "Manufacturer";

  const manufacturerLogo = getManufacturerLogo(
    manufacturerBrand?.brandName || manufacturerBrand?.name
  );

  const [vehicles, setVehicles] = useState<Vehicle[]>([]);
  const [trips, setTrips] = useState<Trip[]>([]);
  const [scanRecords, setScanRecords] = useState<ScanRecord[]>([]);
  const [evidence, setEvidence] = useState<ScanEvidence[]>([]);
  const [consumerReports, setConsumerReports] = useState<ConsumerReport[]>([]);
  const [productAlerts, setProductAlerts] = useState<ProductAlert[]>([]);

  const [registration, setRegistration] = useState("");
  const [vehicleName, setVehicleName] = useState("");
  const [trackingSource, setTrackingSource] =
    useState<"smartphone" | "dedicated_tracker" | "both">("smartphone");

  const [selectedVehicle, setSelectedVehicle] = useState("");
  const [driverId, setDriverId] = useState("");
  const [origin, setOrigin] = useState("");
  const [destination, setDestination] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [updatingTripId, setUpdatingTripId] = useState<string | null>(null);
  const [updatingAlertId, setUpdatingAlertId] = useState<string | null>(null);

  const loadDashboard = useCallback(async () => {
    if (!userId || !profile) {
      setLoading(false);
      return;
    }

    setLoading(true);

    try {
      if (isManufacturer) {
        const { data: manufacturer, error: manufacturerError } =
          await supabase
            .from("manufacturers")
            .select("id, name, brand_name")
            .eq("auth_user_id", userId)
            .maybeSingle();

        if (manufacturerError) throw manufacturerError;

        if (!manufacturer?.id) {
          throw new Error(
            "No manufacturer record is linked to this account. Check the manufacturers.auth_user_id mapping."
          );
        }

        setManufacturerBrand({
          name: manufacturer.name || null,
          brandName: manufacturer.brand_name || null,
        });

        const aliases = getBrandAliases(
          manufacturer.name,
          manufacturer.brand_name
        );

        const [
          vehicleResult,
          scanResult,
          evidenceResult,
          reportResult,
          alertResult,
        ] = await Promise.all([
          supabase
            .from("verity_vehicles")
            .select(
              "id, registration_number, vehicle_name, tracking_source, active, verification_provider, verification_status, verification_environment, verification_response_code, verified_at"
            )
            .eq("manufacturer_id", userId)
            .order("created_at", { ascending: false }),

          supabase
            .from("bottle_scans")
            .select(
              "id, serial_number, scanned_at, scan_location, scan_channel, scan_result, environment, latitude, longitude, scan_place"
            )
            .eq("manufacturer_id", manufacturer.id)
            .order("scanned_at", { ascending: false })
            .limit(100),

          supabase
            .from("scan_evidence")
            .select(
              "id, barcode, photo_path, latitude, longitude, gps_accuracy, location_label, captured_at, created_at"
            )
            .order("created_at", { ascending: false })
            .limit(200),

          supabase
            .from("consumer_product_reports")
            .select(
              "id, barcode, product_name, brand, report_type, description, photo_path, status, created_at"
            )
            .in("brand", aliases)
            .order("created_at", { ascending: false })
            .limit(100),

          supabase
            .from("product_alerts")
            .select(
              "id, alert_type, barcode, brand, created_at, description, is_published, product_name, reviewed_at, reviewed_by, risk_level, source_user_id, status, title"
            )
            .in("brand", aliases)
            .order("created_at", { ascending: false })
            .limit(100),
        ]);

        if (vehicleResult.error) throw vehicleResult.error;
        if (scanResult.error) throw scanResult.error;
        if (evidenceResult.error) throw evidenceResult.error;
        if (reportResult.error) throw reportResult.error;
        if (alertResult.error) throw alertResult.error;

        setVehicles((vehicleResult.data || []) as Vehicle[]);
        setScanRecords((scanResult.data || []) as ScanRecord[]);
        setProductAlerts((alertResult.data || []) as ProductAlert[]);

        const { data: registeredProducts, error: productsError } =
          await supabase
            .from("bottle_registry")
            .select("barcode")
            .in("brand", aliases)
            .not("barcode", "is", null)
            .limit(10000);

        if (productsError) throw productsError;

        const brandBarcodes = new Set(
          (registeredProducts || [])
            .map((item) => item.barcode)
            .filter(Boolean)
        );

        const brandEvidence = (evidenceResult.data || []).filter((item) =>
          brandBarcodes.has(item.barcode)
        );

        const evidenceWithPhotos = await Promise.all(
          brandEvidence.map(async (record) => {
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

        const reportsWithPhotos = await Promise.all(
          (reportResult.data || []).map(async (record) => {
            let photoUrl: string | null = null;

            if (record.photo_path) {
              const { data, error } = await supabase.storage
                .from("verity-scan-photos")
                .createSignedUrl(record.photo_path, 3600);

              photoUrl = error ? null : data?.signedUrl || null;
            }

            return {
              ...record,
              photo_url: photoUrl,
            } as ConsumerReport;
          })
        );

        setConsumerReports(reportsWithPhotos);
      } else if (isDriver) {
        const { data, error } = await supabase
          .from("verity_delivery_trips")
          .select(
            "id, vehicle_id, origin, destination, trip_status, created_at"
          )
          .eq("driver_id", userId)
          .order("created_at", { ascending: false });

        if (error) throw error;

        const driverTrips = (data || []) as Trip[];
        setTrips(driverTrips);

        const vehicleIds = Array.from(
          new Set(driverTrips.map((trip) => trip.vehicle_id).filter(Boolean))
        );

        if (vehicleIds.length === 0) {
          setVehicles([]);
        } else {
          const { data: driverVehicles, error: vehicleError } = await supabase
            .from("verity_vehicles")
            .select(
              "id, registration_number, vehicle_name, tracking_source, active, verification_provider, verification_status, verified_at"
            )
            .in("id", vehicleIds);

          if (vehicleError) throw vehicleError;

          setVehicles((driverVehicles || []) as Vehicle[]);
        }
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

  const scanStats = useMemo(() => {
    const total = scanRecords.length;

    const simulation = scanRecords.filter(
      (record) =>
        normaliseStatus(record.environment) === "simulation"
    ).length;

    const live = scanRecords.filter(
      (record) => normaliseStatus(record.environment) === "live"
    ).length;

    return {
      total,
      simulation,
      live,
      other: total - simulation - live,
    };
  }, [scanRecords]);

  const reportStats = useMemo(() => {
    const total = consumerReports.length;

    const open = consumerReports.filter((report) =>
      ["submitted", "open", "pending", "under_review"].includes(
        normaliseStatus(report.status)
      )
    ).length;

    const resolved = consumerReports.filter((report) =>
      ["resolved", "closed", "completed"].includes(
        normaliseStatus(report.status)
      )
    ).length;

    return { total, open, resolved };
  }, [consumerReports]);

  const alertStats = useMemo(() => {
    const total = productAlerts.length;

    const open = productAlerts.filter(
      (alert) => normaliseStatus(alert.status) === "open"
    ).length;

    const reviewed = productAlerts.filter(
      (alert) =>
        Boolean(alert.reviewed_at) ||
        normaliseStatus(alert.status) === "reviewed"
    ).length;

    return { total, open, reviewed };
  }, [productAlerts]);

  const verifyDriverLicense = async (input: {
    idNumber: string;
    firstName: string;
    lastName: string;
  }) => {
    const { data, error } = await supabase.functions.invoke(
      "verify-driver-license",
      {
        body: input,
      }
    );

    if (error) {
      throw new Error(
        error.message || "Naija Ninja verification request failed."
      );
    }

    if (!data || data.success !== true) {
      throw new Error(
        data?.error ||
          data?.message ||
          "Naija Ninja could not complete verification."
      );
    }

    return data;
  };

  const registerVehicle = async () => {
    const plate = registration.trim().toUpperCase().replace(/\s+/g, "");

    if (!plate) {
      Alert.alert("Registration required", "Enter the vehicle registration number.");
      return;
    }

    if (!userId || !isManufacturer || saving) return;

    setSaving(true);

    try {
      const { data: result, error: registrationError } =
        await supabase.functions.invoke("register-vehicle", {
          body: {
            registration_number: plate,
            vehicle_label: vehicleName.trim(),
            tracking_source: trackingSource,
          },
        });

      if (registrationError) {
        throw new Error(
          registrationError.message || "Prembly vehicle verification failed."
        );
      }

      if (!result || result.success !== true || result.registered !== true) {
        throw new Error(
          result?.error || "Prembly could not verify this vehicle."
        );
      }

      setRegistration("");
      setVehicleName("");

      Alert.alert(
        "Vehicle added",
        `Prembly sandbox verification succeeded. Vehicle: ${
          result.vehicle?.make || "Unknown make"
        } ${result.vehicle?.model || ""}. This is sample test data, not live FRSC verification.`
      );

      await loadDashboard();
    } catch (error: unknown) {
      Alert.alert(
        "Vehicle check failed",
        error instanceof Error
          ? error.message
          : "Unable to verify and register this vehicle."
      );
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
      const { error } = await supabase.rpc("create_manufacturer_trip", {
        p_vehicle_id: selectedVehicle,
        p_driver_id: driverId.trim(),
        p_origin: origin.trim(),
        p_destination: destination.trim(),
      });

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
      Alert.alert(
        "Trip creation failed",
        error instanceof Error
          ? error.message
          : "Unable to create this delivery."
      );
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
        const tracking = await startTripLocationTracking(tripId);

        Alert.alert(
          "Delivery started",
          tracking.success
            ? "Your delivery is active and foreground GPS tracking has started."
            : `Your delivery is active, but GPS tracking could not start: ${tracking.message}`
        );
      } else {
        stopTripLocationTracking();

        Alert.alert(
          "Delivery completed",
          "Your delivery has been marked as completed. GPS tracking has stopped."
        );
      }

      await loadDashboard();
    } catch (error: unknown) {
      Alert.alert(
        "Delivery update failed",
        error instanceof Error
          ? error.message
          : "Unable to update this delivery."
      );
    } finally {
      setUpdatingTripId(null);
    }
  };

  const markAlertReviewed = async (alert: ProductAlert) => {
    if (!userId || updatingAlertId) return;

    if (
      alert.reviewed_at ||
      normaliseStatus(alert.status) === "reviewed"
    ) {
      Alert.alert(
        "Already reviewed",
        "This alert has already been marked as reviewed."
      );
      return;
    }

    Alert.alert(
      "Mark alert as reviewed?",
      "This records that your manufacturer team has reviewed this alert. It does not resolve or delete the underlying consumer report.",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Mark reviewed",
          onPress: async () => {
            setUpdatingAlertId(alert.id);

            try {
              const { error } = await supabase
                .from("product_alerts")
                .update({
                  status: "reviewed",
                  reviewed_at: new Date().toISOString(),
                  reviewed_by: userId,
                })
                .eq("id", alert.id);

              if (error) throw error;

              Alert.alert(
                "Alert reviewed",
                "The alert review status has been updated."
              );

              await loadDashboard();
            } catch (error: unknown) {
              Alert.alert(
                "Update failed",
                error instanceof Error
                  ? error.message
                  : "Unable to update this alert."
              );
            } finally {
              setUpdatingAlertId(null);
            }
          },
        },
      ]
    );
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
              Alert.alert(
                "Sign out failed",
                error instanceof Error
                  ? error.message
                  : "Please try again."
              );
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

  if (isDriver) {
    if (loading) {
      return (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.gold} />
          <Text style={[styles.muted, { marginTop: 14 }]}>
            Preparing your driver workspace...
          </Text>
        </View>
      );
    }

    return (
      <DriverDashboard
        fullName={profile.full_name}
        trips={trips}
        vehicles={vehicles}
        updatingTripId={updatingTripId}
        onUpdateTripStatus={updateTripStatus}
        onRefresh={loadDashboard}
        onSignOut={handleSignOut}
        onVerifyDriverLicense={verifyDriverLicense}
      />
    );
  }

  return (
    <View style={styles.page}>
      <ScrollView
        style={styles.dashboardScroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {loading ? (
          <ActivityIndicator
            size="large"
            color={colors.gold}
            style={{ marginTop: 35 }}
          />
        ) : isManufacturer ? (
          <>

            {activeManufacturerTab === "overview" && userId ? (
              <ManufacturerFleetDashboard
                manufacturerName={manufacturerName}
                logoUrl={manufacturerLogo}
                manufacturerId={userId}
                totalScans={scanStats.total}
                simulationScans={scanStats.simulation}
                liveScans={scanStats.live}
                otherScans={scanStats.other}
              />
            ) : null}

            {activeManufacturerTab === "intelligence" && (
              <View style={styles.dashboardSection}>
                <Text style={styles.sectionTitle}>
                  Recent brand scans
                </Text>

                {scanRecords.length === 0 ? (
                  <View style={styles.empty}>
                    <Text style={styles.muted}>
                      There are no scan records available for this brand.
                    </Text>
                  </View>
                ) : (
                  scanRecords.slice(0, 20).map((record) => (
                    <View key={record.id} style={styles.listCard}>
                      <Text style={styles.vehicleName}>
                        Serial: {displayValue(record.serial_number)}
                      </Text>

                      <Text style={styles.muted}>
                        Recorded outcome: {getOutcomeLabel(record.scan_result)}
                      </Text>

                      <Text style={styles.muted}>
                        Scan channel: {displayValue(record.scan_channel)}
                      </Text>

                      <Text style={styles.muted}>
                        Environment: {getOutcomeLabel(record.environment)}
                      </Text>

                      <Text style={styles.muted}>
                        Location: {displayValue(record.scan_place || record.scan_location)}
                      </Text>

                      {record.latitude !== null &&
                        record.longitude !== null && (
                          <Text style={styles.muted}>
                            Coordinates: {record.latitude}, {record.longitude}
                          </Text>
                        )}

                      <Text style={styles.recordDate}>
                        {formatDate(record.scanned_at)}
                      </Text>
                    </View>
                  ))
                )}
              </View>
            )}

            {activeManufacturerTab === "reports" && (
              <>
                <View style={styles.dashboardSection}>
                  <Text style={styles.sectionTitle}>
                    Consumer complaints and reports
                  </Text>

                  <Text style={styles.muted}>
                    Reports submitted by consumers for products associated with your brand.
                  </Text>

                  <View style={styles.statsGrid}>
                    <StatCard
                      number={reportStats.total}
                      label="Total reports"
                      styles={styles}
                    />

                    <StatCard
                      number={reportStats.open}
                      label="Open reports"
                      styles={styles}
                    />

                    <StatCard
                      number={reportStats.resolved}
                      label="Resolved reports"
                      styles={styles}
                    />
                  </View>

                  {consumerReports.length === 0 ? (
                    <View style={styles.empty}>
                      <Text style={styles.emptyTitle}>
                        No consumer reports yet
                      </Text>

                      <Text style={styles.muted}>
                        Consumer complaints and reports for your brand will appear here when submitted.
                      </Text>
                    </View>
                  ) : (
                    consumerReports.map((report) => (
                      <View key={report.id} style={styles.reportCard}>
                        <Text style={styles.vehicleName}>
                          {getOutcomeLabel(report.report_type)}
                        </Text>

                        <Text style={styles.reportStatus}>
                          {getOutcomeLabel(report.status)}
                        </Text>

                        <Text style={styles.detailLabel}>Product</Text>
                        <Text style={styles.detailValue}>
                          {displayValue(report.product_name)}
                        </Text>

                        <Text style={styles.detailLabel}>Barcode</Text>
                        <Text style={styles.detailValue}>
                          {displayValue(report.barcode)}
                        </Text>

                        <Text style={styles.detailLabel}>
                          Consumer description
                        </Text>
                        <Text style={styles.detailValue}>
                          {report.description}
                        </Text>

                        {report.photo_path ? (
                          <>
                            <Text style={styles.detailLabel}>
                              Attached photograph
                            </Text>

                            {report.photo_url ? (
                              <Image
                                source={{ uri: report.photo_url }}
                                style={styles.reportImage}
                                resizeMode="cover"
                              />
                            ) : (
                              <View style={styles.photoUnavailable}>
                                <Text style={styles.photoUnavailableText}>
                                  Report photograph could not be loaded
                                </Text>
                              </View>
                            )}
                          </>
                        ) : (
                          <Text style={styles.muted}>
                            No photograph attached to this report.
                          </Text>
                        )}

                        <Text style={styles.recordDate}>
                          Submitted: {formatDate(report.created_at)}
                        </Text>
                      </View>
                    ))
                  )}
                </View>

                <View style={styles.dashboardSection}>
                  <Text style={styles.sectionTitle}>Product alerts</Text>

                  <Text style={styles.muted}>
                    Reviewing an alert records that your team has seen it. It does not automatically resolve the underlying issue.
                  </Text>

                  <View style={styles.statsGrid}>
                    <StatCard
                      number={alertStats.total}
                      label="Total alerts"
                      styles={styles}
                    />

                    <StatCard
                      number={alertStats.open}
                      label="Open alerts"
                      styles={styles}
                    />

                    <StatCard
                      number={alertStats.reviewed}
                      label="Reviewed alerts"
                      styles={styles}
                    />
                  </View>

                  {productAlerts.length === 0 ? (
                    <View style={styles.empty}>
                      <Text style={styles.emptyTitle}>
                        No product alerts yet
                      </Text>

                      <Text style={styles.muted}>
                        Alerts associated with your brand will appear here when they are created.
                      </Text>
                    </View>
                  ) : (
                    productAlerts.map((alert) => {
                      const alreadyReviewed =
                        Boolean(alert.reviewed_at) ||
                        normaliseStatus(alert.status) === "reviewed";

                      return (
                        <View key={alert.id} style={styles.alertCard}>
                          <Text style={styles.vehicleName}>
                            {alert.title}
                          </Text>

                          <Text style={styles.alertStatus}>
                            {getOutcomeLabel(alert.status)}
                          </Text>

                          <Text style={styles.detailLabel}>Product</Text>
                          <Text style={styles.detailValue}>
                            {displayValue(alert.product_name)}
                          </Text>

                          <Text style={styles.detailLabel}>Barcode</Text>
                          <Text style={styles.detailValue}>
                            {displayValue(alert.barcode)}
                          </Text>

                          <Text style={styles.detailLabel}>Alert type</Text>
                          <Text style={styles.detailValue}>
                            {getOutcomeLabel(alert.alert_type)}
                          </Text>

                          <Text style={styles.detailLabel}>Risk level</Text>
                          <Text style={styles.detailValue}>
                            {getOutcomeLabel(alert.risk_level)}
                          </Text>

                          {alert.description ? (
                            <>
                              <Text style={styles.detailLabel}>
                                Description
                              </Text>

                              <Text style={styles.detailValue}>
                                {alert.description}
                              </Text>
                            </>
                          ) : null}

                          <Text style={styles.recordDate}>
                            Created: {formatDate(alert.created_at)}
                          </Text>

                          {alert.reviewed_at ? (
                            <Text style={styles.recordDate}>
                              Reviewed: {formatDate(alert.reviewed_at)}
                            </Text>
                          ) : null}

                          {alreadyReviewed ? (
                            <View style={styles.reviewedIndicator}>
                              <Text style={styles.reviewedText}>
                                REVIEWED
                              </Text>
                            </View>
                          ) : (
                            <TouchableOpacity
                              style={[
                                styles.button,
                                updatingAlertId === alert.id &&
                                  styles.buttonDisabled,
                              ]}
                              disabled={updatingAlertId !== null}
                              onPress={() => markAlertReviewed(alert)}
                            >
                              <Text style={styles.buttonText}>
                                {updatingAlertId === alert.id
                                  ? "Updating..."
                                  : "Mark as reviewed"}
                              </Text>
                            </TouchableOpacity>
                          )}
                        </View>
                      );
                    })
                  )}
                </View>

                <View style={styles.evidenceSection}>
                  <Text style={styles.sectionTitle}>
                    Consumer location evidence
                  </Text>

                  <Text style={styles.muted}>
                    Photographs and location information submitted by consumers for products registered to your brand.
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
                        Consumer-submitted photographs and location records will appear here when they are available for your brand.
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

                          <Text style={styles.detailLabel}>Captured</Text>
                          <Text style={styles.detailValue}>
                            {formatDate(item.captured_at)}
                          </Text>
                        </View>
                      </View>
                    ))
                  )}
                </View>
              </>
            )}

            {activeManufacturerTab === "fleet" && (
              <>
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>Register a vehicle</Text>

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
                    placeholderTextColor={colors.placeholder}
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
                    placeholderTextColor={colors.placeholder}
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
                          trackingSource === value && styles.choiceTextActive,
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

                      <Text style={styles.muted}>
                        NIID check: {vehicle.verification_status === "INSURANCE_RECORD_FOUND"
                          ? "Insurance record found"
                          : "Not checked"}
                      </Text>
                      {vehicle.verification_provider ? (
                        <Text style={styles.muted}>
                          Provider: {vehicle.verification_provider.replace(/_/g, " ")}
                        </Text>
                      ) : null}

                      <Text style={styles.status}>
                        {vehicle.active ? "ACTIVE" : "INACTIVE"}
                      </Text>
                    </View>
                  ))
                )}
              </>
            )}

            {activeManufacturerTab === "deliveries" && (
              <View style={styles.card}>
                <Text style={styles.cardTitle}>
                  Create delivery trip
                </Text>

                <Text style={styles.muted}>
                  Assign a registered vehicle to a driver.
                </Text>

                <Text style={styles.label}>Select vehicle</Text>

                {vehicles.filter((vehicle) => vehicle.active).length === 0 ? (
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
                  placeholderTextColor={colors.placeholder}
                  autoCapitalize="none"
                  editable={!saving}
                />

                <Text style={styles.label}>Delivery origin</Text>

                <TextInput
                  style={styles.input}
                  value={origin}
                  onChangeText={setOrigin}
                  placeholder="e.g. Lagos warehouse"
                  placeholderTextColor={colors.placeholder}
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
                  placeholderTextColor={colors.placeholder}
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
                    vehicles.filter((vehicle) => vehicle.active).length === 0
                  }
                >
                  <Text style={styles.buttonText}>
                    {saving ? "Creating trip..." : "Assign delivery"}
                  </Text>
                </TouchableOpacity>
              </View>
            )}
          </>
        ) : (
          <DriverDashboard
            fullName={profile.full_name}
            trips={trips}
            vehicles={vehicles}
            updatingTripId={updatingTripId}
            onUpdateTripStatus={updateTripStatus}
            onVerifyDriverLicense={verifyDriverLicense}
          />
        )}

        <TouchableOpacity
          style={styles.refreshButton}
          onPress={loadDashboard}
          disabled={
            loading ||
            saving ||
            updatingTripId !== null
          }
        >
          <Text style={styles.refreshText}>
            {loading ? "Refreshing..." : "Refresh dashboard"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.signOutButton}
          onPress={handleSignOut}
        >
          <Text style={styles.signOutText}>Sign out</Text>
        </TouchableOpacity>
      </ScrollView>

      {!loading && isManufacturer ? (
        <View style={styles.bottomTabBar}>
          {MANUFACTURER_TABS.map((tab) => {
            const isActive = activeManufacturerTab === tab.key;

            return (
              <TouchableOpacity
                key={tab.key}
                style={[
                  styles.bottomTabButton,
                  isActive && styles.bottomTabButtonActive,
                ]}
                onPress={() => setActiveManufacturerTab(tab.key)}
                activeOpacity={0.75}
              >
                <Text
                  style={[
                    styles.bottomTabIcon,
                    isActive && styles.bottomTabTextActive,
                  ]}
                >
                  {tab.icon}
                </Text>

                <Text
                  numberOfLines={1}
                  style={[
                    styles.bottomTabLabel,
                    isActive && styles.bottomTabTextActive,
                  ]}
                >
                  {tab.label}
                </Text>
              </TouchableOpacity>
            );
          })}
        </View>
      ) : null}
    </View>
  );
}

function createStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
    page: {
      flex: 1,
      backgroundColor: colors.bg,
    },
    content: {
      padding: 22,
      paddingBottom: 45,
    },
    dashboardScroll: {
      flex: 1,
    },
    bottomTabBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-around",
      minHeight: 68,
      paddingHorizontal: 4,
      paddingTop: 7,
      paddingBottom: 8,
      backgroundColor: colors.card,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    bottomTabButton: {
      flex: 1,
      minWidth: 0,
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 5,
      marginHorizontal: 1,
      borderRadius: 10,
    },
    bottomTabButtonActive: {
      backgroundColor: colors.surface,
    },
    bottomTabIcon: {
      color: colors.muted,
      fontSize: 19,
      fontWeight: "700",
      marginBottom: 3,
    },
    bottomTabLabel: {
      color: colors.muted,
      fontSize: 9,
      fontWeight: "700",
    },
    bottomTabTextActive: {
      color: colors.gold,
    },
    center: {
      flex: 1,
      backgroundColor: colors.bg,
      justifyContent: "center",
      padding: 25,
    },
    eyebrow: {
      color: colors.gold,
      fontSize: 10,
      fontWeight: "800",
      letterSpacing: 1.5,
      marginBottom: 12,
    },
    title: {
      color: colors.text,
      fontSize: 25,
      fontWeight: "800",
      marginBottom: 8,
    },
    muted: {
      color: colors.muted,
      fontSize: 13,
      lineHeight: 20,
    },
    card: {
      backgroundColor: colors.card,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 18,
      marginTop: 23,
      marginBottom: 25,
    },
    cardTitle: {
      color: colors.text,
      fontSize: 19,
      fontWeight: "800",
      marginBottom: 8,
    },
    label: {
      color: colors.text,
      fontSize: 12,
      fontWeight: "700",
      marginTop: 17,
      marginBottom: 7,
    },
    input: {
      minHeight: 49,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      paddingHorizontal: 13,
      color: colors.text,
      backgroundColor: colors.input,
    },
    choice: {
      padding: 13,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 8,
    },
    choiceActive: {
      borderColor: colors.gold,
      backgroundColor: colors.surface,
    },
    choiceText: {
      color: colors.muted,
      fontSize: 13,
    },
    choiceTextActive: {
      color: colors.text,
      fontWeight: "700",
    },
    button: {
      minHeight: 51,
      backgroundColor: colors.navy,
      borderRadius: 13,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 20,
      paddingHorizontal: 12,
    },
    buttonDisabled: {
      opacity: 0.55,
    },
    buttonText: {
      color: colors.white,
      fontWeight: "800",
      fontSize: 14,
    },
    sectionTitle: {
      color: colors.text,
      fontSize: 18,
      fontWeight: "800",
      marginBottom: 12,
    },
    empty: {
      padding: 20,
      borderRadius: 15,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      marginTop: 14,
    },
    emptyTitle: {
      color: colors.text,
      fontSize: 15,
      fontWeight: "800",
      marginBottom: 7,
    },
    listCard: {
      padding: 16,
      borderRadius: 15,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 11,
    },
    vehicleName: {
      color: colors.text,
      fontSize: 15,
      fontWeight: "800",
      marginBottom: 7,
    },
    status: {
      color: colors.gold,
      fontSize: 11,
      fontWeight: "800",
      marginTop: 9,
    },
    dashboardSection: {
      marginTop: 23,
      marginBottom: 8,
    },
    statsGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "space-between",
      marginTop: 13,
    },
    statCard: {
      width: "48%",
      minHeight: 91,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 15,
      padding: 15,
      marginBottom: 10,
    },
    statNumber: {
      color: colors.text,
      fontSize: 27,
      fontWeight: "900",
    },
    statLabel: {
      color: colors.muted,
      fontSize: 11,
      lineHeight: 16,
      marginTop: 5,
    },
    recordDate: {
      color: colors.gold,
      fontSize: 11,
      marginTop: 12,
    },
    reportCard: {
      backgroundColor: colors.card,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
      marginTop: 12,
    },
    reportStatus: {
      color: colors.gold,
      fontSize: 11,
      fontWeight: "800",
      marginBottom: 8,
    },
    reportImage: {
      width: "100%",
      height: 200,
      borderRadius: 12,
      marginTop: 8,
      backgroundColor: colors.surface,
    },
    alertCard: {
      backgroundColor: colors.card,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
      marginTop: 12,
    },
    alertStatus: {
      color: colors.gold,
      fontSize: 11,
      fontWeight: "800",
      marginBottom: 8,
    },
    reviewedIndicator: {
      alignSelf: "flex-start",
      borderWidth: 1,
      borderColor: colors.gold,
      borderRadius: 9,
      paddingHorizontal: 12,
      paddingVertical: 8,
      marginTop: 14,
    },
    reviewedText: {
      color: colors.text,
      fontSize: 11,
      fontWeight: "800",
    },
    evidenceSection: {
      marginTop: 25,
      marginBottom: 10,
    },
    evidenceCount: {
      backgroundColor: colors.navy,
      borderRadius: 15,
      padding: 18,
      marginTop: 16,
      marginBottom: 14,
    },
    evidenceCountNumber: {
      color: colors.goldLight,
      fontSize: 30,
      fontWeight: "900",
    },
    evidenceCountLabel: {
      color: colors.white,
      fontSize: 12,
      marginTop: 4,
    },
    evidenceCard: {
      backgroundColor: colors.card,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      overflow: "hidden",
      marginBottom: 16,
    },
    evidenceImage: {
      width: "100%",
      height: 220,
      backgroundColor: colors.surface,
    },
    photoUnavailable: {
      width: "100%",
      height: 150,
      backgroundColor: colors.surface,
      alignItems: "center",
      justifyContent: "center",
      padding: 15,
    },
    photoUnavailableText: {
      color: colors.muted,
      fontSize: 13,
      textAlign: "center",
    },
    evidenceDetails: {
      padding: 16,
    },
    evidenceTitle: {
      color: colors.text,
      fontSize: 16,
      fontWeight: "800",
      marginBottom: 12,
    },
    detailLabel: {
      color: colors.gold,
      fontSize: 11,
      fontWeight: "800",
      marginTop: 11,
      marginBottom: 3,
    },
    detailValue: {
      color: colors.text,
      fontSize: 13,
      lineHeight: 19,
    },
    refreshButton: {
      minHeight: 47,
      borderWidth: 1,
      borderColor: colors.gold,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 22,
    },
    refreshText: {
      color: colors.text,
      fontWeight: "700",
    },
    signOutButton: {
      minHeight: 47,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 10,
    },
    signOutText: {
      color: colors.red,
      fontWeight: "700",
    },
  });
}


        "The delivery has been securely assigned to the driver."
      );

      await loadDashboard();
    } catch (error: unknown) {
      Alert.alert(
        "Trip creation failed",
        error instanceof Error
          ? error.message
          : "Unable to create this delivery."
      );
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
        const tracking = await startTripLocationTracking(tripId);

        Alert.alert(
          "Delivery started",
          tracking.success
            ? "Your delivery is active and foreground GPS tracking has started."
            : `Your delivery is active, but GPS tracking could not start: ${tracking.message}`
        );
      } else {
        stopTripLocationTracking();

        Alert.alert(
          "Delivery completed",
          "Your delivery has been marked as completed. GPS tracking has stopped."
        );
      }

      await loadDashboard();
    } catch (error: unknown) {
      Alert.alert(
        "Delivery update failed",
        error instanceof Error
          ? error.message
          : "Unable to update this delivery."
      );
    } finally {
      setUpdatingTripId(null);
    }
  };

  const markAlertReviewed = async (alert: ProductAlert) => {
    if (!userId || updatingAlertId) return;

    if (
      alert.reviewed_at ||
      normaliseStatus(alert.status) === "reviewed"
    ) {
      Alert.alert(
        "Already reviewed",
        "This alert has already been marked as reviewed."
      );
      return;
    }

    Alert.alert(
      "Mark alert as reviewed?",
      "This records that your manufacturer team has reviewed this alert. It does not resolve or delete the underlying consumer report.",
      [
        {
          text: "Cancel",
          style: "cancel",
        },
        {
          text: "Mark reviewed",
          onPress: async () => {
            setUpdatingAlertId(alert.id);

            try {
              const { error } = await supabase
                .from("product_alerts")
                .update({
                  status: "reviewed",
                  reviewed_at: new Date().toISOString(),
                  reviewed_by: userId,
                })
                .eq("id", alert.id);

              if (error) throw error;

              Alert.alert(
                "Alert reviewed",
                "The alert review status has been updated."
              );

              await loadDashboard();
            } catch (error: unknown) {
              Alert.alert(
                "Update failed",
                error instanceof Error
                  ? error.message
                  : "Unable to update this alert."
              );
            } finally {
              setUpdatingAlertId(null);
            }
          },
        },
      ]
    );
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
              Alert.alert(
                "Sign out failed",
                error instanceof Error
                  ? error.message
                  : "Please try again."
              );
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

  if (isDriver) {
    if (loading) {
      return (
        <View style={styles.center}>
          <ActivityIndicator size="large" color={colors.gold} />
          <Text style={[styles.muted, { marginTop: 14 }]}>
            Preparing your driver workspace...
          </Text>
        </View>
      );
    }

    return (
      <DriverDashboard
        fullName={profile.full_name}
        trips={trips}
        vehicles={vehicles}
        updatingTripId={updatingTripId}
        onUpdateTripStatus={updateTripStatus}
        onRefresh={loadDashboard}
        onSignOut={handleSignOut}
        onVerifyDriverLicense={verifyDriverLicense}
      />
    );
  }

  return (
    <View style={styles.page}>
      <ScrollView
        style={styles.dashboardScroll}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {loading ? (
          <ActivityIndicator
            size="large"
            color={colors.gold}
            style={{ marginTop: 35 }}
          />
        ) : isManufacturer ? (
          <>
            {activeManufacturerTab === "overview" && userId ? (
              <ManufacturerFleetDashboard
                manufacturerName={manufacturerName}
                logoUrl={manufacturerLogo}
                manufacturerId={userId}
                totalScans={scanStats.total}
                simulationScans={scanStats.simulation}
                liveScans={scanStats.live}
                otherScans={scanStats.other}
              />
            ) : null}

            {activeManufacturerTab === "intelligence" && (
              <View style={styles.dashboardSection}>
                <Text style={styles.sectionTitle}>
                  Recent brand scans
                </Text>

                {scanRecords.length === 0 ? (
                  <View style={styles.empty}>
                    <Text style={styles.muted}>
                      There are no scan records available for this brand.
                    </Text>
                  </View>
                ) : (
                  scanRecords.slice(0, 20).map((record) => (
                    <View key={record.id} style={styles.listCard}>
                      <Text style={styles.vehicleName}>
                        Serial: {displayValue(record.serial_number)}
                      </Text>

                      <Text style={styles.muted}>
                        Recorded outcome: {getOutcomeLabel(record.scan_result)}
                      </Text>

                      <Text style={styles.muted}>
                        Scan channel: {displayValue(record.scan_channel)}
                      </Text>

                      <Text style={styles.muted}>
                        Environment: {getOutcomeLabel(record.environment)}
                      </Text>

                      <Text style={styles.muted}>
                        Location: {displayValue(record.scan_place || record.scan_location)}
                      </Text>

                      {record.latitude !== null &&
                        record.longitude !== null && (
                          <Text style={styles.muted}>
                            Coordinates: {record.latitude}, {record.longitude}
                          </Text>
                        )}

                      <Text style={styles.recordDate}>
                        {formatDate(record.scanned_at)}
                      </Text>
                    </View>
                  ))
                )}
              </View>
            )}

            {activeManufacturerTab === "reports" && (
              <>
                <View style={styles.dashboardSection}>
                  <Text style={styles.sectionTitle}>
                    Consumer complaints and reports
                  </Text>

                  <Text style={styles.muted}>
                    Reports submitted by consumers for products associated with your brand.
                  </Text>

                  <View style={styles.statsGrid}>
                    <StatCard
                      number={reportStats.total}
                      label="Total reports"
                      styles={styles}
                    />

                    <StatCard
                      number={reportStats.open}
                      label="Open reports"
                      styles={styles}
                    />

                    <StatCard
                      number={reportStats.resolved}
                      label="Resolved reports"
                      styles={styles}
                    />
                  </View>

                  {consumerReports.length === 0 ? (
                    <View style={styles.empty}>
                      <Text style={styles.emptyTitle}>
                        No consumer reports yet
                      </Text>

                      <Text style={styles.muted}>
                        Consumer complaints and reports for your brand will appear here when submitted.
                      </Text>
                    </View>
                  ) : (
                    consumerReports.map((report) => (
                      <View key={report.id} style={styles.reportCard}>
                        <Text style={styles.vehicleName}>
                          {getOutcomeLabel(report.report_type)}
                        </Text>

                        <Text style={styles.reportStatus}>
                          {getOutcomeLabel(report.status)}
                        </Text>

                        <Text style={styles.detailLabel}>Product</Text>
                        <Text style={styles.detailValue}>
                          {displayValue(report.product_name)}
                        </Text>

                        <Text style={styles.detailLabel}>Barcode</Text>
                        <Text style={styles.detailValue}>
                          {displayValue(report.barcode)}
                        </Text>

                        <Text style={styles.detailLabel}>
                          Consumer description
                        </Text>
                        <Text style={styles.detailValue}>
                          {report.description}
                        </Text>

                        {report.photo_path ? (
                          <>
                            <Text style={styles.detailLabel}>
                              Attached photograph
                            </Text>

                            {report.photo_url ? (
                              <Image
                                source={{ uri: report.photo_url }}
                                style={styles.reportImage}
                                resizeMode="cover"
                              />
                            ) : (
                              <View style={styles.photoUnavailable}>
                                <Text style={styles.photoUnavailableText}>
                                  Report photograph could not be loaded
                                </Text>
                              </View>
                            )}
                          </>
                        ) : (
                          <Text style={styles.muted}>
                            No photograph attached to this report.
                          </Text>
                        )}

                        <Text style={styles.recordDate}>
                          Submitted: {formatDate(report.created_at)}
                        </Text>
                      </View>
                    ))
                  )}
                </View>

                <View style={styles.dashboardSection}>
                  <Text style={styles.sectionTitle}>Product alerts</Text>

                  <Text style={styles.muted}>
                    Reviewing an alert records that your team has seen it. It does not automatically resolve the underlying issue.
                  </Text>

                  <View style={styles.statsGrid}>
                    <StatCard
                      number={alertStats.total}
                      label="Total alerts"
                      styles={styles}
                    />

                    <StatCard
                      number={alertStats.open}
                      label="Open alerts"
                      styles={styles}
                    />

                    <StatCard
                      number={alertStats.reviewed}
                      label="Reviewed alerts"
                      styles={styles}
                    />
                  </View>

                  {productAlerts.length === 0 ? (
                    <View style={styles.empty}>
                      <Text style={styles.emptyTitle}>
                        No product alerts yet
                      </Text>

                      <Text style={styles.muted}>
                        Alerts associated with your brand will appear here when they are created.
                      </Text>
                    </View>
                  ) : (
                    productAlerts.map((alert) => {
                      const alreadyReviewed =
                        Boolean(alert.reviewed_at) ||
                        normaliseStatus(alert.status) === "reviewed";

                      return (
                        <View key={alert.id} style={styles.alertCard}>
                          <Text style={styles.vehicleName}>
                            {alert.title}
                          </Text>

                          <Text style={styles.alertStatus}>
                            {getOutcomeLabel(alert.status)}
                          </Text>

                          <Text style={styles.detailLabel}>Product</Text>
                          <Text style={styles.detailValue}>
                            {displayValue(alert.product_name)}
                          </Text>

                          <Text style={styles.detailLabel}>Barcode</Text>
                          <Text style={styles.detailValue}>
                            {displayValue(alert.barcode)}
                          </Text>

                          <Text style={styles.detailLabel}>Alert type</Text>
                          <Text style={styles.detailValue}>
                            {getOutcomeLabel(alert.alert_type)}
                          </Text>

                          <Text style={styles.detailLabel}>Risk level</Text>
                          <Text style={styles.detailValue}>
                            {getOutcomeLabel(alert.risk_level)}
                          </Text>

                          {alert.description ? (
                            <>
                              <Text style={styles.detailLabel}>
                                Description
                              </Text>

                              <Text style={styles.detailValue}>
                                {alert.description}
                              </Text>
                            </>
                          ) : null}

                          <Text style={styles.recordDate}>
                            Created: {formatDate(alert.created_at)}
                          </Text>

                          {alert.reviewed_at ? (
                            <Text style={styles.recordDate}>
                              Reviewed: {formatDate(alert.reviewed_at)}
                            </Text>
                          ) : null}

                          {alreadyReviewed ? (
                            <View style={styles.reviewedIndicator}>
                              <Text style={styles.reviewedText}>
                                REVIEWED
                              </Text>
                            </View>
                          ) : (
                            <TouchableOpacity
                              style={[
                                styles.button,
                                updatingAlertId === alert.id &&
                                  styles.buttonDisabled,
                              ]}
                              disabled={updatingAlertId !== null}
                              onPress={() => markAlertReviewed(alert)}
                            >
                              <Text style={styles.buttonText}>
                                {updatingAlertId === alert.id
                                  ? "Updating..."
                                  : "Mark as reviewed"}
                              </Text>
                            </TouchableOpacity>
                          )}
                        </View>
                      );
                    })
                  )}
                </View>

                <View style={styles.evidenceSection}>
                  <Text style={styles.sectionTitle}>
                    Consumer location evidence
                  </Text>

                  <Text style={styles.muted}>
                    Photographs and location information submitted by consumers for products registered to your brand.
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
                        Consumer-submitted photographs and location records will appear here when they are available for your brand.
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

                          <Text style={styles.detailLabel}>Captured</Text>
                          <Text style={styles.detailValue}>
                            {formatDate(item.captured_at)}
                          </Text>
                        </View>
                      </View>
                    ))
                  )}
                </View>
              </>
            )}

            {activeManufacturerTab === "fleet" && (
              <>
                <View style={styles.card}>
                  <Text style={styles.cardTitle}>Register a vehicle</Text>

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
                    placeholderTextColor={colors.placeholder}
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
                    placeholderTextColor={colors.placeholder}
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
                    trackingSource === value && styles.choiceTextActive,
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

                <Text style={styles.muted}>
                  NIID check: {vehicle.verification_status === "INSURANCE_RECORD_FOUND"
                    ? "Insurance record found"
                    : "Not checked"}
                </Text>
                {vehicle.verification_provider ? (
                  <Text style={styles.muted}>
                    Provider: {vehicle.verification_provider.replace(/_/g, " ")}
                  </Text>
                ) : null}

                <Text style={styles.status}>
                  {vehicle.active ? "ACTIVE" : "INACTIVE"}
                </Text>
              </View>
            ))
          )}
        </>
      )}

      {activeManufacturerTab === "deliveries" && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>
            Create delivery trip
          </Text>

          <Text style={styles.muted}>
            Assign a registered vehicle to a driver.
          </Text>

          <Text style={styles.label}>Select vehicle</Text>

          {vehicles.filter((vehicle) => vehicle.active).length === 0 ? (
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
            placeholderTextColor={colors.placeholder}
            autoCapitalize="none"
            editable={!saving}
          />

          <Text style={styles.label}>Delivery origin</Text>

          <TextInput
            style={styles.input}
            value={origin}
            onChangeText={setOrigin}
            placeholder="e.g. Lagos warehouse"
            placeholderTextColor={colors.placeholder}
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
            placeholderTextColor={colors.placeholder}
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
              vehicles.filter((vehicle) => vehicle.active).length === 0
            }
          >
            <Text style={styles.buttonText}>
              {saving ? "Creating trip..." : "Assign delivery"}
            </Text>
          </TouchableOpacity>
        </View>
      )}
    </>
  ) : (
    <DriverDashboard
      fullName={profile.full_name}
      trips={trips}
      vehicles={vehicles}
      updatingTripId={updatingTripId}
      onUpdateTripStatus={updateTripStatus}
      onVerifyDriverLicense={verifyDriverLicense}
    />
  )}

  <TouchableOpacity
    style={styles.refreshButton}
    onPress={loadDashboard}
    disabled={
      loading ||
      saving ||
      updatingTripId !== null
    }
  >
    <Text style={styles.refreshText}>
      {loading ? "Refreshing..." : "Refresh dashboard"}
    </Text>
  </TouchableOpacity>

  <TouchableOpacity
    style={styles.signOutButton}
    onPress={handleSignOut}
  >
    <Text style={styles.signOutText}>Sign out</Text>
  </TouchableOpacity>
</ScrollView>

{!loading && isManufacturer ? (
  <View style={styles.bottomTabBar}>
    {MANUFACTURER_TABS.map((tab) => {
      const isActive = activeManufacturerTab === tab.key;

      return (
        <TouchableOpacity
          key={tab.key}
          style={[
            styles.bottomTabButton,
            isActive && styles.bottomTabButtonActive,
          ]}
          onPress={() => setActiveManufacturerTab(tab.key)}
          activeOpacity={0.75}
        >
          <Text
            style={[
              styles.bottomTabIcon,
              isActive && styles.bottomTabTextActive,
            ]}
          >
            {tab.icon}
          </Text>

          <Text
            numberOfLines={1}
            style={[
              styles.bottomTabLabel,
              isActive && styles.bottomTabTextActive,
            ]}
          >
            {tab.label}
          </Text>
        </TouchableOpacity>
      );
    })}
  </View>
) : null}
</View>
);
}

function createStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
    page: {
      flex: 1,
      backgroundColor: colors.bg,
    },
    content: {
      padding: 22,
      paddingBottom: 45,
    },
    dashboardScroll: {
      flex: 1,
    },
    bottomTabBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-around",
      minHeight: 68,
      paddingHorizontal: 4,
      paddingTop: 7,
      paddingBottom: 8,
      backgroundColor: colors.card,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    bottomTabButton: {
      flex: 1,
      minWidth: 0,
      alignItems: "center",
      justifyContent: "center",
      paddingVertical: 5,
      marginHorizontal: 1,
      borderRadius: 10,
    },
    bottomTabButtonActive: {
      backgroundColor: colors.surface,
    },
    bottomTabIcon: {
      color: colors.muted,
      fontSize: 19,
      fontWeight: "700",
      marginBottom: 3,
    },
    bottomTabLabel: {
      color: colors.muted,
      fontSize: 9,
      fontWeight: "700",
    },
    bottomTabTextActive: {
      color: colors.gold,
    },
    center: {
      flex: 1,
      backgroundColor: colors.bg,
      justifyContent: "center",
      padding: 25,
    },
    eyebrow: {
      color: colors.gold,
      fontSize: 10,
      fontWeight: "800",
      letterSpacing: 1.5,
      marginBottom: 12,
    },
    title: {
      color: colors.text,
      fontSize: 25,
      fontWeight: "800",
      marginBottom: 8,
    },
    muted: {
      color: colors.muted,
      fontSize: 13,
      lineHeight: 20,
    },
    card: {
      backgroundColor: colors.card,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 18,
      marginTop: 23,
      marginBottom: 25,
    },
    cardTitle: {
      color: colors.text,
      fontSize: 19,
      fontWeight: "800",
      marginBottom: 8,
    },
    label: {
      color: colors.text,
      fontSize: 12,
      fontWeight: "700",
      marginTop: 17,
      marginBottom: 7,
    },
    input: {
      minHeight: 49,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      paddingHorizontal: 13,
      color: colors.text,
      backgroundColor: colors.input,
    },
    choice: {
      padding: 13,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 8,
    },
    choiceActive: {
      borderColor: colors.gold,
      backgroundColor: colors.surface,
    },
    choiceText: {
      color: colors.muted,
      fontSize: 13,
    },
    choiceTextActive: {
      color: colors.text,
      fontWeight: "700",
    },
    button: {
      minHeight: 51,
      backgroundColor: colors.navy,
      borderRadius: 13,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 20,
      paddingHorizontal: 12,
    },
    buttonDisabled: {
      opacity: 0.55,
    },
    buttonText: {
      color: colors.white,
      fontWeight: "800",
      fontSize: 14,
    },
    sectionTitle: {
      color: colors.text,
      fontSize: 18,
      fontWeight: "800",
      marginBottom: 12,
    },
    empty: {
      padding: 20,
      borderRadius: 15,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      marginTop: 14,
    },
    emptyTitle: {
      color: colors.text,
      fontSize: 15,
      fontWeight: "800",
      marginBottom: 7,
    },
    listCard: {
      padding: 16,
      borderRadius: 15,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 11,
    },
    vehicleName: {
      color: colors.text,
      fontSize: 15,
      fontWeight: "800",
      marginBottom: 7,
    },
    status: {
      color: colors.gold,
      fontSize: 11,
      fontWeight: "800",
      marginTop: 9,
    },
    dashboardSection: {
      marginTop: 23,
      marginBottom: 8,
    },
    statsGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "space-between",
      marginTop: 13,
    },
    statCard: {
      width: "48%",
      minHeight: 91,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 15,
      padding: 15,
      marginBottom: 10,
    },
    statNumber: {
      color: colors.text,
      fontSize: 27,
      fontWeight: "900",
    },
    statLabel: {
      color: colors.muted,
      fontSize: 11,
      lineHeight: 16,
      marginTop: 5,
    },
    recordDate: {
      color: colors.gold,
      fontSize: 11,
      marginTop: 12,
    },
    reportCard: {
      backgroundColor: colors.card,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
      marginTop: 12,
    },
    reportStatus: {
      color: colors.gold,
      fontSize: 11,
      fontWeight: "800",
      marginBottom: 8,
    },
    reportImage: {
      width: "100%",
      height: 200,
      borderRadius: 12,
      marginTop: 8,
      backgroundColor: colors.surface,
    },
    alertCard: {
      backgroundColor: colors.card,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
      marginTop: 12,
    },
    alertStatus: {
      color: colors.gold,
      fontSize: 11,
      fontWeight: "800",
      marginBottom: 8,
    },
    reviewedIndicator: {
      alignSelf: "flex-start",
      borderWidth: 1,
      borderColor: colors.gold,
      borderRadius: 9,
      paddingHorizontal: 12,
      paddingVertical: 8,
      marginTop: 14,
    },
    reviewedText: {
      color: colors.text,
      fontSize: 11,
      fontWeight: "800",
    },
    evidenceSection: {
      marginTop: 25,
      marginBottom: 10,
    },
    evidenceCount: {
      backgroundColor: colors.navy,
      borderRadius: 15,
      padding: 18,
      marginTop: 16,
      marginBottom: 14,
    },
    evidenceCountNumber: {
      color: colors.goldLight,
      fontSize: 30,
      fontWeight: "900",
    },
    evidenceCountLabel: {
      color: colors.white,
      fontSize: 12,
      marginTop: 4,
    },
    evidenceCard: {
      backgroundColor: colors.card,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      overflow: "hidden",
      marginBottom: 16,
    },
    evidenceImage: {
      width: "100%",
      height: 220,
      backgroundColor: colors.surface,
    },
    photoUnavailable: {
      width: "100%",
      height: 150,
      backgroundColor: colors.surface,
      alignItems: "center",
      justifyContent: "center",
      padding: 15,
    },
    photoUnavailableText: {
      color: colors.muted,
      fontSize: 13,
      textAlign: "center",
    },
    evidenceDetails: {
      padding: 16,
    },
    evidenceTitle: {
      color: colors.text,
      fontSize: 16,
      fontWeight: "800",
      marginBottom: 12,
    },
    detailLabel: {
      color: colors.gold,
      fontSize: 11,
      fontWeight: "800",
      marginTop: 11,
      marginBottom: 3,
    },
    detailValue: {
      color: colors.text,
      fontSize: 13,
      lineHeight: 19,
    },
    refreshButton: {
      minHeight: 47,
      borderWidth: 1,
      borderColor: colors.gold,
      borderRadius: 12,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 22,
    },
    refreshText: {
      color: colors.text,
      fontWeight: "700",
    },
    signOutButton: {
      minHeight: 47,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 10,
    },
    signOutText: {
      color: colors.red,
      fontWeight: "700",
    },
  });
}
