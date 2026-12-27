
import React, { useCallback, useEffect, useState } from "react";
import {
  SafeAreaView,
  View,
  Text,
  TouchableOpacity,
  StatusBar,
  Alert,
  StyleSheet,
  BackHandler,
  ActivityIndicator,
} from "react-native";

import { Ionicons } from "@expo/vector-icons";

import AppScreen from "./screens";
import FleetScreen from "./fleet-screen";
import ProfileDashboard from "./profile-dashboard";
import HomeDashboard from "./home-dashboard";

import { useAuth } from "../auth-context";

import {
  getConsumerVerificationHistory,
  getConsumerProductReportCount,
  ConsumerHistoryRecord,
} from "../consumer-data";

import {
  ScanRecord,
  ScreenName,
} from "./components";

import { useTheme } from "../theme-context";

const tabs: {
  name: ScreenName;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
  activeIcon: keyof typeof Ionicons.glyphMap;
}[] = [
  {
    name: "Home",
    label: "Home",
    icon: "home-outline",
    activeIcon: "home",
  },
  {
    name: "History",
    label: "History",
    icon: "time-outline",
    activeIcon: "time",
  },
  {
    name: "Verify",
    label: "Scan",
    icon: "scan-outline",
    activeIcon: "scan",
  },
  {
    name: "Profile",
    label: "Profile",
    icon: "person-outline",
    activeIcon: "person",
  },
];

const screenTitles: Partial<Record<ScreenName, string>> = {
  History: "Scan history",
  Verify: "Identify a product",
  Profile: "My account",
  Alerts: "Product alerts",
  Registry: "Product registry",
  Report: "Report a product",
};

function mapHistoryRecord(
  record: ConsumerHistoryRecord
): ScanRecord {
  const status = String(
    record.verification_status || ""
  ).toUpperCase();

  let mappedStatus: ScanRecord["status"] = "UNVERIFIED";

  if (status === "VERIFIED") {
    mappedStatus = "VERIFIED";
  } else if (status === "SUSPICIOUS") {
    mappedStatus = "SUSPICIOUS";
  }

  return {
    id: record.id,
    name:
      record.product_name ||
      record.brand ||
      "Unidentified product",
    category: record.category || "Uncategorised",
    time: record.created_at
  ? new Date(record.created_at).toLocaleString(
      undefined,
      {
        day: "2-digit",
        month: "short",
        year: "numeric",
        hour: "2-digit",
        minute: "2-digit",
      }
    )
  : "Date unavailable",
    status: mappedStatus,
    image: "",
  };
}

