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
import ManufacturerDeliveryAnalytics from "./manufacturer-delivery-analytics";
import ManufacturerScanAnalytics from "./manufacturer-scan-analytics";
import ManufacturerProductionScreen from "./manufacturer-production-screen";
import ManufacturerDistributorsScreen from "./manufacturer-distributors-screen";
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

type ReportInvestigation = {
  id: string;
  report_id: string;
  investigator_id: string | null;
  findings: string | null;
  outcome: string | null;
  created_at: string;
  updated_at: string;
};

type ReportCorrectiveAction = {
  id: string;
  report_id: string;
  action_title: string;
  action_description: string | null;
  due_at: string | null;
  completed_at: string | null;
  completion_evidence: string | null;
  is_consumer_visible: boolean;
  created_at: string;
  updated_at: string;
};

type ConsumerReport = {
  id: string;
  report_reference: string;
  manufacturer_id: string | null;
  product_id: string | null;
  batch_id: string | null;
  serial_number: string | null;
  barcode: string | null;
  product_name: string | null;
  brand: string | null;
  report_type: string;
  report_subtype: string | null;
  description: string;
  photo_path: string | null;
  status: string;
  priority: string;
  created_at: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  resolution_note: string | null;
  photo_url: string | null;
  investigation_history: ReportInvestigation[];
  corrective_actions: ReportCorrectiveAction[];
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
  id: string;
  name: string | null;
  brandName: string | null;
  cac_reg_number: string | null;
  cac_reg_type: string | null;
  cac_registered_name: string | null;
  cac_company_status: string | null;
  cac_verification_status: string;
  cac_verification_message: string | null;
};



function getManufacturerLogo(name: string | null | undefined) {
  const key = (name || "").trim().toLowerCase();
  return BRAND_LOGOS[key] || null;
}

