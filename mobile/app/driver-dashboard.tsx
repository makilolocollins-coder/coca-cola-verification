
import React, { useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { useTheme } from "../theme-context";

type Trip = {
  id: string;
  vehicle_id: string;
  origin: string | null;
  destination: string | null;
  trip_status: "assigned" | "in_progress" | "completed" | "cancelled";
  created_at: string;
};

type DriverVehicle = {
  id: string;
  registration_number: string;
  vehicle_name: string | null;
  tracking_source: "smartphone" | "dedicated_tracker" | "both";
  active: boolean;
  verification_provider?: string | null;
  verification_status?: string | null;
  verified_at?: string | null;
};

type TripAction = "in_progress" | "completed";

type TabName = "Home" | "Trips" | "Vehicle" | "Activity" | "Profile";
type DriverDashboardProps = {
  fullName: string | null | undefined;
  trips: Trip[];
  vehicles: DriverVehicle[];
  updatingTripId: string | null;
  onUpdateTripStatus: (tripId: string, newStatus: TripAction) => void;
  onRefresh: () => void;
  onSignOut: () => void;
    onVerifyDriverLicense: (input: {
    idNumber: string;
    firstName: string;
    lastName: string;
  }) => Promise<{
    verified: boolean;
    found: boolean;
    score: number | null;
    recommendation: string;
    environment: string;
    message?: string;
  }>;
};



const TABS: {
  name: TabName;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
}[] = [
  { name: "Home", icon: "home-outline", activeIcon: "home" },
  { name: "Trips", icon: "navigate-outline", activeIcon: "navigate" },
  { name: "Vehicle", icon: "car-outline", activeIcon: "car" },
  { name: "Activity", icon: "time-outline", activeIcon: "time" },
  { name: "Profile", icon: "person-outline", activeIcon: "person" },
];

function firstName(value: string | null | undefined) {
  const name = (value || "").trim();
  return name ? name.split(/\s+/)[0] : "Driver";
}

function initials(value: string | null | undefined) {
  const name = (value || "").trim();
  if (!name) return "D";
  return name
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => part[0])
    .join("")
    .toUpperCase();
}

