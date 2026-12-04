
import React, { useCallback, useEffect, useState } from "react";
import {
  SafeAreaView,
  View,
  Text,
  ScrollView,
  Image,
  TouchableOpacity,
  StatusBar,
  Alert,
  StyleSheet,
  BackHandler,
  ActivityIndicator,
} from "react-native";

import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";

import AppScreen from "./screens";
import FleetScreen from "./fleet-screen";
import ProfileDashboard from "./profile-dashboard";
import { useAuth } from "../auth-context";

import {
  getConsumerVerificationHistory,
  ConsumerHistoryRecord,
} from "../consumer-data";

import {
  C,
  photos,
  categories,
  sections,
  ScanRecord,
  ScreenName,
  Heading,
  ActionCard,
  ScanRow,
} from "./components";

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
  Verify: "Verify a product",
  Profile: "My account",
  Alerts: "Product alerts",
  Registry: "Product registry",
  Report: "Report a product",
  Company: "Company portal",
};

function mapHistoryRecord(record: ConsumerHistoryRecord): ScanRecord {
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
      ? new Date(record.created_at).toLocaleString()
      : "Date unavailable",
    status: mappedStatus,
    image: photos.hero,
  };
}

export default function App() {
  const [navigation, setNavigation] = useState<ScreenName[]>(["Home"]);

  const [scans, setScans] = useState<ScanRecord[]>([]);
  const [historyLoading, setHistoryLoading] = useState(true);
  const [historyError, setHistoryError] = useState("");

  const {
    session,
    profile,
    loadingProfile,
    refreshProfile,
    signOut,
  } = useAuth();

  const screen = navigation[navigation.length - 1] || "Home";

  const loadConsumerHistory = useCallback(async () => {
    if (!profile || profile.role === "manufacturer" || profile.role === "driver") {
      setHistoryLoading(false);
      return;
    }

    setHistoryLoading(true);
    setHistoryError("");

    try {
      const records = await getConsumerVerificationHistory();

      const mappedRecords = records.map(mapHistoryRecord);

      setScans(mappedRecords);
    } catch (error) {
      console.error("VERITY history loading error:", error);

      setHistoryError(
        error instanceof Error
          ? error.message
          : "Unable to load your scan history."
      );
    } finally {
      setHistoryLoading(false);
    }
  }, [profile?.id, profile?.role]);

  useEffect(() => {
    if (profile && profile.role !== "manufacturer" && profile.role !== "driver") {
      void loadConsumerHistory();
    }
  }, [profile?.id, profile?.role, screen, loadConsumerHistory]);

  // Navigate while preserving the previous screen.
  const goTo = (next: ScreenName) => {
    setNavigation((current) => {
      if (current[current.length - 1] === next) {
        return current;
      }

      return [...current, next];
    });
  };

  // Main tabs always return to their own root.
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

  // Product information lookup.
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
          `Ingredients: ${product.ingredients_text || "Not listed"}`,
        ].join("\n\n"),
        [{ text: "Done" }]
      );
    } catch (error) {
      console.error("VERITY product lookup failed:", error);

      Alert.alert(
        "Lookup unavailable",
        "Unable to retrieve product details. Check your internet connection and try again."
      );
    }
  };

  const openHistoryRecord = (item: ScanRecord) => {
    Alert.alert(
      item.name,
      [
        `Verification status: ${item.status}`,
        `Category: ${item.category}`,
        `Date: ${item.time}`,
      ].join("\n\n"),
      [{ text: "Close" }]
    );
  };

  // Home dashboard.
  const renderHome = () => (
    <>
      <View style={styles.brandRow}>
        <View style={styles.brandMark}>
          <MaterialCommunityIcons
            name="hexagon-outline"
            size={47}
            color={C.navy}
          />

          <View style={styles.brandMarkInner}>
            <MaterialCommunityIcons
              name="shield-check-outline"
              size={24}
              color={C.gold}
            />
          </View>
        </View>

        <View style={{ flex: 1, marginLeft: 9 }}>
          <Text style={styles.brandName}>VERITY</Text>
          <Text style={styles.brandSub}>
            FOOD AUTHENTICATION
          </Text>
        </View>

        <TouchableOpacity
          style={styles.bell}
          onPress={() => goTo("Alerts")}
        >
          <Ionicons
            name="notifications-outline"
            size={23}
            color={C.white}
          />
        </TouchableOpacity>
      </View>

      <View style={styles.hero}>
        <View style={styles.heroCopy}>
          <Text style={styles.heroTitle}>Facts first.</Text>
          <Text style={styles.heroGold}>Always.</Text>

          <Text style={styles.heroDescription}>
            Check food products against trusted records.
            Make informed choices about what you buy.
          </Text>
        </View>

        <Image
          source={{ uri: photos.hero }}
          style={styles.heroImage}
        />
      </View>

      <TouchableOpacity
        style={styles.mainScan}
        activeOpacity={0.85}
        onPress={() => goTo("Verify")}
      >
        <View style={styles.mainScanIcon}>
          <MaterialCommunityIcons
            name="line-scan"
            size={43}
            color={C.navy}
          />
        </View>

        <View style={{ flex: 1, marginLeft: 14 }}>
          <Text style={styles.eyebrow}>START HERE</Text>

          <Text style={styles.mainScanTitle}>
            Verify a product
          </Text>

          <Text style={styles.mainScanSub}>
            Barcode · QR code · Product code
          </Text>
        </View>

        <View style={styles.arrowCircle}>
          <Ionicons
            name="arrow-forward"
            size={23}
            color={C.navy}
          />
        </View>
      </TouchableOpacity>

      <Heading title="EXPLORE VERITY" />

      <View style={{ paddingHorizontal: 20, marginBottom: 22 }}>
        {sections.map((section, index) => (
          <View key={section.screen}>
            <ActionCard
              icon={section.icon}
              title={section.title}
              subtitle={section.subtitle}
              onPress={() => goTo(section.screen)}
            />

            {index === 0 && (
              <View style={styles.sectionHint}>
                <Ionicons
                  name="information-circle-outline"
                  size={15}
                  color={C.muted}
                />

                <Text style={styles.sectionHintText}>
                  A product lookup is not proof of authenticity.
                </Text>
              </View>
            )}
          </View>
        ))}
      </View>

      <Heading
        title="PRODUCT CATEGORIES"
        action="Browse registry"
        onPress={() => goTo("Registry")}
      />

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.categoryList}
      >
        {categories.map((item) => (
          <TouchableOpacity
            key={item.name}
            style={styles.categoryCard}
            activeOpacity={0.8}
            onPress={() => goTo("Registry")}
          >
            <Image
              source={{ uri: item.image }}
              style={styles.categoryImage}
            />

            <View style={styles.categoryShade} />

            <View style={styles.categoryIcon}>
              <MaterialCommunityIcons
                name={item.icon as any}
                size={20}
                color={C.goldLight}
              />
            </View>

            <View style={styles.categoryCopy}>
              <Text style={styles.categoryName}>
                {item.name}
              </Text>

              <Text style={styles.categorySub}>
                {item.sub}
              </Text>
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>

      <Heading
        title="RECENT ACTIVITY"
        action="View history"
        onPress={() => selectTab("History")}
      />

      <View style={styles.recentCard}>
        {historyLoading ? (
          <View style={styles.historyMessage}>
            <ActivityIndicator
              size="small"
              color={C.gold}
            />
            <Text style={styles.demoNote}>
              Loading your scan history...
            </Text>
          </View>
        ) : historyError ? (
          <View style={styles.historyMessage}>
            <Text style={styles.demoNote}>
              {historyError}
            </Text>

            <TouchableOpacity
              style={styles.retryButton}
              onPress={() => void loadConsumerHistory()}
            >
              <Text style={styles.retryButtonText}>
                Try again
              </Text>
            </TouchableOpacity>
          </View>
        ) : scans.length > 0 ? (
          <>
            {scans.slice(0, 3).map((item) => (
              <ScanRow
                key={item.id}
                item={item}
                onPress={() => openHistoryRecord(item)}
              />
            ))}
          </>
        ) : (
          <Text style={styles.demoNote}>
            You have no completed product verifications yet.
            Your real verification records will appear here.
          </Text>
        )}
      </View>

      <View style={styles.mission}>
        <MaterialCommunityIcons
          name="shield-check-outline"
          size={39}
          color={C.gold}
        />

        <View style={{ flex: 1 }}>
          <Text style={styles.missionTitle}>
            Trust backed by evidence.
          </Text>

          <Text style={styles.missionText}>
            VERITY is designed to compare product information
            with trusted records and flag inconsistencies for
            investigation.
          </Text>
        </View>
      </View>

      <TouchableOpacity
        style={styles.companyLink}
        onPress={() => goTo("Company")}
      >
        <MaterialCommunityIcons
          name="domain"
          size={23}
          color={C.goldLight}
        />

        <View style={{ flex: 1 }}>
          <Text style={styles.companyTitle}>
            For food and FMCG companies
          </Text>

          <Text style={styles.companySubtitle}>
            Open the secure company portal
          </Text>
        </View>

        <Ionicons
          name="arrow-forward"
          size={19}
          color={C.goldLight}
        />
      </TouchableOpacity>
    </>
  );

  // Wait for the user's role to load before choosing a dashboard.
  if (loadingProfile) {
    return (
      <SafeAreaView style={styles.safe}>
        <StatusBar barStyle="dark-content" />

        <View style={styles.center}>
          <ActivityIndicator
            size="large"
            color={C.gold}
          />

          <Text style={styles.loadingText}>
            Loading your VERITY account...
          </Text>
        </View>
      </SafeAreaView>
    );
  }

  // Only authorised fleet roles enter the fleet dashboard.
  if (
    profile?.role === "manufacturer" ||
    profile?.role === "driver"
  ) {
    return <FleetScreen />;
  }

  // A missing profile is an account issue.
  if (!profile) {
    return (
      <SafeAreaView style={styles.safe}>
        <StatusBar barStyle="dark-content" />

        <View style={styles.accountError}>
          <MaterialCommunityIcons
            name="account-alert-outline"
            size={55}
            color={C.gold}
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
            onPress={refreshProfile}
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
    records={scans}
    fullName={profile.full_name || "VERITY User"}
    email={session?.user?.email || ""}
    role={profile.role}
    onSignOut={handleSignOut}
  />
);
  
    >
      <View style={styles.profileCard}>
        <View style={styles.avatar}>
          <Ionicons
            name="person"
            size={34}
            color={C.goldLight}
          />
        </View>

        <Text style={styles.profileName}>
          {profile.full_name || "VERITY User"}
        </Text>

        <Text style={styles.profileEmail}>
          {session?.user?.email || "Email unavailable"}
        </Text>

        <View style={styles.accountType}>
          <Text style={styles.accountTypeLabel}>
            ACCOUNT TYPE
          </Text>

          <Text style={styles.accountTypeValue}>
            {profile.role}
          </Text>
        </View>
      </View>

      <Text style={styles.profileSectionTitle}>
        ACCOUNT
      </Text>

      <View style={styles.settingsCard}>
        <View style={styles.settingsRow}>
          <View style={styles.settingsIcon}>
            <Ionicons
              name="shield-checkmark-outline"
              size={21}
              color={C.gold}
            />
          </View>

          <View style={{ flex: 1 }}>
            <Text style={styles.settingsTitle}>
              Account security
            </Text>

            <Text style={styles.settingsDescription}>
              Your account is managed through VERITY authentication.
            </Text>
          </View>
        </View>

        <View style={styles.settingsDivider} />

        <View style={styles.settingsRow}>
          <View style={styles.settingsIcon}>
            <Ionicons
              name="mail-outline"
              size={21}
              color={C.gold}
            />
          </View>

          <View style={{ flex: 1 }}>
            <Text style={styles.settingsTitle}>
              Email address
            </Text>

            <Text style={styles.settingsDescription}>
              {session?.user?.email || "Not available"}
            </Text>
          </View>
        </View>
      </View>

      <TouchableOpacity
        style={styles.signOutButton}
        activeOpacity={0.8}
        onPress={handleSignOut}
      >
        <Ionicons
          name="log-out-outline"
          size={21}
          color={C.white}
        />

        <Text style={styles.signOutButtonText}>
          Sign out
        </Text>
      </TouchableOpacity>

      <Text style={styles.versionText}>
        VERITY · FOOD AUTHENTICATION
      </Text>
    </ScrollView>
  );

  const isHome = screen === "Home";
  const isProfile = screen === "Profile";

  return (
    <SafeAreaView style={styles.safe}>
      <StatusBar
        barStyle="dark-content"
        backgroundColor={C.bg}
      />

      {/* Consistent header on every non-home screen. */}
      {!isHome && (
        <View style={styles.screenHeader}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={goBack}
            activeOpacity={0.7}
          >
            <Ionicons
              name="arrow-back"
              size={23}
              color={C.navy}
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
          >
            <Ionicons
              name="notifications-outline"
              size={21}
              color={C.navy}
            />
          </TouchableOpacity>
        </View>
      )}

      {/* Main screen content. */}
      {isHome ? (
        <ScrollView
          style={{ flex: 1 }}
          contentContainerStyle={styles.homePage}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
        >
          {renderHome()}
          <View style={{ height: 24 }} />
        </ScrollView>
      ) : isProfile ? (
        renderProfile()
      ) : (
        <View style={{ flex: 1 }}>
          <AppScreen
            screen={screen}
            records={scans}
            onNavigate={goTo}
            onVerify={handleVerify}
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
              }}
            >
              <View
                style={[
                  styles.navIconWrap,
                  isScan && styles.scanTabIcon,
                  active && !isScan && styles.activeNavIcon,
                ]}
              >
                <Ionicons
                  name={active ? tab.activeIcon : tab.icon}
                  size={isScan ? 27 : 22}
                  color={
                    isScan
                      ? C.navy
                      : active
                        ? C.goldLight
                        : "#BFC5C7"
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

const styles = StyleSheet.create({
  safe: {
    flex: 1,
    backgroundColor: C.bg,
  },

  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 25,
  },

  loadingText: {
    color: C.navy,
    fontSize: 13,
    marginTop: 15,
  },

  homePage: {
    paddingTop: 12,
    paddingBottom: 12,
  },

  brandRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 22,
    marginBottom: 17,
  },

  brandMark: {
    width: 53,
    height: 56,
    justifyContent: "center",
    alignItems: "center",
  },

  brandMarkInner: {
    position: "absolute",
  },

  brandName: {
    fontSize: 29,
    letterSpacing: 7,
    fontWeight: "500",
    color: C.navy,
  },

  brandSub: {
    fontSize: 9,
    letterSpacing: 1.2,
    color: "#99845D",
    marginTop: 2,
  },

  bell: {
    width: 45,
    height: 45,
    borderRadius: 23,
    backgroundColor: C.navy,
    alignItems: "center",
    justifyContent: "center",
  },

  hero: {
    minHeight: 255,
    marginHorizontal: 20,
    marginBottom: 14,
    justifyContent: "center",
    overflow: "hidden",
  },

  heroCopy: {
    width: "78%",
    zIndex: 2,
    paddingTop: 8,
  },

  heroTitle: {
    fontSize: 40,
    fontWeight: "700",
    letterSpacing: -1.7,
    color: C.navy,
    lineHeight: 46,
    fontFamily: "Georgia",
  },

  heroGold: {
    fontSize: 40,
    fontWeight: "700",
    letterSpacing: -1.5,
    color: "#AD9160",
    lineHeight: 45,
    fontFamily: "Georgia",
  },

  heroDescription: {
    fontSize: 13,
    lineHeight: 21,
    color: "#555B5C",
    marginTop: 14,
    maxWidth: 265,
  },

  heroImage: {
    position: "absolute",
    right: -30,
    bottom: 0,
    width: "58%",
    height: 190,
    opacity: 0.42,
    borderRadius: 70,
  },

  mainScan: {
    marginHorizontal: 20,
    backgroundColor: C.navy,
    borderRadius: 20,
    padding: 15,
    minHeight: 126,
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 23,
    elevation: 5,
    shadowColor: "#000",
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },

  mainScanIcon: {
    width: 67,
    height: 74,
    borderRadius: 19,
    backgroundColor: C.bg,
    justifyContent: "center",
    alignItems: "center",
  },

  eyebrow: {
    color: C.goldLight,
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.2,
    marginBottom: 6,
  },

  mainScanTitle: {
    color: C.white,
    fontSize: 18,
    fontFamily: "Georgia",
    fontWeight: "700",
    marginBottom: 5,
  },

  mainScanSub: {
    color: "#D4D8D9",
    fontSize: 10,
    lineHeight: 16,
  },

  arrowCircle: {
    width: 42,
    height: 42,
    borderRadius: 22,
    backgroundColor: C.goldLight,
    justifyContent: "center",
    alignItems: "center",
    marginLeft: 6,
  },

  sectionHint: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginTop: -1,
    marginBottom: 12,
    paddingHorizontal: 3,
  },

  sectionHintText: {
    fontSize: 10,
    color: C.muted,
    flex: 1,
  },

  categoryList: {
    paddingLeft: 20,
    paddingRight: 10,
    gap: 9,
    marginBottom: 22,
  },

  categoryCard: {
    width: 130,
    height: 190,
    backgroundColor: C.navy,
    borderRadius: 16,
    overflow: "hidden",
  },

  categoryImage: {
    ...StyleSheet.absoluteFillObject,
    width: undefined,
    height: undefined,
  },

  categoryShade: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(5,14,19,0.46)",
  },

  categoryIcon: {
    position: "absolute",
    left: 12,
    bottom: 68,
    width: 35,
    height: 35,
    borderRadius: 18,
    borderColor: C.gold,
    borderWidth: 1,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(10,20,25,0.5)",
  },

  categoryCopy: {
    position: "absolute",
    bottom: 12,
    left: 12,
    right: 8,
  },

  categoryName: {
    color: C.white,
    fontSize: 11,
    fontWeight: "700",
    marginBottom: 5,
  },

  categorySub: {
    color: "#E0E2E1",
    fontSize: 9,
    lineHeight: 14,
  },

  recentCard: {
    backgroundColor: C.navy,
    borderRadius: 18,
    marginHorizontal: 20,
    overflow: "hidden",
    marginBottom: 18,
  },

  demoNote: {
    color: "#C1C8C9",
    fontSize: 10,
    lineHeight: 15,
    paddingHorizontal: 13,
    paddingVertical: 12,
  },

  historyMessage: {
    paddingVertical: 8,
    alignItems: "center",
  },

  retryButton: {
    paddingHorizontal: 16,
    paddingVertical: 9,
    marginBottom: 10,
    borderRadius: 10,
    backgroundColor: C.gold,
  },

  retryButtonText: {
    color: C.navy,
    fontSize: 11,
    fontWeight: "800",
  },

  mission: {
    marginHorizontal: 20,
    marginBottom: 16,
    padding: 15,
    backgroundColor: "#F0EEE7",
    borderRadius: 18,
    borderWidth: 1,
    borderColor: "#E8E4DA",
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },

  missionTitle: {
    color: C.ink,
    fontSize: 13,
    fontWeight: "700",
    marginBottom: 6,
  },

  missionText: {
    color: "#555B5B",
    fontSize: 11,
    lineHeight: 16,
  },

  companyLink: {
    marginHorizontal: 20,
    padding: 16,
    backgroundColor: C.navy,
    borderRadius: 17,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },

  companyTitle: {
    color: C.white,
    fontSize: 12,
    fontWeight: "700",
  },

  companySubtitle: {
    color: "#D0D5D5",
    fontSize: 10,
    marginTop: 5,
  },

  // Screen header.
  screenHeader: {
    minHeight: 70,
    paddingHorizontal: 17,
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.bg,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
  },

  backButton: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: C.white,
    alignItems: "center",
    justifyContent: "center",
    marginRight: 12,
    borderWidth: 1,
    borderColor: C.line,
  },

  headerEyebrow: {
    color: "#99845D",
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 2,
    marginBottom: 3,
  },

  headerTitle: {
    color: C.navy,
    fontSize: 18,
    fontWeight: "800",
  },

  headerBell: {
    width: 42,
    height: 42,
    borderRadius: 14,
    backgroundColor: C.white,
    alignItems: "center",
    justifyContent: "center",
    borderWidth: 1,
    borderColor: C.line,
  },

  screenBody: {
    flex: 1,
    backgroundColor: C.bg,
  },

  screenContent: {
    padding: 20,
    paddingBottom: 35,
  },

  // Profile.
  profileCard: {
    backgroundColor: C.navy,
    borderRadius: 22,
    padding: 23,
    alignItems: "center",
    marginBottom: 25,
  },

  avatar: {
    width: 76,
    height: 76,
    borderRadius: 40,
    backgroundColor: "#263842",
    borderWidth: 1,
    borderColor: C.gold,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },

  profileName: {
    color: C.white,
    fontSize: 21,
    fontWeight: "800",
    textAlign: "center",
  },

  profileEmail: {
    color: "#D0D5D5",
    fontSize: 12,
    marginTop: 7,
    textAlign: "center",
  },

  accountType: {
    width: "100%",
    backgroundColor: "#1B2B34",
    borderRadius: 13,
    padding: 13,
    marginTop: 20,
  },

  accountTypeLabel: {
    color: C.goldLight,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.5,
  },

  accountTypeValue: {
    color: C.white,
    fontSize: 14,
    fontWeight: "800",
    textTransform: "capitalize",
    marginTop: 5,
  },

  profileSectionTitle: {
    color: C.muted,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.5,
    marginBottom: 11,
  },

  settingsCard: {
    backgroundColor: C.white,
    borderRadius: 17,
    paddingHorizontal: 15,
    borderWidth: 1,
    borderColor: C.line,
  },

  settingsRow: {
    flexDirection: "row",
    alignItems: "center",
    paddingVertical: 16,
    gap: 12,
  },

  settingsIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#F4EFE4",
    alignItems: "center",
    justifyContent: "center",
  },

  settingsTitle: {
    color: C.navy,
    fontSize: 13,
    fontWeight: "800",
  },

  settingsDescription: {
    color: C.muted,
    fontSize: 11,
    lineHeight: 17,
    marginTop: 4,
  },

  settingsDivider: {
    height: 1,
    backgroundColor: C.line,
  },

  signOutButton: {
    minHeight: 55,
    backgroundColor: C.navy,
    borderRadius: 15,
    marginTop: 22,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },

  signOutButtonText: {
    color: C.white,
    fontSize: 14,
    fontWeight: "800",
  },

  versionText: {
    color: C.muted,
    fontSize: 9,
    letterSpacing: 1.4,
    textAlign: "center",
    marginTop: 25,
  },

  // Profile error state.
  accountError: {
    flex: 1,
    padding: 28,
    justifyContent: "center",
    alignItems: "center",
  },

  errorTitle: {
    color: C.navy,
    fontSize: 21,
    fontWeight: "800",
    textAlign: "center",
    marginTop: 20,
  },

  errorDescription: {
    color: C.muted,
    fontSize: 13,
    lineHeight: 21,
    textAlign: "center",
    marginTop: 10,
  },

  primaryButton: {
    width: "100%",
    minHeight: 52,
    backgroundColor: C.navy,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 25,
  },

  primaryButtonText: {
    color: C.white,
    fontWeight: "800",
    fontSize: 13,
  },

  errorSignOut: {
    padding: 15,
    marginTop: 8,
  },

  errorSignOutText: {
    color: C.navy,
    fontWeight: "700",
  },

  // Bottom navigation.
  bottomNav: {
    minHeight: 70,
    backgroundColor: C.navy,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-around",
    paddingHorizontal: 8,
    paddingTop: 5,
    paddingBottom: 5,
    borderTopWidth: 1,
    borderTopColor: "#26343B",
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
    backgroundColor: "#263842",
  },

  scanTabIcon: {
    width: 51,
    height: 51,
    borderRadius: 27,
    backgroundColor: C.gold,
    marginTop: -22,
    borderWidth: 4,
    borderColor: C.bg,
  },

  navLabel: {
    color: "#BFC5C7",
    fontSize: 10,
    marginTop: 3,
  },

  navLabelActive: {
    color: C.goldLight,
    fontWeight: "800",
  },

  activeIndicator: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: C.gold,
    marginTop: 3,
  },
});