const BRAND_LOGOS: Record<string, string> = {
  "coca-cola":
    "https://upload.wikimedia.org/wikipedia/commons/c/ce/Coca-Cola_logo.svg",
  dano:
    "https://images.seeklogo.com/logo-png/49/1/dano-milk-logo-png_seeklogo-492445.png",
  milo:
    "https://live.staticflickr.com/2878/9782396475_c0072df08d.jpg",
  fanta:
    "https://commons.wikimedia.org/wiki/Special:FilePath/Fanta_logo_(2018).png",
  "golden penny":
    "https://cdn.brandfetch.io/idEudMyKF9/w/142/h/250/theme/dark/logo.png?c=1bxid64Mup7aczewSAYMX&t=1764816583310",
  "golden-penny":
    "https://cdn.brandfetch.io/idEudMyKF9/w/142/h/250/theme/dark/logo.png?c=1bxid64Mup7aczewSAYMX&t=1764816583310",
  indomie:
    "https://upload.wikimedia.org/wikipedia/commons/f/fb/Indomie_Logo.png",
  peak:
    "https://www.peakmilk.com.ng/wp-content/themes/peakmilk/assets/images/logo.png",
};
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

  if (normalised.some((value) => value.includes("milo"))) {
   return ["Milo", "MILO", "milo"];
  }

  if (normalised.some((value) => value.includes("fanta"))) {
    return ["Fanta", "FANTA", "fanta"];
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
  | "operations"
  | "supply"
  | "analytics"
  | "profile";

const MANUFACTURER_TABS: {
  key: ManufacturerTab;
  label: string;
  icon: string;
}[] = [
  { key: "overview", label: "Overview", icon: "⌂" },
  { key: "operations", label: "Operations", icon: "⇄" },
  { key: "supply", label: "Supply", icon: "▦" },
  { key: "analytics", label: "Analytics", icon: "◉" },
  { key: "profile", label: "Profile", icon: "●" },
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
  const [activeOperationsTab, setActiveOperationsTab] =
    useState<"fleet" | "deliveries">("fleet");

  const [activeSupplyTab, setActiveSupplyTab] =
    useState<"production" | "distributors">("production");

  const [activeAnalyticsTab, setActiveAnalyticsTab] =
    useState<"intelligence" | "reports">("intelligence");

  const [manufacturerBrand, setManufacturerBrand] =
    useState<ManufacturerBrand | null>(null);

  const [cacRegNumber, setCacRegNumber] = useState("");
  const [cacRegType, setCacRegType] = useState<"RC" | "BN" | "IT">("RC");
  const [cacRegisteredName, setCacRegisteredName] = useState("");
  const [cacVerificationLoading, setCacVerificationLoading] = useState(false);
  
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
  const [scanTotalCount, setScanTotalCount] = useState(0);
  const [scanSimulationCount, setScanSimulationCount] = useState(0);
  const [scanLiveCount, setScanLiveCount] = useState(0);
  const [scanOtherCount, setScanOtherCount] = useState(0);
  const [registeredUnitCount, setRegisteredUnitCount] = useState(0);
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
  
const [updatingReportId, setUpdatingReportId] =
  useState<string | null>(null);

const [reportNotes, setReportNotes] = useState<Record<string, string>>({});
  const [investigationFindings, setInvestigationFindings] =
  useState<Record<string, string>>({});
const [investigationOutcomes, setInvestigationOutcomes] =
  useState<Record<string, string>>({});
const [savingInvestigationId, setSavingInvestigationId] =
  useState<string | null>(null);
 const [correctiveActionTitles, setCorrectiveActionTitles] =
  useState<Record<string, string>>({});
const [correctiveActionDescriptions, setCorrectiveActionDescriptions] =
  useState<Record<string, string>>({});
const [correctiveActionDueDates, setCorrectiveActionDueDates] =
  useState<Record<string, string>>({});
const [correctiveActionConsumerVisible, setCorrectiveActionConsumerVisible] =
  useState<Record<string, boolean>>({});
const [savingCorrectiveActionId, setSavingCorrectiveActionId] =
  useState<string | null>(null);
  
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
            .select(`
  id,
  name,
  brand_name,
  cac_reg_number,
  cac_reg_type,
  cac_registered_name,
  cac_company_status,
  cac_verification_status,
  cac_verification_message
`)
            .eq("auth_user_id", userId)
            .maybeSingle();

        if (manufacturerError) throw manufacturerError;

        if (!manufacturer?.id) {
          throw new Error(
            "No manufacturer record is linked to this account. Check the manufacturers.auth_user_id mapping."
          );
        }

        setManufacturerBrand({
  id: manufacturer.id,
  name: manufacturer.name || null,
  brandName: manufacturer.brand_name || null,
  cac_reg_number: manufacturer.cac_reg_number || null,
  cac_reg_type: manufacturer.cac_reg_type || null,
  cac_registered_name: manufacturer.cac_registered_name || null,
  cac_company_status: manufacturer.cac_company_status || null,
  cac_verification_status: manufacturer.cac_verification_status || "not_submitted",
  cac_verification_message: manufacturer.cac_verification_message || null,
});
                setCacRegNumber(manufacturer.cac_reg_number || "");
        setCacRegType(
          manufacturer.cac_reg_type === "BN" ||
          manufacturer.cac_reg_type === "IT"
            ? manufacturer.cac_reg_type
            : "RC"
        );
        setCacRegisteredName(
          manufacturer.cac_registered_name || ""
        );
        
        const aliases = getBrandAliases(
          manufacturer.name,
          manufacturer.brand_name
        );

const [
  vehicleResult,
  tripResult,
  scanResult,
  scanCountResult,
  reportResult,
  alertResult,
  simulationCountResult,
  liveCountResult,
  otherCountResult,
] = await Promise.all([
                    supabase
            .from("verity_vehicles")
            .select(
              "id, registration_number, vehicle_name, tracking_source, active, verification_provider, verification_status, verification_environment, verification_response_code, verified_at"
            )
            .eq("manufacturer_id", userId)
            .order("created_at", { ascending: false }),

          supabase
            .from("verity_delivery_trips")
            .select(
              "id, vehicle_id, origin, destination, trip_status, created_at"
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
            .limit(1000),

            supabase
            .from("bottle_scans")
            .select("id", { count: "exact", head: true })
            .eq("manufacturer_id", manufacturer.id),

          supabase
            .from("consumer_product_reports")
            .select(
              "id, report_reference, manufacturer_id, product_id, batch_id, serial_number, barcode, product_name, brand, report_type, report_subtype, description, photo_path, status, priority, created_at, reviewed_by, reviewed_at, resolution_note"
            )
            .eq("manufacturer_id", manufacturer.id)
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
            supabase
            .from("bottle_scans")
            .select("id", { count: "exact", head: true })
            .eq("manufacturer_id", manufacturer.id)
            .ilike("environment", "SIMULATION"),

          supabase
            .from("bottle_scans")
            .select("id", { count: "exact", head: true })
            .eq("manufacturer_id", manufacturer.id)
            .ilike("environment", "LIVE"),

          supabase
            .from("bottle_scans")
            .select("id", { count: "exact", head: true })
            .eq("manufacturer_id", manufacturer.id)
            .not("environment", "in", '("SIMULATION","LIVE")'),
        ]);

        if (vehicleResult.error) throw vehicleResult.error;
        if (scanResult.error) throw scanResult.error;
        if (scanCountResult.error) throw scanCountResult.error;
        if (reportResult.error) throw reportResult.error;
        if (alertResult.error) throw alertResult.error;
        if (simulationCountResult.error) throw simulationCountResult.error;
        if (liveCountResult.error) throw liveCountResult.error;
        if (otherCountResult.error) throw otherCountResult.error;
        if (tripResult.error) throw tripResult.error;

        setVehicles((vehicleResult.data || []) as Vehicle[]);
        setTrips((tripResult.data || []) as Trip[]);
        setScanRecords((scanResult.data || []) as ScanRecord[]);
        setScanTotalCount(scanCountResult.count || 0);
        setScanSimulationCount(simulationCountResult.count || 0);
        setScanLiveCount(liveCountResult.count || 0);
        setScanOtherCount(otherCountResult.count || 0);
        setProductAlerts((alertResult.data || []) as ProductAlert[]);

        const { data: registeredProducts, error: productsError } =
          await supabase
            .from("bottle_registry")
            .select("barcode")
            .in("brand", aliases)
            .not("barcode", "is", null)
            .limit(10000);

        if (productsError) throw productsError;
                const { count: registeredCount, error: registeredCountError } =
          await supabase
            .from("bottle_registry")
            .select("serial_number", { count: "exact", head: true })
            .in("brand", aliases);

        if (registeredCountError) throw registeredCountError;

        setRegisteredUnitCount(registeredCount || 0);
const brandBarcodes = new Set(
  (registeredProducts || [])
    .map((item) => item.barcode)
    .filter(Boolean)
);
        const brandBarcodeList = Array.from(brandBarcodes);

const { data: brandEvidence, error: brandEvidenceError } =
  brandBarcodeList.length > 0
    ? await supabase
        .from("scan_evidence")
        .select(
          "id, barcode, photo_path, latitude, longitude, gps_accuracy, location_label, captured_at, created_at"
        )
        .in("barcode", brandBarcodeList)
        .order("created_at", { ascending: false })
        .limit(1000)
    : { data: [], error: null };

if (brandEvidenceError) throw brandEvidenceError;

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

        const reportIds = reportsWithPhotos.map((report) => report.id);

        let investigationRecords: ReportInvestigation[] = [];

        if (reportIds.length > 0) {
          const { data, error } = await supabase
            .from("report_investigations")
            .select(
              "id, report_id, investigator_id, findings, outcome, created_at, updated_at"
            )
            .in("report_id", reportIds)
            .order("created_at", { ascending: false });

          if (error) throw error;

          investigationRecords = (data || []) as ReportInvestigation[];
        }

        const investigationsByReport = new Map<
          string,
          ReportInvestigation[]
        >();

        investigationRecords.forEach((record) => {
          const existing =
            investigationsByReport.get(record.report_id) || [];

          investigationsByReport.set(record.report_id, [
            ...existing,
            record,
          ]);
        });

        const reportsWithInvestigations = reportsWithPhotos.map(
          (report) => ({
            ...report,
            investigation_history:
              investigationsByReport.get(report.id) || [],
          })
        );

                let correctiveActionRecords: ReportCorrectiveAction[] = [];

        if (reportIds.length > 0) {
          const { data, error } = await supabase
            .from("report_corrective_actions")
            .select(
              "id, report_id, action_title, action_description, due_at, completed_at, completion_evidence, is_consumer_visible, created_at, updated_at"
            )
            .in("report_id", reportIds)
            .order("created_at", { ascending: false });

          if (error) throw error;

          correctiveActionRecords =
            (data || []) as ReportCorrectiveAction[];
        }

        const actionsByReport = new Map<
          string,
          ReportCorrectiveAction[]
        >();

        correctiveActionRecords.forEach((action) => {
          const existing = actionsByReport.get(action.report_id) || [];

          actionsByReport.set(action.report_id, [
            ...existing,
            action,
          ]);
        });

        const reportsWithActions = reportsWithInvestigations.map(
          (report) => ({
            ...report,
            corrective_actions:
              actionsByReport.get(report.id) || [],
          })
        );

        setConsumerReports(reportsWithActions);
        
        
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
    return {
      total: scanTotalCount,
      simulation: scanSimulationCount,
      live: scanLiveCount,
      other: scanOtherCount,
    };
  }, [
    scanTotalCount,
    scanSimulationCount,
    scanLiveCount,
    scanOtherCount,
  ]);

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
  const intelligenceStats = useMemo(() => {
    const suspicious = scanRecords.filter((record) =>
      ["suspicious", "counterfeit", "rejected", "invalid"]
        .includes(normaliseStatus(record.scan_result))
    ).length;

    const activeVehicles = vehicles.filter(
      (vehicle) => vehicle.active
    ).length;

    return {
      suspicious,
      activeVehicles,
      totalVehicles: vehicles.length,
      evidenceCount: evidence.length,
    };
  }, [scanRecords, vehicles, evidence]);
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
      let detail = error.message || "Naija Ninja verification request failed.";

      const context = (error as { context?: Response }).context;

      if (context) {
        try {
          const providerError = await context.clone().json();

          detail =
            providerError?.error ||
            providerError?.message ||
            detail;
        } catch {
          // Keep the original error message.
        }
      }

      throw new Error(detail);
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
      Alert.alert(
        "Registration required",
        "Enter the vehicle registration number."
      );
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
const updateConsumerReport = async (
  report: ConsumerReport,
  nextStatus:
    | "acknowledged"
    | "investigating"
    | "action_required"
    | "resolved"
    | "escalated"
) => {
  if (!userId || updatingReportId) return;

  const note = (reportNotes[report.id] || "").trim();

  if (nextStatus === "resolved" && note.length < 10) {
    Alert.alert(
      "Explanation required",
      "Provide at least 10 characters explaining the investigation and resolution."
    );
    return;
  }

  Alert.alert(
    "Update consumer report?",
    `Move ${report.report_reference} to ${nextStatus.replace(/_/g, " ")}?`,
    [
      { text: "Cancel", style: "cancel" },
      {
        text: "Confirm",
        onPress: async () => {
          setUpdatingReportId(report.id);

          try {
            const { error } = await supabase.rpc(
              "manufacturer_update_consumer_report",
              {
                p_report_id: report.id,
                p_status: nextStatus,
                p_note: note || null,
              }
            );

            if (error) throw error;

            setReportNotes((previous) => ({
              ...previous,
              [report.id]: "",
            }));

            await loadDashboard();

            Alert.alert(
              "Report updated",
              `Report status is now ${nextStatus.replace(/_/g, " ")}.`
            );
          } catch (error: unknown) {
            Alert.alert(
              "Update failed",
              error instanceof Error
                ? error.message
                : "Unable to update this consumer report."
            );
          } finally {
            setUpdatingReportId(null);
          }
        },
      },
    ]
  );
};
  const saveReportInvestigation = async (report: ConsumerReport) => {
  if (!userId || !manufacturerBrand?.id || savingInvestigationId) return;

  const findings = (investigationFindings[report.id] || "").trim();
  const outcome = (investigationOutcomes[report.id] || "").trim();

  if (findings.length < 10 || outcome.length < 5) {
    Alert.alert(
      "Investigation details required",
      "Enter at least 10 characters for findings and 5 characters for the outcome."
    );
    return;
  }

  setSavingInvestigationId(report.id);

  try {
    const { error } = await supabase
      .from("report_investigations")
      .insert({
        report_id: report.id,
        manufacturer_id: manufacturerBrand.id,
        investigator_id: userId,
        findings,
        outcome,
      });

    if (error) throw error;

    setInvestigationFindings((previous) => ({
      ...previous,
      [report.id]: "",
    }));

    setInvestigationOutcomes((previous) => ({
      ...previous,
      [report.id]: "",
    }));

    await loadDashboard(); 
    Alert.alert(
      "Investigation saved",
      "Your investigation findings and outcome have been recorded."
    );
  } catch (error: unknown) {
    Alert.alert(
      "Save failed",
      error instanceof Error
        ? error.message
        : "Unable to save this investigation."
    );
  } finally {
    setSavingInvestigationId(null);
  }
};
  

  const handleVerifyManufacturerCac = async () => {
  const regNumber = cacRegNumber.trim();
  const registeredName = cacRegisteredName.trim();

  if (!regNumber || !registeredName) {
    Alert.alert(
      "Missing CAC details",
      "Enter your CAC registration number and the exact registered company name."
    );
    return;
  }

  setCacVerificationLoading(true);

  try {
    const { data, error } = await supabase.functions.invoke(
      "verify-manufacturer-cac",
      {
        body: {
          regNumber,
          regType: cacRegType,
          registeredName,
        },
      }
    );

    
    if (error) {
      let detail = error.message || "CAC verification request failed.";
      const context = (error as { context?: Response }).context;

      if (context) {
        try {
          const responseBody = await context.clone().json();

          detail =
            responseBody?.error ||
            responseBody?.message ||
            detail;

          if (responseBody?.provider_status) {
            detail += ` (Provider HTTP ${responseBody.provider_status})`;
          }
        } catch {
          try {
            const responseText = await context.clone().text();
            if (responseText) detail = responseText.slice(0, 500);
          } catch {
            // Keep the original error message.
          }
        }
      }

      throw new Error(detail);
    }

    if (!data || data.success !== true) {
      throw new Error(
        data?.error ||
          data?.message ||
          "CAC verification did not return a successful result."
      );
    }

    await loadDashboard();


    Alert.alert(
      data?.status === "verified"
        ? "CAC verification successful"
        : "CAC verification result",
      data?.message || "The CAC verification check has completed."
    );
  } catch (error: unknown) {
    Alert.alert(
      "CAC verification failed",
      error instanceof Error
        ? error.message
        : "Unable to verify this CAC registration. Please try again."
    );
  } finally {
    setCacVerificationLoading(false);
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
        Your account does not have access to this dashboard.
      </Text>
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
        ) : (
          <>


        {activeManufacturerTab === "overview" && manufacturerBrand?.id ? (
  <ManufacturerFleetDashboard
    manufacturerName={manufacturerName}
    logoUrl={manufacturerLogo}
    manufacturerId={manufacturerBrand.id}
    evidence={evidence}
    totalScans={scanStats.total}
    simulationScans={scanStats.simulation}
    liveScans={scanStats.live}
    otherScans={scanStats.other}
  />
) : null}

           {activeManufacturerTab === "supply" && (
  <View style={{ marginBottom: 18 }}>
    <Text style={styles.eyebrow}>SUPPLY CHAIN</Text>
    <Text style={styles.title}>Supply Management</Text>
    <Text style={styles.muted}>
      Manage production batches and your distributor network.
    </Text>

    <View style={{
      flexDirection: "row",
      gap: 10,
      marginTop: 18,
    }}>
      <TouchableOpacity
        onPress={() => setActiveSupplyTab("production")}
        style={[
          styles.choice,
          { flex: 1 },
          activeSupplyTab === "production" && styles.choiceActive,
        ]}
      >
        <Text style={[
          styles.choiceText,
          activeSupplyTab === "production" && styles.choiceTextActive,
        ]}>
          Production
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        onPress={() => setActiveSupplyTab("distributors")}
        style={[
          styles.choice,
          { flex: 1 },
          activeSupplyTab === "distributors" && styles.choiceActive,
        ]}
      >
        <Text style={[
          styles.choiceText,
          activeSupplyTab === "distributors" && styles.choiceTextActive,
        ]}>
          Distributors
        </Text>
      </TouchableOpacity>
    </View>
  </View>
)}
            
            {activeManufacturerTab === "supply" &&
  activeSupplyTab === "production" &&
  manufacturerBrand?.id &&
  manufacturerBrand?.brandName && (
    <ManufacturerProductionScreen
      manufacturerId={manufacturerBrand.id}
      brandName={manufacturerBrand.brandName}
    />
  )}
            
{activeManufacturerTab === "supply" &&
  activeSupplyTab === "distributors" &&
  manufacturerBrand?.id && (
    <ManufacturerDistributorsScreen
      manufacturerId={manufacturerBrand.id}
    />
  )}
            
{activeManufacturerTab === "profile" && (
  <View style={styles.dashboardSection}>
    <Text style={styles.eyebrow}>ACCOUNT</Text>

    <Text style={styles.title}>Profile</Text>

    <View style={styles.listCard}>
      <Text style={styles.vehicleName}>
        {manufacturerName}
      </Text>

      <Text style={styles.muted}>
        {session?.user?.email || "Email unavailable"}
      </Text>

      <Text style={styles.muted}>
        MANUFACTURER ACCOUNT
      </Text>
    </View>

    <View style={styles.card}>
      <Text style={styles.cardTitle}>CAC Business Verification</Text>

      <Text style={styles.muted}>
        Verify your manufacturer's legal registration with the Corporate Affairs Commission.
      </Text>
            <View style={styles.listCard}>
        <Text style={styles.label}>VERIFICATION STATUS</Text>

        <Text style={styles.vehicleName}>
          {(manufacturerBrand?.cac_verification_status || "not_submitted")
            .replace(/_/g, " ")
            .toUpperCase()}
        </Text>

        {manufacturerBrand?.cac_registered_name ? (
          <Text style={styles.muted}>
            Registered name: {manufacturerBrand.cac_registered_name}
          </Text>
        ) : null}

        {manufacturerBrand?.cac_company_status ? (
          <Text style={styles.muted}>
            CAC company status: {manufacturerBrand.cac_company_status}
          </Text>
        ) : null}

        {manufacturerBrand?.cac_verification_message ? (
          <Text style={styles.muted}>
            {manufacturerBrand.cac_verification_message}
          </Text>
        ) : null}
      </View>

      <Text style={styles.label}>Registration type</Text>

      <View>
        {(["RC", "BN", "IT"] as const).map((type) => (
          <TouchableOpacity
            key={type}
            style={[
              styles.choice,
              cacRegType === type && styles.choiceActive,
            ]}
            onPress={() => setCacRegType(type)}
            activeOpacity={0.8}
          >
            <Text
              style={[
                styles.choiceText,
                cacRegType === type && styles.choiceTextActive,
              ]}
            >
              {type === "RC"
                ? "RC - Registered Company"
                : type === "BN"
                ? "BN - Business Name"
                : "IT - Incorporated Trustees"}
            </Text>
          </TouchableOpacity>
        ))}
      </View>

      <Text style={styles.label}>CAC registration number</Text>

      <TextInput
        style={styles.input}
        value={cacRegNumber}
        onChangeText={setCacRegNumber}
        placeholder="Enter CAC registration number"
        placeholderTextColor={colors.muted}
        autoCapitalize="characters"
      />

      <Text style={styles.label}>Registered legal company name</Text>

      <TextInput
        style={styles.input}
        value={cacRegisteredName}
        onChangeText={setCacRegisteredName}
        placeholder="Enter exact CAC registered name"
        placeholderTextColor={colors.muted}
        autoCapitalize="words"
      />

      <TouchableOpacity
        style={[
          styles.button,
          cacVerificationLoading && styles.buttonDisabled,
        ]}
        onPress={handleVerifyManufacturerCac}
        disabled={cacVerificationLoading}
        activeOpacity={0.8}
      >
        {cacVerificationLoading ? (
          <ActivityIndicator color={colors.white} />
        ) : (
          <Text style={styles.buttonText}>Verify CAC Registration</Text>
        )}
      </TouchableOpacity>
    </View>
    
    <TouchableOpacity
      style={styles.signOutButton}
      onPress={handleSignOut}
      activeOpacity={0.8}
    >
      <Text style={styles.signOutText}>
        Sign out
      </Text>
    </TouchableOpacity>
  </View>
)}
            

{activeManufacturerTab === "analytics" && (
  <View style={{ marginBottom: 18 }}>
    <Text style={styles.eyebrow}>BUSINESS INTELLIGENCE</Text>
    <Text style={styles.title}>Analytics</Text>
    <Text style={styles.muted}>
      Monitor performance, verification activity and consumer reports.
    </Text>

    <View style={{
      flexDirection: "row",
      gap: 10,
      marginTop: 18,
    }}>
      <TouchableOpacity
        onPress={() => setActiveAnalyticsTab("intelligence")}
        style={[
          styles.choice,
          { flex: 1 },
          activeAnalyticsTab === "intelligence" && styles.choiceActive,
        ]}
      >
        <Text style={[
          styles.choiceText,
          activeAnalyticsTab === "intelligence" && styles.choiceTextActive,
        ]}>
          Insights
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        onPress={() => setActiveAnalyticsTab("reports")}
        style={[
          styles.choice,
          { flex: 1 },
          activeAnalyticsTab === "reports" && styles.choiceActive,
        ]}
      >
        <Text style={[
          styles.choiceText,
          activeAnalyticsTab === "reports" && styles.choiceTextActive,
        ]}>
          Reports
        </Text>
      </TouchableOpacity>
    </View>
  </View>
)}
            
                        {activeManufacturerTab === "analytics" &&
  activeAnalyticsTab === "intelligence" && (
              <View style={styles.dashboardSection}>
                <Text style={styles.eyebrow}>
                  MANUFACTURER INTELLIGENCE
                </Text>

                <Text style={styles.title}>
                  {manufacturerName} Insights
                </Text>

                <Text style={styles.muted}>
                  Your brand performance, verification activity and
                  operational intelligence in one place.
                </Text>

                <View style={styles.listCard}>
                  <Text style={styles.vehicleName}>
                    DATA ENVIRONMENT
                  </Text>
                  <Text style={styles.muted}>
                    {scanStats.live > 0
                      ? "Live and simulation activity are reported separately."
                      : "No live scan activity recorded. Current performance figures may include simulation data."}
                  </Text>
                </View>

                <Text style={styles.sectionTitle}>
                  Executive overview
                </Text>

                <View style={styles.statsGrid}>
                  <StatCard
                    number={registeredUnitCount}
                    label="Registered units"
                    styles={styles}
                  />
                  <StatCard
                    number={scanStats.total}
                    label="Total scans"
                    styles={styles}
                  />
                  <StatCard
                    number={scanStats.live}
                    label="Live scans"
                    styles={styles}
                  />
                  <StatCard
                    number={scanStats.simulation}
                    label="Simulation scans"
                    styles={styles}
                  />
                  <StatCard
                    number={intelligenceStats.suspicious}
                    label="Suspicious outcomes in recent records"
                    styles={styles}
                  />
                  <StatCard
                    number={reportStats.total}
                    label="Consumer reports"
                    styles={styles}
                  />
                  <StatCard
                    number={reportStats.open}
                    label="Unresolved reports"
                    styles={styles}
                  />
                  <StatCard
                    number={alertStats.open}
                    label="Open product alerts"
                    styles={styles}
                  />
                  <StatCard
                    number={intelligenceStats.totalVehicles}
                    label="Registered vehicles"
                    styles={styles}
                  />
                  <StatCard
                    number={intelligenceStats.activeVehicles}
                    label="Active vehicles"
                    styles={styles}
                  />
                  <StatCard
                    number={intelligenceStats.evidenceCount}
                    label="Location evidence records"
                    styles={styles}
                  />
                </View>

                <ManufacturerDeliveryAnalytics trips={trips} />
                <ManufacturerScanAnalytics scans={scanRecords} />
              </View>
            )}

                      

            {activeManufacturerTab === "analytics" &&
  activeAnalyticsTab === "reports" && (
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

{report.resolution_note ? (
  <>
    <Text style={styles.detailLabel}>
      Previous review explanation
    </Text>
    <Text style={styles.detailValue}>
      {report.resolution_note}
    </Text>
  </>
) : null}

{report.reviewed_at ? (
  <Text style={styles.recordDate}>
    Last reviewed: {formatDate(report.reviewed_at)}
  </Text>
) : null}

                        <View style={styles.reportHistorySection}>
  <Text style={styles.detailLabel}>
    INVESTIGATION HISTORY ({report.investigation_history.length})
  </Text>

  {report.investigation_history.length === 0 ? (
    <Text style={styles.muted}>
      No investigation records have been saved yet.
    </Text>
  ) : (
    report.investigation_history.map((record, index) => (
      <View key={record.id} style={styles.investigationRecord}>
        <Text style={styles.recordDate}>
          Record {report.investigation_history.length - index}
          {" • "}
          {formatDate(record.created_at)}
        </Text>

        <Text style={styles.detailLabel}>Findings</Text>
        <Text style={styles.detailValue}>
          {displayValue(record.findings)}
        </Text>

        <Text style={styles.detailLabel}>Outcome</Text>
        <Text style={styles.detailValue}>
          {displayValue(record.outcome)}
        </Text>
      </View>
    ))
  )}
</View>

                       <View style={styles.correctiveActionHistory}>
  <Text style={styles.detailLabel}>
    CORRECTIVE ACTIONS ({report.corrective_actions.length})
  </Text>

  {report.corrective_actions.length === 0 ? (
    <Text style={styles.muted}>
      No corrective actions have been recorded.
    </Text>
  ) : (
    report.corrective_actions.map((action) => (
      <View key={action.id} style={styles.correctiveActionRecord}>
        <Text style={styles.detailValue}>
          {action.action_title}
        </Text>

        {action.action_description ? (
          <Text style={styles.detailValue}>
            {action.action_description}
          </Text>
        ) : null}

        <Text style={styles.recordDate}>
          {action.completed_at
            ? `Completed: ${formatDate(action.completed_at)}`
            : action.due_at
              ? `Due: ${formatDate(action.due_at)}`
              : "In progress"}
        </Text>

        {action.completion_evidence ? (
          <Text style={styles.detailValue}>
            Evidence: {action.completion_evidence}
          </Text>
        ) : null}

        {action.is_consumer_visible ? (
          <Text style={styles.recordDate}>
            Visible to consumer
          </Text>
        ) : null}
      </View>
    ))
  )}
</View> 

<Text style={styles.detailLabel}>
  Manufacturer response
</Text>

<TextInput
  style={styles.input}
  value={reportNotes[report.id] || ""}
  onChangeText={(value) =>
    setReportNotes((previous) => ({
      ...previous,
      [report.id]: value,
    }))
  }
  placeholder="Explain your findings or action taken..."
  placeholderTextColor={colors.muted}
  multiline
  maxLength={2000}
  editable={updatingReportId !== report.id}
/>
{["acknowledged", "investigating", "action_required"].includes(
  report.status
) && (
  <>
    <Text style={styles.detailLabel}>
      Investigation findings
    </Text>

    <TextInput
      style={styles.input}
      value={investigationFindings[report.id] || ""}
      onChangeText={(value) =>
        setInvestigationFindings((previous) => ({
          ...previous,
          [report.id]: value,
        }))
      }
      placeholder="Describe checks performed, evidence examined and findings..."
      placeholderTextColor={colors.muted}
      multiline
      maxLength={4000}
      editable={savingInvestigationId !== report.id}
    />

    <Text style={styles.detailLabel}>
      Investigation outcome
    </Text>

    <TextInput
      style={styles.input}
      value={investigationOutcomes[report.id] || ""}
      onChangeText={(value) =>
        setInvestigationOutcomes((previous) => ({
          ...previous,
          [report.id]: value,
        }))
      }
      placeholder="State what the investigation established..."
      placeholderTextColor={colors.muted}
      multiline
      maxLength={2000}
      editable={savingInvestigationId !== report.id}
    />

    <TouchableOpacity
      style={styles.reportActionButton}
      onPress={() => saveReportInvestigation(report)}
      disabled={savingInvestigationId !== null}
    >
      <Text style={styles.reportActionText}>
        {savingInvestigationId === report.id
          ? "Saving investigation..."
          : "Save investigation record"}
      </Text>
    </TouchableOpacity>
  </>
)}
                        
<View style={styles.reportActions}>
  {(report.status === "submitted" ||
    report.status === "routed") && (
    <TouchableOpacity
      style={styles.reportActionButton}
      onPress={() => updateConsumerReport(report, "acknowledged")}
      disabled={updatingReportId !== null}
    >
      <Text style={styles.reportActionText}>
        Acknowledge report
      </Text>
    </TouchableOpacity>
  )}

  {["acknowledged", "investigating", "action_required"].includes(
    report.status
  ) && (
    <TouchableOpacity
      style={styles.reportActionButton}
      onPress={() => updateConsumerReport(report, "investigating")}
      disabled={updatingReportId !== null}
    >
      <Text style={styles.reportActionText}>
        Start / continue investigation
      </Text>
    </TouchableOpacity>
  )}

  {report.status === "investigating" && (
    <>
      <TouchableOpacity
        style={styles.reportActionButton}
        onPress={() => updateConsumerReport(report, "action_required")}
        disabled={updatingReportId !== null}
      >
        <Text style={styles.reportActionText}>
          Action required
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.reportActionButton}
        onPress={() => updateConsumerReport(report, "resolved")}
        disabled={updatingReportId !== null}
      >
        <Text style={styles.reportActionText}>
          Resolve report
        </Text>
      </TouchableOpacity>
    </>
  )}

  {!["resolved", "closed", "escalated"].includes(report.status) && (
    <TouchableOpacity
      style={styles.reportActionButton}
      onPress={() => updateConsumerReport(report, "escalated")}
      disabled={updatingReportId !== null}
    >
      <Text style={styles.reportActionText}>
        Escalate to VERITY
      </Text>
    </TouchableOpacity>
  )}
</View>
                        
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

          {activeManufacturerTab === "operations" && (
  <View style={{ marginBottom: 18 }}>
    <Text style={styles.eyebrow}>OPERATIONS</Text>
    <Text style={styles.title}>Fleet & Deliveries</Text>
    <Text style={styles.muted}>
      Manage your vehicles and monitor delivery operations.
    </Text>

    <View style={{
      flexDirection: "row",
      gap: 10,
      marginTop: 18,
    }}>
      <TouchableOpacity
        onPress={() => setActiveOperationsTab("fleet")}
        style={[
          styles.choice,
          { flex: 1 },
          activeOperationsTab === "fleet" && styles.choiceActive,
        ]}
      >
        <Text style={[
          styles.choiceText,
          activeOperationsTab === "fleet" && styles.choiceTextActive,
        ]}>
          Fleet
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        onPress={() => setActiveOperationsTab("deliveries")}
        style={[
          styles.choice,
          { flex: 1 },
          activeOperationsTab === "deliveries" && styles.choiceActive,
        ]}
      >
        <Text style={[
          styles.choiceText,
          activeOperationsTab === "deliveries" && styles.choiceTextActive,
        ]}>
          Deliveries
        </Text>
      </TouchableOpacity>
    </View>
  </View>
)}
            
                        {activeManufacturerTab === "operations" &&
  activeOperationsTab === "fleet" && (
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

            {activeManufacturerTab === "operations" &&
  activeOperationsTab === "deliveries" && (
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
        )}

      

        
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
    dashboardScroll: {
      flex: 1,
    },
    content: {
      padding: 22,
      paddingBottom: 25,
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
    reportHistorySection: {
  marginTop: 14,
  padding: 12,
  borderRadius: 12,
  backgroundColor: colors.surface,
  borderWidth: 1,
  borderColor: colors.border,
},

investigationRecord: {
  marginTop: 10,
  paddingTop: 10,
  borderTopWidth: 1,
  borderTopColor: colors.border,
},
    correctiveActionHistory: {
  marginTop: 14,
  padding: 12,
  borderRadius: 12,
  backgroundColor: colors.surface,
  borderWidth: 1,
  borderColor: colors.border,
},

correctiveActionRecord: {
  marginTop: 10,
  paddingTop: 10,
  borderTopWidth: 1,
  borderTopColor: colors.border,
},
    
    reportActions: {
  marginTop: 12,
  gap: 9,
},

reportActionButton: {
  minHeight: 42,
  borderWidth: 1,
  borderColor: colors.gold,
  borderRadius: 10,
  alignItems: "center",
  justifyContent: "center",
  paddingHorizontal: 12,
  paddingVertical: 9,
},

reportActionText: {
  color: colors.text,
  fontSize: 11,
  fontWeight: "800",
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
            
  