function formatDate(value: string) {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return "Date unavailable";
  return date.toLocaleDateString(undefined, {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
}

function formatStatus(status: Trip["trip_status"]) {
  switch (status) {
    case "in_progress":
      return "In progress";
    case "completed":
      return "Completed";
    case "cancelled":
      return "Cancelled";
    default:
      return "Assigned";
  }
}


export default function DriverDashboard({
  fullName,
  trips,
  vehicles,
  updatingTripId,
  onUpdateTripStatus,
  onRefresh,
  onSignOut,
  onVerifyDriverLicense,
}: DriverDashboardProps) {

  
  const { colors } = useTheme();
  const styles = createStyles(colors);
  const [activeTab, setActiveTab] = useState<TabName>("Home");
  const [licenceNumber, setLicenceNumber] = useState("");
  const [licenceFirstName, setLicenceFirstName] = useState("");
  const [licenceLastName, setLicenceLastName] = useState("");
  const [verifyingLicence, setVerifyingLicence] = useState(false);
  const [licenceResult, setLicenceResult] = useState<string | null>(null);

  const name = firstName(fullName);

  const activeTrip = useMemo(
    () => trips.find((trip) => trip.trip_status === "in_progress") || null,
    [trips]
  );

  const assignedTrips = useMemo(
    () => trips.filter((trip) => trip.trip_status === "assigned"),
    [trips]
  );

  const completedTrips = useMemo(
    () => trips.filter((trip) => trip.trip_status === "completed"),
    [trips]
  );

  const cancelledTrips = useMemo(
    () => trips.filter((trip) => trip.trip_status === "cancelled"),
    [trips]
  );

  const showStartConfirmation = (trip: Trip) => {
    Alert.alert(
      "Start this delivery?",
      `Your delivery from ${trip.origin || "the pickup point"} to ${
        trip.destination || "the destination"
      } will be marked as active. VERITY will request location permission for trip tracking.`,
      [
        { text: "Not now", style: "cancel" },
        {
          text: "Start delivery",
          onPress: () => onUpdateTripStatus(trip.id, "in_progress"),
        },
      ]
    );
  };

  const showCompleteConfirmation = (trip: Trip) => {
    Alert.alert(
      "Complete this delivery?",
      "Only confirm when the delivery has reached its destination.",
      [
        { text: "Keep active", style: "cancel" },
        {
          text: "Complete delivery",
          onPress: () => onUpdateTripStatus(trip.id, "completed"),
        },
      ]
    );
  };

  const renderStatus = (status: Trip["trip_status"]) => (
    <View
      style={[
        styles.statusPill,
        status === "in_progress" && styles.statusActive,
        status === "completed" && styles.statusCompleted,
        status === "cancelled" && styles.statusCancelled,
      ]}
    >
      <View
        style={[
          styles.statusDot,
          status === "in_progress" && styles.statusDotActive,
          status === "completed" && styles.statusDotCompleted,
        ]}
      />
      <Text style={styles.statusText}>{formatStatus(status)}</Text>
    </View>
  );

  const renderRoute = (trip: Trip, compact = false) => (
    <View style={[styles.route, compact && styles.routeCompact]}>
      <View style={styles.routeRail}>
        <View style={styles.routeStart} />
        <View style={styles.routeConnector} />
        <View style={styles.routeEnd} />
      </View>

      <View style={styles.routeCopy}>
        <View style={styles.routePoint}>
          <Text style={styles.routeLabel}>PICKUP</Text>
          <Text style={styles.routeValue}>
            {trip.origin || "Pickup location not provided"}
          </Text>
        </View>

        <View style={styles.routePoint}>
          <Text style={styles.routeLabel}>DESTINATION</Text>
          <Text style={styles.routeValue}>
            {trip.destination || "Destination not provided"}
          </Text>
        </View>
      </View>
    </View>
  );

  const renderTripCard = (trip: Trip) => {
    const isAssigned = trip.trip_status === "assigned";
    const isActive = trip.trip_status === "in_progress";
    const isUpdating = updatingTripId === trip.id;

    return (
      <View key={trip.id} style={styles.tripCard}>
        <View style={styles.tripCardTop}>
          <View style={{ flex: 1 }}>
            <Text style={styles.tripReference}>DELIVERY ASSIGNMENT</Text>
            <Text style={styles.tripDate}>
              {formatDate(trip.created_at)}
            </Text>
          </View>
          {renderStatus(trip.trip_status)}
        </View>

        {renderRoute(trip, true)}

        <View style={styles.tripFooter}>
          <Ionicons
            name="car-outline"
            size={17}
            color={colors.muted}
          />
          <Text style={styles.vehicleReference}>
            Vehicle assigned
          </Text>
        </View>

        {isAssigned ? (
          <TouchableOpacity
            style={[
              styles.primaryButton,
              updatingTripId !== null && styles.disabledButton,
            ]}
            disabled={updatingTripId !== null}
            onPress={() => showStartConfirmation(trip)}
            activeOpacity={0.8}
          >
            {isUpdating ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <>
                <Text style={styles.primaryButtonText}>
                  Start delivery
                </Text>
                <Ionicons
                  name="arrow-forward"
                  size={17}
                  color={colors.white}
                />
              </>
            )}
          </TouchableOpacity>
        ) : null}

        {isActive ? (
          <TouchableOpacity
            style={[
              styles.completeButton,
              updatingTripId !== null && styles.disabledButton,
            ]}
            disabled={updatingTripId !== null}
            onPress={() => showCompleteConfirmation(trip)}
            activeOpacity={0.8}
          >
            {isUpdating ? (
              <ActivityIndicator color={colors.navy} />
            ) : (
              <>
                <Ionicons
                  name="checkmark-circle-outline"
                  size={18}
                  color={colors.navy}
                />
                <Text style={styles.completeButtonText}>
                  Complete delivery
                </Text>
              </>
            )}
          </TouchableOpacity>
        ) : null}
      </View>
    );
  };

  const renderHome = () => (
    <>
      <View style={styles.welcomeRow}>
        <View>
          <Text style={styles.eyebrow}>DRIVER WORKSPACE</Text>
          <Text style={styles.pageTitle}>Good day, {name}</Text>
          <Text style={styles.pageSubtitle}>
            Here's your delivery overview.
          </Text>
        </View>

        <View style={styles.avatar}>
          <Text style={styles.avatarText}>{initials(fullName)}</Text>
        </View>
      </View>

      <View style={styles.statsGrid}>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>{assignedTrips.length}</Text>
          <Text style={styles.statLabel}>Assigned</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>{activeTrip ? 1 : 0}</Text>
          <Text style={styles.statLabel}>Active</Text>
        </View>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>{completedTrips.length}</Text>
          <Text style={styles.statLabel}>Completed</Text>
        </View>
      </View>

      <View style={styles.sectionHeading}>
        <View>
          <Text style={styles.sectionTitle}>Current delivery</Text>
          <Text style={styles.sectionSubtitle}>
            Your live assignment status
          </Text>
        </View>
        {activeTrip ? renderStatus("in_progress") : null}
      </View>

      {activeTrip ? (
        <View style={styles.featureCard}>
          <View style={styles.featureTop}>
            <View style={styles.liveIndicator}>
              <View style={styles.liveDot} />
              <Text style={styles.liveText}>DELIVERY IN PROGRESS</Text>
            </View>
            <Ionicons
              name="navigate-circle-outline"
              size={27}
              color={colors.gold}
            />
          </View>

          <Text style={styles.featureTitle}>You're on the move.</Text>
          <Text style={styles.featureDescription}>
            Your delivery is active. Keep VERITY open while location tracking
            is running.
          </Text>

          {renderRoute(activeTrip)}

          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => setActiveTab("Trips")}
            activeOpacity={0.8}
          >
            <Text style={styles.primaryButtonText}>View active trip</Text>
            <Ionicons name="arrow-forward" size={17} color={colors.white} />
          </TouchableOpacity>
        </View>
      ) : (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIcon}>
            <Ionicons
              name="navigate-outline"
              size={25}
              color={colors.gold}
            />
          </View>
          <Text style={styles.emptyTitle}>No active delivery</Text>
          <Text style={styles.emptyDescription}>
            When you start an assigned delivery, its live status will appear
            here.
          </Text>
          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={() => setActiveTab("Trips")}
          >
            <Text style={styles.secondaryButtonText}>
              View assignments
            </Text>
          </TouchableOpacity>
        </View>
      )}

      <View style={styles.sectionHeading}>
        <View>
          <Text style={styles.sectionTitle}>Next assignment</Text>
          <Text style={styles.sectionSubtitle}>
            Your upcoming delivery
          </Text>
        </View>
        <TouchableOpacity onPress={() => setActiveTab("Trips")}>
          <Text style={styles.textAction}>See all</Text>
        </TouchableOpacity>
      </View>

      {assignedTrips.length > 0 ? (
        renderTripCard(assignedTrips[0])
      ) : (
        <View style={styles.simpleCard}>
          <Ionicons
            name="calendar-outline"
            size={22}
            color={colors.muted}
          />
          <Text style={styles.simpleCardText}>
            No upcoming assignments at the moment.
          </Text>
        </View>
      )}

      <View style={styles.sectionHeading}>
        <Text style={styles.sectionTitle}>Quick access</Text>
      </View>

      <View style={styles.quickActions}>
        <TouchableOpacity
          style={styles.quickAction}
          onPress={() => setActiveTab("Trips")}
        >
          <Ionicons name="list-outline" size={23} color={colors.gold} />
          <Text style={styles.quickActionText}>My trips</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.quickAction}
          onPress={() => setActiveTab("Vehicle")}
        >
          <Ionicons name="car-outline" size={23} color={colors.gold} />
          <Text style={styles.quickActionText}>Vehicle</Text>
        </TouchableOpacity>
        <TouchableOpacity
          style={styles.quickAction}
          onPress={() => setActiveTab("Activity")}
        >
          <Ionicons name="time-outline" size={23} color={colors.gold} />
          <Text style={styles.quickActionText}>Activity</Text>
        </TouchableOpacity>
      </View>
    </>
  );

  const renderTrips = () => (
    <>
      <Text style={styles.eyebrow}>DELIVERY MANAGEMENT</Text>
      <Text style={styles.pageTitle}>My trips</Text>
      <Text style={styles.pageSubtitle}>
        All deliveries assigned to your driver account.
      </Text>

      <View style={styles.tripSummary}>
        <View>
          <Text style={styles.tripSummaryNumber}>{trips.length}</Text>
          <Text style={styles.tripSummaryLabel}>Total assignments</Text>
        </View>
        <View style={styles.tripSummaryDivider} />
        <View>
          <Text style={styles.tripSummaryNumber}>{assignedTrips.length}</Text>
          <Text style={styles.tripSummaryLabel}>Awaiting start</Text>
        </View>
        <View style={styles.tripSummaryDivider} />
        <View>
          <Text style={styles.tripSummaryNumber}>{completedTrips.length}</Text>
          <Text style={styles.tripSummaryLabel}>Completed</Text>
        </View>
      </View>

      {trips.length === 0 ? (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIcon}>
            <Ionicons
              name="file-tray-outline"
              size={25}
              color={colors.gold}
            />
          </View>
          <Text style={styles.emptyTitle}>No trips assigned</Text>
          <Text style={styles.emptyDescription}>
            New delivery assignments from your manufacturer will appear here.
          </Text>
        </View>
      ) : (
        trips.map(renderTripCard)
      )}
    </>
  );

  const renderVehicle = () => {
  const currentVehicleTrip = activeTrip || assignedTrips[0] || null;

  const assignedVehicle = currentVehicleTrip
    ? vehicles.find(
        (vehicle) => vehicle.id === currentVehicleTrip.vehicle_id
      )
    : null;

  return (
    <>
      <Text style={styles.eyebrow}>FLEET INFORMATION</Text>
      <Text style={styles.pageTitle}>My vehicle</Text>
      <Text style={styles.pageSubtitle}>
        Vehicle assignment information linked to your deliveries.
      </Text>

      {currentVehicleTrip ? (
        <View style={styles.vehicleCard}>
          <View style={styles.vehicleIllustration}>
            <Ionicons
              name="car-sport-outline"
              size={54}
              color={colors.gold}
            />
          </View>

          <Text style={styles.vehicleEyebrow}>ASSIGNED VEHICLE</Text>

          <Text style={styles.vehicleTitle}>
            {assignedVehicle?.vehicle_name || "Delivery vehicle"}
          </Text>

          <Text style={styles.vehicleDescription}>
            {assignedVehicle
              ? "Vehicle details linked to your delivery assignment."
              : "The vehicle record could not be found for this assignment."}
          </Text>

          <View style={styles.vehicleInfoRow}>
            <Text style={styles.vehicleInfoLabel}>Registration number</Text>
            <Text style={styles.vehicleInfoValue}>
              {assignedVehicle?.registration_number || "Not available"}
            </Text>
          </View>

          <View style={styles.vehicleInfoRow}>
            <Text style={styles.vehicleInfoLabel}>Vehicle status</Text>
            <Text style={styles.vehicleInfoValue}>
              {assignedVehicle
                ? assignedVehicle.active
                  ? "Active"
                  : "Inactive"
                : "Unavailable"}
            </Text>
          </View>

          <View style={styles.vehicleInfoRow}>
            <Text style={styles.vehicleInfoLabel}>Tracking source</Text>
            <Text style={styles.vehicleInfoValue}>
              {assignedVehicle
                ? assignedVehicle.tracking_source.replace(/_/g, " ")
                : "Not available"}
            </Text>
          </View>

          <View style={styles.vehicleInfoRow}>
            <Text style={styles.vehicleInfoLabel}>External verification</Text>
            <Text style={styles.vehicleInfoValue}>
              {assignedVehicle?.verification_status
                ? assignedVehicle.verification_status.replace(/_/g, " ")
                : "Not checked"}
            </Text>
          </View>

          <View style={styles.vehicleInfoRow}>
            <Text style={styles.vehicleInfoLabel}>Trip status</Text>
            <Text style={styles.vehicleInfoValue}>
              {formatStatus(currentVehicleTrip.trip_status)}
            </Text>
          </View>

          <View style={styles.vehicleInfoRow}>
            <Text style={styles.vehicleInfoLabel}>Assignment date</Text>
            <Text style={styles.vehicleInfoValue}>
              {formatDate(currentVehicleTrip.created_at)}
            </Text>
          </View>
        </View>
      ) : (
        <View style={styles.emptyCard}>
          <View style={styles.emptyIcon}>
            <Ionicons name="car-outline" size={25} color={colors.gold} />
          </View>
          <Text style={styles.emptyTitle}>No vehicle assigned</Text>
          <Text style={styles.emptyDescription}>
            Vehicle details will appear here when a delivery is assigned to
            you.
          </Text>
        </View>
      )}

      <View style={styles.noticeCard}>
        <Ionicons
          name="information-circle-outline"
          size={21}
          color={colors.gold}
        />
        <Text style={styles.noticeText}>
          Vehicle information is retrieved from your manufacturer's fleet
          records. Contact your manufacturer if any details are missing or
          incorrect.
        </Text>
      </View>
    </>
  );
};
  const renderActivity = () => (
    <>
      <Text style={styles.eyebrow}>YOUR RECORD</Text>
      <Text style={styles.pageTitle}>Activity</Text>
      <Text style={styles.pageSubtitle}>
        A history of your delivery operations.
      </Text>

      <View style={styles.activityStats}>
        <View style={styles.activityStat}>
          <Text style={styles.activityNumber}>{completedTrips.length}</Text>
          <Text style={styles.activityLabel}>Completed</Text>
        </View>
        <View style={styles.activityStat}>
          <Text style={styles.activityNumber}>{cancelledTrips.length}</Text>
          <Text style={styles.activityLabel}>Cancelled</Text>
        </View>
        <View style={styles.activityStat}>
          <Text style={styles.activityNumber}>{trips.length}</Text>
          <Text style={styles.activityLabel}>Total trips</Text>
        </View>
      </View>

      {trips.length === 0 ? (
        <View style={styles.emptyCard}>
          <Ionicons
            name="time-outline"
            size={28}
            color={colors.gold}
          />
          <Text style={styles.emptyTitle}>No activity yet</Text>
          <Text style={styles.emptyDescription}>
            Your completed and previous deliveries will be recorded here.
          </Text>
        </View>
      ) : (
        trips.map((trip) => (
          <View key={trip.id} style={styles.activityCard}>
            <View style={styles.activityIcon}>
              <Ionicons
                name={
                  trip.trip_status === "completed"
                    ? "checkmark"
                    : trip.trip_status === "in_progress"
                      ? "navigate"
                      : trip.trip_status === "cancelled"
                        ? "close"
                        : "calendar-outline"
                }
                size={19}
                color={colors.gold}
              />
            </View>
            <View style={styles.activityCopy}>
              <Text style={styles.activityTitle}>
                {formatStatus(trip.trip_status)}
              </Text>
              <Text style={styles.activityRoute} numberOfLines={2}>
                {(trip.origin || "Pickup not specified") +
                  " → " +
                  (trip.destination || "Destination not specified")}
              </Text>
              <Text style={styles.activityDate}>
                {formatDate(trip.created_at)}
              </Text>
            </View>
            {renderStatus(trip.trip_status)}
          </View>
        ))
      )}
    </>
  );


    const handleVerifyDriverLicense = async () => {
    if (
      licenceNumber.trim().length < 6 ||
      licenceFirstName.trim().length < 2 ||
      licenceLastName.trim().length < 2
    ) {
      Alert.alert(
        "Details required",
        "Enter the licence number, first name and surname before continuing."
      );
      return;
    }

    setVerifyingLicence(true);
    setLicenceResult(null);

    try {
      const result = await onVerifyDriverLicense({
        idNumber: licenceNumber.trim(),
        firstName: licenceFirstName.trim(),
        lastName: licenceLastName.trim(),
      });

      const score =
        typeof result.score === "number"
          ? ` Match score: ${Math.round(result.score * 100)}%.`
          : "";

      const message = result.verified
        ? `Licence details matched. Environment: ${result.environment}.${score}`
        : result.found
          ? `A record was found, but the details were not accepted. Recommendation: ${result.recommendation}.${score}`
          : `No matching licence record was found. Environment: ${result.environment}.`;

      setLicenceResult(message);
      Alert.alert(
        result.verified ? "Verification passed" : "Verification needs review",
        message
      );
    } catch (error: unknown) {
      const message =
        error instanceof Error
          ? error.message
          : "Unable to verify this driver's licence.";
      setLicenceResult(message);
      Alert.alert("Verification failed", message);
    } finally {
      setVerifyingLicence(false);
    }
  };
  
  const renderProfile = () => (
    <>
      <Text style={styles.eyebrow}>ACCOUNT</Text>
      <Text style={styles.pageTitle}>Profile</Text>
      <Text style={styles.pageSubtitle}>
        Your VERITY driver account.
      </Text>

      <View style={styles.profileCard}>
        <View style={styles.profileAvatar}>
          <Text style={styles.profileAvatarText}>{initials(fullName)}</Text>
        </View>

        <Text style={styles.profileName}>{fullName || "Driver"}</Text>

        <View style={styles.rolePill}>
          <Text style={styles.roleText}>VERITY DRIVER</Text>
        </View>
      </View>

            <View style={styles.licenceCard}>
        <Text style={styles.licenceCardTitle}>Driver's licence verification</Text>
        <Text style={styles.licenceCardDescription}>
          Verify your licence using Naija Ninja. Enter your details exactly as they appear on the licence.
        </Text>

        <Text style={styles.licenceLabel}>First name</Text>
        <TextInput
          style={styles.verificationInput}
          value={licenceFirstName}
          onChangeText={setLicenceFirstName}
          placeholder="Enter first name"
          placeholderTextColor={colors.muted}
          autoCapitalize="words"
          editable={!verifyingLicence}
        />

        <Text style={styles.licenceLabel}>Surname</Text>
        <TextInput
          style={styles.verificationInput}
          value={licenceLastName}
          onChangeText={setLicenceLastName}
          placeholder="Enter surname"
          placeholderTextColor={colors.muted}
          autoCapitalize="words"
          editable={!verifyingLicence}
        />

        <Text style={styles.licenceLabel}>Driver's licence number</Text>
        <TextInput
          style={styles.verificationInput}
          value={licenceNumber}
          onChangeText={setLicenceNumber}
          placeholder="Enter licence number"
          placeholderTextColor={colors.muted}
          autoCapitalize="characters"
          editable={!verifyingLicence}
        />

        <TouchableOpacity
          style={[
            styles.licenceVerifyButton,
            verifyingLicence && styles.disabledButton,
          ]}
          onPress={handleVerifyDriverLicense}
          disabled={verifyingLicence}
          activeOpacity={0.8}
        >
          {verifyingLicence ? (
            <ActivityIndicator color={colors.navy} />
          ) : (
            <Text style={styles.licenceVerifyButtonText}>
              Verify driver's licence
            </Text>
          )}
        </TouchableOpacity>

        {licenceResult ? (
          <Text style={styles.licenceResult}>{licenceResult}</Text>
        ) : null}

        <Text style={styles.licencePrivacy}>
          Your licence number is sent securely to the verification provider and is not stored in VERITY by this check.
        </Text>
      </View>

      <View style={styles.settingsGroup}>
        <View style={styles.settingsRow}>
          <View style={styles.settingsIcon}>
            <Ionicons name="person-outline" size={19} color={colors.gold} />
          </View>
          <View style={styles.settingsCopy}>
            <Text style={styles.settingsTitle}>Account type</Text>
            <Text style={styles.settingsDescription}>
              Authorised delivery driver
            </Text>
          </View>
        </View>

        <View style={styles.settingsRow}>
          <View style={styles.settingsIcon}>
            <Ionicons name="navigate-outline" size={19} color={colors.gold} />
          </View>
          <View style={styles.settingsCopy}>
            <Text style={styles.settingsTitle}>Location tracking</Text>
            <Text style={styles.settingsDescription}>
              Used while an active delivery is running
            </Text>
          </View>
        </View>

        <View style={[styles.settingsRow, { borderBottomWidth: 0 }]}>
          <View style={styles.settingsIcon}>
            <Ionicons
              name="shield-checkmark-outline"
              size={19}
              color={colors.gold}
            />
          </View>
          <View style={styles.settingsCopy}>
            <Text style={styles.settingsTitle}>VERITY protection</Text>
            <Text style={styles.settingsDescription}>
              Your delivery activity is linked to your account
            </Text>
          </View>
        </View>
      </View>

      <TouchableOpacity
        style={styles.profileActionButton}
        onPress={onRefresh}
        activeOpacity={0.8}
      >
        <Ionicons name="refresh-outline" size={18} color={colors.gold} />
        <Text style={styles.profileActionText}>Refresh account data</Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.signOutButton}
        onPress={onSignOut}
        activeOpacity={0.8}
      >
        <Ionicons name="log-out-outline" size={18} color={colors.gold} />
        <Text style={styles.profileActionText}>Sign out</Text>
      </TouchableOpacity>

      <View style={styles.profileFooter}>
        <Text style={styles.profileFooterTitle}>VERITY</Text>
        <Text style={styles.profileFooterText}>
          Driver operations platform
        </Text>
      </View>
    </>
  );


  const renderContent = () => {
    switch (activeTab) {
      case "Trips":
        return renderTrips();
      case "Vehicle":
        return renderVehicle();
      case "Activity":
        return renderActivity();
      case "Profile":
        return renderProfile();
      default:
        return renderHome();
    }
  };

  return (
    <View style={styles.screen}>
      <ScrollView
        style={styles.scroll}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
      >
        {renderContent()}
      </ScrollView>

      <View style={styles.tabBar}>
        {TABS.map((tab) => {
          const selected = activeTab === tab.name;

          return (
            <TouchableOpacity
              key={tab.name}
              style={styles.tab}
              onPress={() => setActiveTab(tab.name)}
              activeOpacity={0.7}
              accessibilityRole="button"
              accessibilityLabel={`${tab.name} tab`}
              accessibilityState={{ selected }}
            >
              <View
                style={[
                  styles.tabIconWrap,
                  selected && styles.tabIconWrapActive,
                ]}
              >
                <Ionicons
                  name={selected ? tab.activeIcon : tab.icon}
                  size={21}
                  color={selected ? colors.gold : colors.muted}
                />
              </View>
              <Text
                style={[
                  styles.tabLabel,
                  selected && styles.tabLabelActive,
                ]}
              >
                {tab.name}
              </Text>
            </TouchableOpacity>
          );
        })}
      </View>
    </View>
  );
}

function createStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
    screen: {
      flex: 1,
      backgroundColor: colors.bg,
    },
    scroll: {
      flex: 1,
    },
    content: {
      paddingHorizontal: 20,
      paddingTop: 22,
      paddingBottom: 28,
    },
        licenceCard: {
      backgroundColor: colors.card,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
      marginBottom: 22,
    },
    licenceCardTitle: {
      color: colors.text,
      fontSize: 17,
      fontWeight: "800",
    },
    licenceCardDescription: {
      color: colors.muted,
      fontSize: 12,
      lineHeight: 18,
      marginTop: 7,
      marginBottom: 8,
    },
    licenceLabel: {
      color: colors.text,
      fontSize: 11,
      fontWeight: "700",
      marginTop: 12,
      marginBottom: 6,
    },
    verificationInput: {
      minHeight: 47,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 11,
      paddingHorizontal: 12,
      color: colors.text,
      backgroundColor: colors.surface,
    },
    licenceVerifyButton: {
      minHeight: 48,
      borderRadius: 12,
      backgroundColor: colors.gold,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 17,
    },
    licenceVerifyButtonText: {
      color: colors.navy,
      fontSize: 12,
      fontWeight: "900",
    },
    licenceResult: {
      color: colors.text,
      fontSize: 12,
      lineHeight: 18,
      marginTop: 12,
    },
    licencePrivacy: {
      color: colors.muted,
      fontSize: 10,
      lineHeight: 15,
      marginTop: 12,
    },
    welcomeRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 23,
    },
    eyebrow: {
      color: colors.gold,
      fontSize: 10,
      fontWeight: "800",
      letterSpacing: 1.5,
      marginBottom: 9,
    },
    pageTitle: {
      color: colors.text,
      fontSize: 29,
      fontWeight: "800",
      letterSpacing: -0.7,
    },
    pageSubtitle: {
      color: colors.muted,
      fontSize: 13,
      lineHeight: 19,
      marginTop: 6,
      marginBottom: 23,
    },
    avatar: {
      width: 48,
      height: 48,
      borderRadius: 24,
      backgroundColor: colors.gold,
      alignItems: "center",
      justifyContent: "center",
    },
    avatarText: {
      color: colors.navy,
      fontSize: 17,
      fontWeight: "900",
    },
    statsGrid: {
      flexDirection: "row",
      gap: 10,
      marginBottom: 28,
    },
    statCard: {
      flex: 1,
      minHeight: 91,
      padding: 13,
      borderRadius: 17,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      justifyContent: "center",
    },
    statNumber: {
      color: colors.text,
      fontSize: 25,
      fontWeight: "800",
    },
    statLabel: {
      color: colors.muted,
      fontSize: 10,
      fontWeight: "600",
      marginTop: 5,
    },
    sectionHeading: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 13,
      marginTop: 5,
    },
    sectionTitle: {
      color: colors.text,
      fontSize: 17,
      fontWeight: "800",
    },
    sectionSubtitle: {
      color: colors.muted,
      fontSize: 11,
      marginTop: 4,
    },
    textAction: {
      color: colors.gold,
      fontSize: 12,
      fontWeight: "800",
    },
    statusPill: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      paddingHorizontal: 10,
      paddingVertical: 7,
      borderRadius: 20,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    statusActive: {
      borderColor: colors.gold,
    },
    statusCompleted: {
      borderColor: colors.gold,
    },
    statusCancelled: {
      borderColor: colors.border,
    },
    statusDot: {
      width: 6,
      height: 6,
      borderRadius: 3,
      backgroundColor: colors.muted,
    },
    statusDotActive: {
      backgroundColor: colors.gold,
    },
    statusDotCompleted: {
      backgroundColor: colors.gold,
    },
    statusText: {
      color: colors.text,
      fontSize: 9,
      fontWeight: "800",
    },
    featureCard: {
      backgroundColor: colors.navy,
      borderRadius: 21,
      padding: 19,
      marginBottom: 27,
    },
    featureTop: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
    },
    liveIndicator: {
      flexDirection: "row",
      alignItems: "center",
      gap: 7,
    },
    liveDot: {
      width: 7,
      height: 7,
      borderRadius: 4,
      backgroundColor: colors.gold,
    },
    liveText: {
      color: colors.goldLight,
      fontSize: 9,
      fontWeight: "800",
      letterSpacing: 1,
    },
    featureTitle: {
      color: colors.white,
      fontSize: 23,
      fontWeight: "800",
      marginTop: 19,
    },
    featureDescription: {
      color: colors.white,
      opacity: 0.72,
      fontSize: 12,
      lineHeight: 19,
      marginTop: 7,
    },
    route: {
      flexDirection: "row",
      minHeight: 112,
      marginTop: 21,
      marginBottom: 9,
    },
    routeCompact: {
      marginTop: 20,
      minHeight: 100,
    },
    routeRail: {
      width: 22,
      alignItems: "center",
      paddingTop: 5,
    },
    routeStart: {
      width: 10,
      height: 10,
      borderRadius: 5,
      backgroundColor: colors.gold,
    },
    routeConnector: {
      width: 2,
      flex: 1,
      minHeight: 30,
      backgroundColor: colors.border,
      marginVertical: 4,
    },
    routeEnd: {
      width: 10,
      height: 10,
      borderRadius: 5,
      borderWidth: 2,
      borderColor: colors.gold,
      backgroundColor: colors.navy,
    },
    routeCopy: {
      flex: 1,
      paddingLeft: 10,
      justifyContent: "space-between",
    },
    routePoint: {
      marginBottom: 13,
    },
    routeLabel: {
      color: colors.gold,
      fontSize: 9,
      fontWeight: "800",
      letterSpacing: 1,
      marginBottom: 5,
    },
    routeValue: {
      color: colors.text,
      fontSize: 13,
      fontWeight: "700",
      lineHeight: 19,
    },
    primaryButton: {
      minHeight: 49,
      borderRadius: 13,
      backgroundColor: colors.gold,
      paddingHorizontal: 16,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 9,
      marginTop: 14,
    },
    primaryButtonText: {
      color: colors.navy,
      fontSize: 12,
      fontWeight: "900",
    },
    completeButton: {
      minHeight: 49,
      borderRadius: 13,
      backgroundColor: colors.gold,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 9,
      marginTop: 15,
    },
    completeButtonText: {
      color: colors.navy,
      fontSize: 12,
      fontWeight: "900",
    },
    disabledButton: {
      opacity: 0.5,
    },
    emptyCard: {
      alignItems: "flex-start",
      backgroundColor: colors.card,
      borderRadius: 19,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 19,
      marginBottom: 27,
    },
    emptyIcon: {
      width: 48,
      height: 48,
      borderRadius: 15,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 15,
    },
    emptyTitle: {
      color: colors.text,
      fontSize: 17,
      fontWeight: "800",
      marginBottom: 7,
    },
    emptyDescription: {
      color: colors.muted,
      fontSize: 12,
      lineHeight: 19,
    },
    secondaryButton: {
      minHeight: 42,
      paddingHorizontal: 15,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: colors.gold,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 15,
    },
    secondaryButtonText: {
      color: colors.gold,
      fontSize: 11,
      fontWeight: "800",
    },
    tripCard: {
      backgroundColor: colors.card,
      borderRadius: 18,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
      marginBottom: 13,
    },
    tripCardTop: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      gap: 8,
    },
    tripReference: {
      color: colors.gold,
      fontSize: 9,
      fontWeight: "800",
      letterSpacing: 0.9,
    },
    tripDate: {
      color: colors.muted,
      fontSize: 10,
      marginTop: 5,
    },
    tripFooter: {
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingTop: 12,
      marginTop: 7,
    },
    vehicleReference: {
      color: colors.muted,
      fontSize: 10,
      fontWeight: "600",
    },
    tripSummary: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-around",
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 17,
      paddingVertical: 17,
      marginBottom: 20,
    },
    tripSummaryNumber: {
      color: colors.text,
      fontSize: 22,
      fontWeight: "800",
      textAlign: "center",
    },
    tripSummaryLabel: {
      color: colors.muted,
      fontSize: 9,
      marginTop: 4,
      textAlign: "center",
    },
    tripSummaryDivider: {
      width: 1,
      height: 34,
      backgroundColor: colors.border,
    },
    simpleCard: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      backgroundColor: colors.card,
      borderRadius: 15,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
      marginBottom: 20,
    },
    simpleCardText: {
      flex: 1,
      color: colors.muted,
      fontSize: 12,
      lineHeight: 18,
    },
    vehicleCard: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 21,
      padding: 19,
    },
    vehicleIllustration: {
      height: 125,
      borderRadius: 16,
      backgroundColor: colors.surface,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 19,
    },
    vehicleEyebrow: {
      color: colors.gold,
      fontSize: 9,
      fontWeight: "800",
      letterSpacing: 1.2,
    },
    vehicleTitle: {
      color: colors.text,
      fontSize: 21,
      fontWeight: "800",
      marginTop: 8,
    },
    vehicleDescription: {
      color: colors.muted,
      fontSize: 12,
      lineHeight: 19,
      marginTop: 7,
      marginBottom: 17,
    },
    vehicleInfoRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      gap: 10,
      paddingVertical: 13,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    vehicleInfoLabel: {
      color: colors.muted,
      fontSize: 11,
    },
    vehicleInfoValue: {
      color: colors.text,
      fontSize: 11,
      fontWeight: "800",
      flexShrink: 1,
      textAlign: "right",
    },
    noticeCard: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 10,
      backgroundColor: colors.surface,
      borderRadius: 14,
      padding: 14,
      marginTop: 15,
    },
    noticeText: {
      flex: 1,
      color: colors.muted,
      fontSize: 11,
      lineHeight: 17,
    },
    activityStats: {
      flexDirection: "row",
      gap: 9,
      marginBottom: 19,
    },
    activityStat: {
      flex: 1,
      padding: 14,
      borderRadius: 15,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
    },
    activityNumber: {
      color: colors.text,
      fontSize: 23,
      fontWeight: "800",
    },
    activityLabel: {
      color: colors.muted,
      fontSize: 10,
      marginTop: 5,
    },
    activityCard: {
      flexDirection: "row",
      alignItems: "center",
      gap: 11,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 15,
      padding: 13,
      marginBottom: 10,
    },
    activityIcon: {
      width: 39,
      height: 39,
      borderRadius: 13,
      backgroundColor: colors.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    activityCopy: {
      flex: 1,
      minWidth: 0,
    },
    activityTitle: {
      color: colors.text,
      fontSize: 12,
      fontWeight: "800",
    },
    activityRoute: {
      color: colors.muted,
      fontSize: 10,
      lineHeight: 15,
      marginTop: 4,
    },
    activityDate: {
      color: colors.muted,
      fontSize: 9,
      marginTop: 5,
    },
    profileCard: {
      alignItems: "center",
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 20,
      padding: 24,
      marginBottom: 18,
    },
    profileAvatar: {
      width: 75,
      height: 75,
      borderRadius: 38,
      backgroundColor: colors.gold,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 13,
    },
    profileAvatarText: {
      color: colors.navy,
      fontSize: 25,
      fontWeight: "900",
    },
    profileName: {
      color: colors.text,
      fontSize: 19,
      fontWeight: "800",
      textAlign: "center",
    },
    rolePill: {
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.gold,
      borderRadius: 20,
      paddingHorizontal: 12,
      paddingVertical: 7,
      marginTop: 10,
    },
    roleText: {
      color: colors.gold,
      fontSize: 9,
      fontWeight: "900",
      letterSpacing: 1,
    },
        profileActionButton: {
      minHeight: 52,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      marginTop: 14,
      backgroundColor: colors.card,
    },
    signOutButton: {
      minHeight: 52,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 14,
      marginTop: 10,
      backgroundColor: colors.card,
    },
    profileActionText: {
      color: colors.text,
      fontSize: 12,
      fontWeight: "800",
    },
    settingsGroup: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 17,
      paddingHorizontal: 14,
    },
    settingsRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingVertical: 15,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },
    settingsIcon: {
      width: 38,
      height: 38,
      borderRadius: 12,
      backgroundColor: colors.surface,
      alignItems: "center",
      justifyContent: "center",
    },
    settingsCopy: {
      flex: 1,
    },
    settingsTitle: {
      color: colors.text,
      fontSize: 12,
      fontWeight: "800",
    },
    settingsDescription: {
      color: colors.muted,
      fontSize: 10,
      lineHeight: 15,
      marginTop: 4,
    },
    profileFooter: {
      alignItems: "center",
      paddingVertical: 28,
    },
    profileFooterTitle: {
      color: colors.gold,
      fontSize: 12,
      fontWeight: "900",
      letterSpacing: 2,
    },
    profileFooterText: {
      color: colors.muted,
      fontSize: 10,
      marginTop: 5,
    },
    quickActions: {
      flexDirection: "row",
      gap: 10,
    },
    quickAction: {
      flex: 1,
      minHeight: 88,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 15,
      alignItems: "center",
      justifyContent: "center",
      gap: 8,
    },
    quickActionText: {
      color: colors.text,
      fontSize: 10,
      fontWeight: "700",
    },
    tabBar: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-around",
      backgroundColor: colors.card,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingTop: 8,
      paddingBottom: 8,
      paddingHorizontal: 5,
    },
    tab: {
      flex: 1,
      minHeight: 52,
      alignItems: "center",
      justifyContent: "center",
      gap: 3,
    },
    tabIconWrap: {
      minWidth: 45,
      height: 28,
      borderRadius: 15,
      alignItems: "center",
      justifyContent: "center",
    },
    tabIconWrapActive: {
      backgroundColor: colors.surface,
    },
    tabLabel: {
      color: colors.muted,
      fontSize: 9,
      fontWeight: "600",
    },
    tabLabelActive: {
      color: colors.gold,
      fontWeight: "900",
    },
  });
}