export default function App() {
  const { colors, resolvedMode } = useTheme();
  const styles = createStyles(colors);

  const [navigation, setNavigation] = useState<ScreenName[]>([
    "Home",
  ]);

  const [scans, setScans] = useState<ScanRecord[]>([]);
  const [historyRecords, setHistoryRecords] = useState<
    ConsumerHistoryRecord[]
  >([]);
  const [pendingHistoryRecordId, setPendingHistoryRecordId] =
  useState<string | null>(null);

  const [reportsSubmitted, setReportsSubmitted] = useState(0);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState("");

  const {
    session,
    profile,
    loadingProfile,
    refreshProfile,
    signOut,
  } = useAuth();

  const screen =
    navigation[navigation.length - 1] || "Home";

  // Load the signed-in consumer's real verification history.
  const loadConsumerHistory = useCallback(async () => {
    if (
      !profile ||
      profile.role === "manufacturer" ||
      profile.role === "driver"
    ) {
      setHistoryLoading(false);
      return;
    }

    setHistoryLoading(true);
    setHistoryError("");

    try {
      const records = await getConsumerVerificationHistory();

      setHistoryRecords(records);

      const mappedRecords = records.map(mapHistoryRecord);
      setScans(mappedRecords);
    } catch (error) {
      console.error(
        "VERITY history loading error:",
        error
      );

      setHistoryError(
        error instanceof Error
          ? error.message
          : "Unable to load your scan history."
      );
    } finally {
      setHistoryLoading(false);
    }
  }, [profile?.id, profile?.role]);

  // Load the consumer's submitted report count.
  const loadReportCount = useCallback(async () => {
    if (
      !profile ||
      profile.role === "manufacturer" ||
      profile.role === "driver"
    ) {
      return;
    }

    try {
      const count = await getConsumerProductReportCount();
      setReportsSubmitted(count);
    } catch (error) {
      console.error(
        "VERITY report count loading error:",
        error
      );
    }
  }, [profile?.id, profile?.role]);

  // Refresh consumer data when the account or screen changes.
  useEffect(() => {
    if (
      profile &&
      profile.role !== "manufacturer" &&
      profile.role !== "driver"
    ) {
      void loadConsumerHistory();
      void loadReportCount();
    }
  }, [
    profile?.id,
    profile?.role,
    screen,
    loadConsumerHistory,
    loadReportCount,
  ]);

  // Navigate to another screen while retaining the previous screen.
  const goTo = (next: ScreenName) => {
    setNavigation((current) => {
      if (current[current.length - 1] === next) {
        return current;
      }

      return [...current, next];
    });
  };

  // Main navigation tabs return directly to their root screen.
  const selectTab = (next: ScreenName) => {
    setNavigation([next]);
  };

  // Return to the previous screen.
  const goBack = () => {
    setNavigation((current) => {
      if (current.length > 1) {
        return current.slice(0, -1);
      }

      if (current[0] !== "Home") {
        return ["Home"];
      }

      return current;
    });
  };

  // Android physical back button.
  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        if (navigation.length > 1) {
          goBack();
          return true;
        }

        if (screen !== "Home") {
          selectTab("Home");
          return true;
        }

        return false;
      }
    );

    return () => subscription.remove();
  }, [navigation, screen]);

  // Sign out with confirmation.
  const handleSignOut = () => {
    Alert.alert(
      "Sign out of VERITY?",
      "You will need to sign in again to access your account.",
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
              await signOut();
            } catch (error) {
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

  // Informational barcode lookup.
  // OpenFoodFacts information is not proof of authenticity.
  const handleVerify = async (code: string) => {
    const barcode = code.trim();

    if (!barcode) {
      Alert.alert(
        "No barcode detected",
        "Please scan a product barcode and try again."
      );
      return;
    }

    try {
      const fields = [
        "code",
        "product_name",
        "brands",
        "quantity",
        "categories",
        "ingredients_text",
        "image_front_url",
      ].join(",");

      const url =
        `https://world.openfoodfacts.org/api/v2/product/` +
        `${encodeURIComponent(barcode)}.json?fields=${fields}`;

      const response = await fetch(url, {
        method: "GET",
        headers: {
          Accept: "application/json",
        },
      });

      if (!response.ok) {
        throw new Error(`HTTP ${response.status}`);
      }

      const data = await response.json();

      if (data.status !== 1 || !data.product) {
        Alert.alert(
          "Product not found",
          "No product matched this barcode. Try scanning it again."
        );
        return;
      }

      const product = data.product;

      Alert.alert(
        product.product_name || "Product information",
        [
          `Brand: ${product.brands || "Brand unavailable"}`,
          `Barcode: ${product.code || barcode}`,
          `Quantity: ${product.quantity || "Not listed"}`,
          `Category: ${product.categories || "Not listed"}`,
          `Ingredients: ${
            product.ingredients_text || "Not listed"
          }`,
        ].join("\n\n"),
        [{ text: "Done" }]
      );
    } catch (error) {
      console.error(
        "VERITY product lookup failed:",
        error
      );

      Alert.alert(
        "Lookup unavailable",
        "Unable to retrieve product details. Check your internet connection and try again."
      );
    }
  };

  // Open a selected history record.
  const openHistoryRecord = (item: ScanRecord) => {
  setPendingHistoryRecordId(item.id);
  selectTab("History");
};

  // Wait for the user's account role to load.
  if (loadingProfile) {
    return (
      <SafeAreaView style={styles.safe}>
        <StatusBar
          barStyle={
            resolvedMode === "dark"
              ? "light-content"
              : "dark-content"
          }
          backgroundColor={colors.bg}
        />

        <View style={styles.center}>
          <ActivityIndicator
            size="large"
            color={colors.gold}
          />

          <Text style={styles.loadingText}>
            Loading your VERITY account...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  // Manufacturer and driver accounts use the fleet dashboard.
  if (
    profile?.role === "manufacturer" ||
    profile?.role === "driver"
  ) {
    return <FleetScreen />;
  }

  // Handle missing account profile.
  if (!profile) {
    return (
      <SafeAreaView style={styles.safe}>
        <StatusBar
          barStyle={
            resolvedMode === "dark"
              ? "light-content"
              : "dark-content"
          }
          backgroundColor={colors.bg}
        />

        <View style={styles.accountError}>
          <Ionicons
            name="person-circle-outline"
            size={55}
            color={colors.gold}
          />

          <Text style={styles.errorTitle}>
            Account profile unavailable
          </Text>

          <Text style={styles.errorDescription}>
            Your account is signed in, but VERITY could not
            retrieve your profile. Please try again.
          </Text>

          <TouchableOpacity
            style={styles.primaryButton}
            onPress={() => void refreshProfile()}
          >
            <Text style={styles.primaryButtonText}>
              Retry profile loading
            </Text>
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.errorSignOut}
            onPress={handleSignOut}
          >
            <Text style={styles.errorSignOutText}>
              Sign out
            </Text>
          </TouchableOpacity>
        </View>
      </SafeAreaView>
    );
  }

  // Consumer profile dashboard.
  const renderProfile = () => (
    <ProfileDashboard
      historyRecords={historyRecords}
      fullName={profile.full_name || "VERITY User"}
      email={session?.user?.email || ""}
      role={profile.role}
      reportsSubmitted={reportsSubmitted}
      onSignOut={handleSignOut}
    />
  );

  const isHome = screen === "Home";
  const isProfile = screen === "Profile";

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar
        barStyle={
          resolvedMode === "dark"
            ? "light-content"
            : "dark-content"
        }
        backgroundColor={colors.bg}
      />

      {/* Header for every non-home screen. */}
      {!isHome && (
        <View style={styles.screenHeader}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={goBack}
            activeOpacity={0.7}
          >
            <Ionicons
              name="arrow-back"
              size={22}
              color={colors.gold}
            />
          </TouchableOpacity>

          <View style={{ flex: 1 }}>
            <Text style={styles.headerEyebrow}>
              VERITY
            </Text>

            <Text style={styles.headerTitle}>
              {screenTitles[screen] || screen}
            </Text>
          </View>

          <TouchableOpacity
            style={styles.headerBell}
            onPress={() => goTo("Alerts")}
            activeOpacity={0.7}
          >
            <Ionicons
              name="notifications-outline"
              size={21}
              color={colors.gold}
            />
          </TouchableOpacity>
        </View>
      )}

      {/* Main screen content. */}
      {isHome ? (
        <View style={styles.screenBody}>
          <HomeDashboard
            scans={scans}
            historyLoading={historyLoading}
            historyError={historyError}
            onNavigate={goTo}
            onHistoryRetry={() => {
              void loadConsumerHistory();
            }}
            onHistoryRecord={openHistoryRecord}
          />
        </View>
      ) : isProfile ? (
        <View style={styles.screenBody}>
          {renderProfile()}
        </View>
      ) : (
        <View style={styles.screenBody}>
          <AppScreen
            screen={screen}
            records={scans}
            historyRecords={historyRecords}
            pendingHistoryRecordId={pendingHistoryRecordId}
onPendingHistoryRecordHandled={() =>
  setPendingHistoryRecordId(null)
}
            onNavigate={goTo}
            onVerify={handleVerify}
            onReportSubmitted={() => {
              void loadReportCount();
            }}
          />
        </View>
      )}

      {/* Persistent bottom navigation. */}
      <View style={styles.bottomNav}>
        {tabs.map((tab) => {
          const active = screen === tab.name;
          const isScan = tab.name === "Verify";

          return (
            <TouchableOpacity
              key={tab.name}
              style={styles.navItem}
              activeOpacity={0.75}
              onPress={() => {
                selectTab(tab.name);

                if (tab.name === "History") {
                  void loadConsumerHistory();
                }

                if (tab.name === "Profile") {
                  void loadReportCount();
                }
              }}
            >
              <View
                style={[
                  styles.navIconWrap,
                  isScan && styles.scanTabIcon,
                  active &&
                    !isScan &&
                    styles.activeNavIcon,
                ]}
              >
                <Ionicons
                  name={
                    active
                      ? tab.activeIcon
                      : tab.icon
                  }
                  size={isScan ? 27 : 22}
                  color={
                    isScan
                      ? colors.navy
                      : active
                        ? colors.goldLight
                        : colors.muted
                  }
                />
              </View>

              <Text
                style={[
                  styles.navLabel,
                  active && styles.navLabelActive,
                ]}
              >
                {tab.label}
              </Text>

              {active && (
                <View style={styles.activeIndicator} />
              )}
            </TouchableOpacity>
          );
        })}
      </View>
    </SafeAreaView>
  );
}

function createStyles(
  colors: ReturnType<typeof useTheme>["colors"]
) {
  return StyleSheet.create({
    safe: {
      flex: 1,
      backgroundColor: colors.bg,
    },

    screenBody: {
      flex: 1,
      backgroundColor: colors.bg,
    },

    center: {
      flex: 1,
      justifyContent: "center",
      alignItems: "center",
      padding: 25,
      backgroundColor: colors.bg,
    },

    loadingText: {
      color: colors.text,
      fontSize: 13,
      marginTop: 15,
    },

    screenHeader: {
      minHeight: 70,
      paddingHorizontal: 17,
      flexDirection: "row",
      alignItems: "center",
      backgroundColor: colors.bg,
      borderBottomWidth: 1,
      borderBottomColor: colors.border,
    },

    backButton: {
      width: 42,
      height: 42,
      borderRadius: 14,
      backgroundColor: colors.card,
      alignItems: "center",
      justifyContent: "center",
      marginRight: 12,
      borderWidth: 1,
      borderColor: colors.border,
    },

    headerEyebrow: {
      color: colors.gold,
      fontSize: 9,
      fontWeight: "800",
      letterSpacing: 2,
      marginBottom: 3,
    },

    headerTitle: {
      color: colors.text,
      fontSize: 18,
      fontWeight: "800",
    },

    headerBell: {
      width: 42,
      height: 42,
      borderRadius: 14,
      backgroundColor: colors.card,
      alignItems: "center",
      justifyContent: "center",
      borderWidth: 1,
      borderColor: colors.border,
    },

    accountError: {
      flex: 1,
      padding: 28,
      justifyContent: "center",
      alignItems: "center",
      backgroundColor: colors.bg,
    },

    errorTitle: {
      color: colors.text,
      fontSize: 21,
      fontWeight: "800",
      textAlign: "center",
      marginTop: 20,
    },

    errorDescription: {
      color: colors.muted,
      fontSize: 13,
      lineHeight: 21,
      textAlign: "center",
      marginTop: 10,
    },

    primaryButton: {
      width: "100%",
      minHeight: 52,
      backgroundColor: colors.gold,
      borderRadius: 14,
      alignItems: "center",
      justifyContent: "center",
      marginTop: 25,
    },

    primaryButtonText: {
      color: colors.navy,
      fontWeight: "900",
      fontSize: 13,
    },

    errorSignOut: {
      padding: 15,
      marginTop: 8,
    },

    errorSignOutText: {
      color: colors.goldLight,
      fontWeight: "700",
    },

    bottomNav: {
      minHeight: 70,
      backgroundColor: colors.tabBar,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-around",
      paddingHorizontal: 8,
      paddingTop: 5,
      paddingBottom: 5,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },

    navItem: {
      flex: 1,
      alignItems: "center",
      justifyContent: "center",
      minHeight: 59,
    },

    navIconWrap: {
      width: 42,
      height: 34,
      alignItems: "center",
      justifyContent: "center",
      borderRadius: 13,
    },

    activeNavIcon: {
      backgroundColor: colors.surface,
    },

    scanTabIcon: {
      width: 51,
      height: 51,
      borderRadius: 27,
      backgroundColor: colors.gold,
      marginTop: -22,
      borderWidth: 4,
      borderColor: colors.bg,
    },

    navLabel: {
      color: colors.muted,
      fontSize: 10,
      marginTop: 3,
    },

    navLabelActive: {
      color: colors.goldLight,
      fontWeight: "800",
    },

    activeIndicator: {
      width: 5,
      height: 5,
      borderRadius: 3,
      backgroundColor: colors.gold,
      marginTop: 3,
    },
  });
}
