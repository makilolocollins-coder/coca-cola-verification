
import React, { useCallback, useEffect, useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
  Linking,
} from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";
import * as Location from "expo-location";

import { supabase } from "../supabase";
import { useTheme, ThemeMode } from "../theme-context";
import {
  ConsumerHistoryRecord,
  calculateConsumerActivity,
  calculateMostScannedBeverageBrand,
} from "../consumer-data";

type Props = {
  historyRecords: ConsumerHistoryRecord[];
  fullName: string;
  email: string;
  role: string;
  reportsSubmitted?: number;
  onSignOut: () => void;
};

const THEME_OPTIONS: {
  value: ThemeMode;
  label: string;
  icon: keyof typeof Ionicons.glyphMap;
}[] = [
  { value: "light", label: "Light", icon: "sunny-outline" },
  { value: "dark", label: "Dark", icon: "moon-outline" },
  { value: "system", label: "System", icon: "phone-portrait-outline" },
];

export default function ProfileDashboard({
  historyRecords,
  fullName,
  email,
  role,
  reportsSubmitted = 0,
  onSignOut,
}: Props) {
  const { mode, resolvedMode, colors, setMode } = useTheme();
  const styles = createStyles(colors, resolvedMode);

  const [locationLabel, setLocationLabel] = useState(
    "Location not detected"
  );
  const [locationLoading, setLocationLoading] = useState(false);
  const [permissionStatus, setPermissionStatus] = useState("unknown");
  const [showScanLocation, setShowScanLocation] = useState(false);
  const [preferenceLoading, setPreferenceLoading] = useState(true);
  const [savingPreference, setSavingPreference] = useState(false);
  const [savingTheme, setSavingTheme] = useState(false);

  const stats = calculateConsumerActivity(
    historyRecords,
    reportsSubmitted
  );

  const beverage = calculateMostScannedBeverageBrand(
    historyRecords
  );

  const loadPreference = useCallback(async () => {
    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) return;

      const { data, error } = await supabase
        .from("consumer_preferences")
        .select("show_scan_location")
        .eq("user_id", user.id)
        .maybeSingle();

      if (error) throw error;

      setShowScanLocation(
        Boolean(data?.show_scan_location)
      );
    } catch (error) {
      console.error(
        "VERITY profile preference error:",
        error
      );
    } finally {
      setPreferenceLoading(false);
    }
  }, []);

  const refreshPermission = useCallback(async () => {
    try {
      const permission =
        await Location.getForegroundPermissionsAsync();

      setPermissionStatus(permission.status);
    } catch (error) {
      console.error(
        "VERITY location permission error:",
        error
      );

      setPermissionStatus("unknown");
    }
  }, []);

  const detectProfileLocation = useCallback(async () => {
    setLocationLoading(true);

    try {
      let permission =
        await Location.getForegroundPermissionsAsync();

      if (!permission.granted) {
        permission =
          await Location.requestForegroundPermissionsAsync();
      }

      setPermissionStatus(permission.status);

      if (!permission.granted) {
        setLocationLabel(
          "Location permission not granted"
        );
        return;
      }

      const position =
        await Location.getCurrentPositionAsync({
          accuracy: Location.Accuracy.Balanced,
        });

      const places = await Location.reverseGeocodeAsync({
        latitude: position.coords.latitude,
        longitude: position.coords.longitude,
      });

      const place = places[0];

      if (place) {
        const parts = [
          place.name,
          place.street,
          place.district,
          place.city,
          place.region,
        ].filter(Boolean);

        setLocationLabel(
          [...new Set(parts)].join(", ") ||
            "Location detected"
        );
      } else {
        setLocationLabel("Location detected");
      }
    } catch (error) {
      console.error(
        "VERITY profile location error:",
        error
      );

      setLocationLabel(
        "Unable to detect location. Try again."
      );
    } finally {
      setLocationLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPreference();
    void refreshPermission();
  }, [loadPreference, refreshPermission]);

  const changeTheme = async (nextMode: ThemeMode) => {
    if (nextMode === mode || savingTheme) return;

    setSavingTheme(true);

    try {
      await setMode(nextMode);
    } catch (error) {
      console.error("VERITY theme update error:", error);

      Alert.alert(
        "Theme not saved",
        "Your appearance preference could not be saved. Please try again."
      );
    } finally {
      setSavingTheme(false);
    }
  };

  const toggleScanLocation = async () => {
    const nextValue = !showScanLocation;

    setSavingPreference(true);

    try {
      const {
        data: { user },
      } = await supabase.auth.getUser();

      if (!user) {
        throw new Error("Please sign in again.");
      }

      const { error } = await supabase
        .from("consumer_preferences")
        .upsert(
          {
            user_id: user.id,
            show_scan_location: nextValue,
            updated_at: new Date().toISOString(),
          },
          { onConflict: "user_id" }
        );

      if (error) throw error;

      setShowScanLocation(nextValue);
    } catch (error) {
      console.error(
        "VERITY preference update error:",
        error
      );

      Alert.alert(
        "Could not save setting",
        "Your location visibility preference was not changed. Please try again."
      );
    } finally {
      setSavingPreference(false);
    }
  };

  const StatCard = ({
    label,
    value,
    icon,
  }: {
    label: string;
    value: number;
    icon: keyof typeof Ionicons.glyphMap;
  }) => (
    <View style={styles.statCard}>
      <View style={styles.statIcon}>
        <Ionicons
          name={icon}
          size={20}
          color={colors.gold}
        />
      </View>

      <Text style={styles.statValue}>{value}</Text>
      <Text style={styles.statLabel}>{label}</Text>
    </View>
  );

  const beverageTitle =
    beverage.status === "winner"
      ? beverage.brand || "Not enough scan history yet"
      : beverage.status === "tie"
        ? "No clear favourite yet"
        : "Not enough scan history yet";

  const beverageDescription =
    beverage.status === "winner"
      ? `Most frequently scanned beverage brand, with ${beverage.count} completed scan${beverage.count === 1 ? "" : "s"}.`
      : beverage.status === "tie"
        ? "Two or more beverage brands have the same highest scan count."
        : "Your saved history does not yet contain enough eligible beverage scans.";

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      {/* PROFILE HEADER */}
      <View style={styles.profileCard}>
        <View style={styles.avatar}>
          <Ionicons
            name="person"
            size={35}
            color={colors.goldLight}
          />
        </View>

        <Text style={styles.name}>
          {fullName || "VERITY User"}
        </Text>

        <Text style={styles.email}>
          {email || "Email unavailable"}
        </Text>

        <View style={styles.roleBadge}>
          <Text style={styles.roleText}>
            {String(role || "consumer").toUpperCase()} ACCOUNT
          </Text>
        </View>
      </View>

      {/* APPEARANCE */}
      <View style={styles.sectionHeading}>
        <Text style={styles.sectionTitle}>APPEARANCE</Text>
        <Text style={styles.sectionSubtitle}>
          Choose how VERITY looks on your device.
        </Text>
      </View>

      <View style={styles.appearanceCard}>
        <View style={styles.appearanceHeader}>
          <View style={styles.appearanceIcon}>
            <Ionicons
              name="color-palette-outline"
              size={21}
              color={colors.gold}
            />
          </View>

          <View style={{ flex: 1 }}>
            <Text style={styles.settingsTitle}>
              App theme
            </Text>
            <Text style={styles.settingsDescription}>
              Select your preferred appearance.
            </Text>
          </View>
        </View>

        <View style={styles.themeOptions}>
          {THEME_OPTIONS.map((option) => {
            const selected = mode === option.value;

            return (
              <TouchableOpacity
                key={option.value}
                style={[
                  styles.themeOption,
                  selected && styles.themeOptionSelected,
                ]}
                onPress={() => changeTheme(option.value)}
                disabled={savingTheme}
                activeOpacity={0.8}
                accessibilityRole="button"
                accessibilityState={{ selected }}
              >
                <Ionicons
                  name={option.icon}
                  size={19}
                  color={
                    selected
                      ? colors.goldText
                      : colors.textSecondary
                  }
                />

                <Text
                  style={[
                    styles.themeOptionText,
                    selected && styles.themeOptionTextSelected,
                  ]}
                >
                  {option.label}
                </Text>

                {selected && (
                  <Ionicons
                    name="checkmark-circle"
                    size={16}
                    color={colors.gold}
                  />
                )}
              </TouchableOpacity>
            );
          })}
        </View>

        {savingTheme && (
          <View style={styles.themeSaving}>
            <ActivityIndicator
              size="small"
              color={colors.gold}
            />
            <Text style={styles.settingsDescription}>
              Saving appearance...
            </Text>
          </View>
        )}

        <Text style={styles.themeHint}>
          Currently using {resolvedMode} appearance.
        </Text>
      </View>

      {/* ACTIVITY */}
      <View style={styles.sectionHeading}>
        <Text style={styles.sectionTitle}>
          YOUR ACTIVITY
        </Text>
        <Text style={styles.sectionSubtitle}>
          Based on your saved VERITY records
        </Text>
      </View>

      <View style={styles.statsGrid}>
        <StatCard
          label="Total scans"
          value={stats.totalScans}
          icon="scan-outline"
        />

        <StatCard
          label="Verified"
          value={stats.verifiedScans}
          icon="shield-checkmark-outline"
        />

        <StatCard
          label="Suspicious"
          value={stats.suspiciousScans}
          icon="alert-circle-outline"
        />

        <StatCard
          label="Unverified"
          value={stats.unverifiedScans}
          icon="help-circle-outline"
        />
      </View>

      {/* MOST SCANNED BEVERAGE */}
      <View style={styles.favouriteCard}>
        <View style={styles.favouriteIcon}>
          <MaterialCommunityIcons
            name="cup-water"
            size={27}
            color={colors.gold}
          />
        </View>

        <View style={{ flex: 1 }}>
          <Text style={styles.cardEyebrow}>
            MOST SCANNED BEVERAGE BRAND
          </Text>

          <Text style={styles.favouriteName}>
            {beverageTitle}
          </Text>

          <Text style={styles.cardDescription}>
            {beverageDescription}
          </Text>
        </View>
      </View>

      {/* REPORTS */}
      <View style={styles.reportCard}>
        <View style={styles.reportIcon}>
          <Ionicons
            name="flag-outline"
            size={23}
            color={colors.gold}
          />
        </View>

        <View style={{ flex: 1 }}>
          <Text style={styles.reportTitle}>
            Product reports
          </Text>

          <Text style={styles.reportDescription}>
            {reportsSubmitted} report
            {reportsSubmitted === 1 ? "" : "s"} submitted through VERITY.
          </Text>
        </View>

        <Text style={styles.pending}>TOTAL</Text>
      </View>

      {/* LOCATION AND PRIVACY */}
      <Text style={styles.sectionTitle}>
        LOCATION & PRIVACY
      </Text>

      <View style={styles.settingsCard}>
        <View style={styles.locationHeader}>
          <Ionicons
            name="location-outline"
            size={22}
            color={colors.gold}
          />

          <View style={{ flex: 1 }}>
            <Text style={styles.settingsTitle}>
              Current location
            </Text>

            <Text style={styles.settingsDescription}>
              {locationLabel}
            </Text>

            <Text style={styles.permissionText}>
              Permission: {permissionStatus}
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.locationButton}
          onPress={detectProfileLocation}
          disabled={locationLoading}
          activeOpacity={0.8}
        >
          {locationLoading ? (
            <ActivityIndicator color={colors.text} />
          ) : (
            <Ionicons
              name="locate-outline"
              size={18}
              color={colors.text}
            />
          )}

          <Text style={styles.locationButtonText}>
            {locationLoading
              ? "Detecting location..."
              : "Detect my location"}
          </Text>
        </TouchableOpacity>

        {permissionStatus === "denied" && (
          <TouchableOpacity
            style={styles.settingsLink}
            onPress={() => Linking.openSettings()}
          >
            <Text style={styles.settingsLinkText}>
              Open app settings
            </Text>
          </TouchableOpacity>
        )}

        <View style={styles.separator} />

        <View style={styles.preferenceRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.settingsTitle}>
              Show scan location
            </Text>

            <Text style={styles.settingsDescription}>
              Allow your scan location details to be displayed in your profile where available.
            </Text>
          </View>

          <TouchableOpacity
            onPress={toggleScanLocation}
            disabled={savingPreference || preferenceLoading}
            style={[
              styles.toggle,
              showScanLocation
                ? styles.toggleOn
                : styles.toggleOff,
            ]}
            accessibilityRole="switch"
            accessibilityState={{
              checked: showScanLocation,
            }}
          >
            {savingPreference || preferenceLoading ? (
              <ActivityIndicator
                size="small"
                color={colors.text}
              />
            ) : (
              <View
                style={[
                  styles.toggleKnob,
                  showScanLocation
                    ? styles.toggleKnobOn
                    : styles.toggleKnobOff,
                ]}
              />
            )}
          </TouchableOpacity>
        </View>
      </View>

      {/* ACCOUNT SETTINGS */}
      <Text style={styles.sectionTitle}>
        ACCOUNT SETTINGS
      </Text>

      <View style={styles.settingsCard}>
        <View style={styles.settingsRow}>
          <Ionicons
            name="shield-checkmark-outline"
            size={22}
            color={colors.gold}
          />

          <View style={{ flex: 1 }}>
            <Text style={styles.settingsTitle}>
              Account security
            </Text>

            <Text style={styles.settingsDescription}>
              Your account is managed through VERITY authentication.
            </Text>
          </View>
        </View>

        <View style={styles.separator} />

        <View style={styles.settingsRow}>
          <Ionicons
            name="mail-outline"
            size={22}
            color={colors.gold}
          />

          <View style={{ flex: 1 }}>
            <Text style={styles.settingsTitle}>
              Email address
            </Text>

            <Text style={styles.settingsDescription}>
              {email || "Not available"}
            </Text>
          </View>
        </View>
      </View>

      {/* SIGN OUT */}
      <TouchableOpacity
        style={styles.signOut}
        activeOpacity={0.8}
        onPress={onSignOut}
      >
        <Ionicons
          name="log-out-outline"
          size={21}
          color="#FFFFFF"
        />

        <Text style={styles.signOutText}>
          Sign out
        </Text>
      </TouchableOpacity>

      <Text style={styles.footer}>
        VERITY · FOOD PRODUCT INTELLIGENCE
      </Text>
    </ScrollView>
  );
}

function createStyles(
  colors: ReturnType<typeof useTheme>["colors"],
  resolvedMode: "light" | "dark"
) {
  const dark = resolvedMode === "dark";

  return StyleSheet.create({
    page: {
      flex: 1,
      backgroundColor: colors.bg,
    },

    content: {
      padding: 20,
      paddingBottom: 40,
    },

    profileCard: {
      backgroundColor: colors.navy,
      borderRadius: 23,
      padding: 24,
      alignItems: "center",
      marginBottom: 27,
    },

    avatar: {
      width: 76,
      height: 76,
      borderRadius: 40,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.gold,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 14,
    },

    name: {
      color: dark ? "#FFFFFF" : "#FFFFFF",
      fontSize: 21,
      fontWeight: "800",
      textAlign: "center",
    },

    email: {
      color: "#D0D5D5",
      fontSize: 12,
      marginTop: 7,
    },

    roleBadge: {
      backgroundColor: colors.surface,
      borderRadius: 20,
      paddingHorizontal: 15,
      paddingVertical: 8,
      marginTop: 17,
    },

    roleText: {
      color: colors.goldLight,
      fontSize: 9,
      fontWeight: "800",
      letterSpacing: 1,
    },

    sectionHeading: {
      marginBottom: 14,
    },

    sectionTitle: {
      color: colors.text,
      fontSize: 12,
      fontWeight: "800",
      letterSpacing: 1.1,
      marginBottom: 10,
    },

    sectionSubtitle: {
      color: colors.muted,
      fontSize: 11,
    },

    appearanceCard: {
      backgroundColor: colors.card,
      borderRadius: 17,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
      marginBottom: 25,
    },

    appearanceHeader: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      marginBottom: 17,
    },

    appearanceIcon: {
      width: 42,
      height: 42,
      borderRadius: 13,
      backgroundColor: colors.surface,
      alignItems: "center",
      justifyContent: "center",
    },

    themeOptions: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
    },

    themeOption: {
      flexGrow: 1,
      flexBasis: "29%",
      minHeight: 43,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      paddingHorizontal: 8,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 5,
    },

    themeOptionSelected: {
      borderColor: colors.gold,
      backgroundColor: dark ? "#26313A" : "#F4EBD9",
    },

    themeOptionText: {
      color: colors.textSecondary,
      fontSize: 11,
      fontWeight: "700",
    },

    themeOptionTextSelected: {
      color: colors.goldText,
      fontWeight: "800",
    },

    themeSaving: {
      flexDirection: "row",
      alignItems: "center",
      gap: 9,
      marginTop: 13,
    },

    themeHint: {
      color: colors.muted,
      fontSize: 10,
      marginTop: 13,
    },

    statsGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "space-between",
      marginBottom: 18,
    },

    statCard: {
      width: "48.3%",
      minHeight: 125,
      backgroundColor: colors.card,
      borderRadius: 17,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 14,
      marginBottom: 12,
    },

    statIcon: {
      width: 35,
      height: 35,
      borderRadius: 11,
      backgroundColor: colors.surface,
      alignItems: "center",
      justifyContent: "center",
    },

    statValue: {
      color: colors.text,
      fontSize: 25,
      fontWeight: "800",
      marginTop: 9,
    },

    statLabel: {
      color: colors.muted,
      fontSize: 11,
      marginTop: 3,
    },

    favouriteCard: {
      flexDirection: "row",
      alignItems: "center",
      gap: 13,
      padding: 17,
      backgroundColor: colors.navy,
      borderRadius: 18,
      marginBottom: 14,
    },

    favouriteIcon: {
      width: 49,
      height: 49,
      borderRadius: 15,
      backgroundColor: colors.surface,
      alignItems: "center",
      justifyContent: "center",
    },

    cardEyebrow: {
      color: colors.goldLight,
      fontSize: 9,
      fontWeight: "800",
      letterSpacing: 0.8,
    },

    favouriteName: {
      color: "#FFFFFF",
      fontSize: 16,
      fontWeight: "800",
      marginTop: 6,
    },

    cardDescription: {
      color: "#D0D5D5",
      fontSize: 10,
      lineHeight: 16,
      marginTop: 5,
    },

    reportCard: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 12,
      padding: 16,
      backgroundColor: colors.card,
      borderRadius: 17,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 25,
    },

    reportIcon: {
      width: 40,
      height: 40,
      borderRadius: 12,
      backgroundColor: colors.surface,
      alignItems: "center",
      justifyContent: "center",
    },

    reportTitle: {
      color: colors.text,
      fontSize: 13,
      fontWeight: "800",
    },

    reportDescription: {
      color: colors.muted,
      fontSize: 10,
      lineHeight: 16,
      marginTop: 5,
    },

    pending: {
      color: colors.gold,
      fontSize: 8,
      fontWeight: "800",
    },

    settingsCard: {
      backgroundColor: colors.card,
      borderRadius: 17,
      paddingHorizontal: 16,
      borderWidth: 1,
      borderColor: colors.border,
      marginTop: 10,
      marginBottom: 25,
    },

    locationHeader: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 13,
      paddingTop: 17,
    },

    settingsRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 13,
      paddingVertical: 17,
    },

    settingsTitle: {
      color: colors.text,
      fontSize: 13,
      fontWeight: "800",
    },

    settingsDescription: {
      color: colors.textSecondary,
      fontSize: 11,
      lineHeight: 17,
      marginTop: 4,
    },

    permissionText: {
      color: colors.muted,
      fontSize: 10,
      marginTop: 5,
      textTransform: "capitalize",
    },

    locationButton: {
      minHeight: 44,
      borderRadius: 11,
      borderWidth: 1,
      borderColor: colors.border,
      backgroundColor: colors.surface,
      marginTop: 13,
      marginBottom: 12,
      flexDirection: "row",
      justifyContent: "center",
      alignItems: "center",
      gap: 8,
    },

    locationButtonText: {
      color: colors.text,
      fontSize: 11,
      fontWeight: "800",
    },

    settingsLink: {
      paddingVertical: 8,
    },

    settingsLinkText: {
      color: colors.gold,
      fontSize: 11,
      fontWeight: "800",
    },

    separator: {
      height: 1,
      backgroundColor: colors.border,
    },

    preferenceRow: {
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
      paddingVertical: 17,
    },

    toggle: {
      width: 48,
      height: 28,
      borderRadius: 20,
      justifyContent: "center",
      paddingHorizontal: 3,
    },

    toggleOn: {
      backgroundColor: colors.gold,
    },

    toggleOff: {
      backgroundColor: colors.line,
    },

    toggleKnob: {
      width: 22,
      height: 22,
      borderRadius: 11,
      backgroundColor: "#FFFFFF",
    },

    toggleKnobOn: {
      alignSelf: "flex-end",
    },

    toggleKnobOff: {
      alignSelf: "flex-start",
    },

    signOut: {
      minHeight: 55,
      backgroundColor: colors.navy,
      borderRadius: 15,
      marginTop: 22,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "center",
      gap: 10,
    },

    signOutText: {
      color: "#FFFFFF",
      fontSize: 14,
      fontWeight: "800",
    },

    footer: {
      color: colors.muted,
      fontSize: 9,
      letterSpacing: 1.4,
      textAlign: "center",
      marginTop: 25,
    },
  });
}
