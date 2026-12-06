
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

import { C } from "./components";
import { supabase } from "../supabase";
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

export default function ProfileDashboard({
  historyRecords,
  fullName,
  email,
  role,
  reportsSubmitted = 0,
  onSignOut,
}: Props) {
  const [locationLabel, setLocationLabel] = useState("Location not detected");
  const [locationLoading, setLocationLoading] = useState(false);
  const [permissionStatus, setPermissionStatus] = useState("unknown");
  const [showScanLocation, setShowScanLocation] = useState(false);
  const [preferenceLoading, setPreferenceLoading] = useState(true);
  const [savingPreference, setSavingPreference] = useState(false);

  const stats = calculateConsumerActivity(
    historyRecords,
    reportsSubmitted
  );
  const beverage = calculateMostScannedBeverageBrand(historyRecords);

  const loadPreference = useCallback(async () => {
    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      const { data, error } = await supabase
        .from("consumer_preferences")
        .select("show_scan_location")
        .eq("user_id", user.id)
        .maybeSingle();

      if (error) throw error;
      setShowScanLocation(Boolean(data?.show_scan_location));
    } catch (error) {
      console.error("VERITY profile preference error:", error);
    } finally {
      setPreferenceLoading(false);
    }
  }, []);

  const refreshPermission = useCallback(async () => {
    try {
      const permission = await Location.getForegroundPermissionsAsync();
      setPermissionStatus(permission.status);
    } catch (error) {
      console.error("VERITY location permission error:", error);
      setPermissionStatus("unknown");
    }
  }, []);

  const detectProfileLocation = useCallback(async () => {
    setLocationLoading(true);
    try {
      let permission = await Location.getForegroundPermissionsAsync();

      if (!permission.granted) {
        permission = await Location.requestForegroundPermissionsAsync();
      }

      setPermissionStatus(permission.status);

      if (!permission.granted) {
        setLocationLabel("Location permission not granted");
        return;
      }

      const position = await Location.getCurrentPositionAsync({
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
          [...new Set(parts)].join(", ") || "Location detected"
        );
      } else {
        setLocationLabel("Location detected");
      }
    } catch (error) {
      console.error("VERITY profile location error:", error);
      setLocationLabel("Unable to detect location. Try again.");
    } finally {
      setLocationLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadPreference();
    void refreshPermission();
  }, [loadPreference, refreshPermission]);

  const toggleScanLocation = async () => {
    const nextValue = !showScanLocation;
    setSavingPreference(true);

    try {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) throw new Error("Please sign in again.");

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
      console.error("VERITY preference update error:", error);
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
        <Ionicons name={icon} size={20} color={C.gold} />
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
      <View style={styles.profileCard}>
        <View style={styles.avatar}>
          <Ionicons name="person" size={35} color={C.goldLight} />
        </View>
        <Text style={styles.name}>{fullName || "VERITY User"}</Text>
        <Text style={styles.email}>{email || "Email unavailable"}</Text>
        <View style={styles.roleBadge}>
          <Text style={styles.roleText}>
            {String(role || "consumer").toUpperCase()} ACCOUNT
          </Text>
        </View>
      </View>

      <View style={styles.sectionHeading}>
        <Text style={styles.sectionTitle}>YOUR ACTIVITY</Text>
        <Text style={styles.sectionSubtitle}>
          Based on your saved VERITY records
        </Text>
      </View>

      <View style={styles.statsGrid}>
        <StatCard label="Total scans" value={stats.totalScans} icon="scan-outline" />
        <StatCard label="Verified" value={stats.verifiedScans} icon="shield-checkmark-outline" />
        <StatCard label="Suspicious" value={stats.suspiciousScans} icon="alert-circle-outline" />
        <StatCard label="Unverified" value={stats.unverifiedScans} icon="help-circle-outline" />
      </View>

      <View style={styles.favouriteCard}>
        <View style={styles.favouriteIcon}>
          <MaterialCommunityIcons name="cup-water" size={27} color={C.gold} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.cardEyebrow}>MOST SCANNED BEVERAGE BRAND</Text>
          <Text style={styles.favouriteName}>{beverageTitle}</Text>
          <Text style={styles.cardDescription}>{beverageDescription}</Text>
        </View>
      </View>

      <View style={styles.reportCard}>
        <View style={styles.reportIcon}>
          <Ionicons name="flag-outline" size={23} color={C.gold} />
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.reportTitle}>Product reports</Text>
          <Text style={styles.reportDescription}>
            {reportsSubmitted} report{reportsSubmitted === 1 ? "" : "s"} submitted through VERITY.
          </Text>
        </View>
        <Text style={styles.pending}>TOTAL</Text>
      </View>

      <Text style={styles.sectionTitle}>LOCATION & PRIVACY</Text>
      <View style={styles.settingsCard}>
        <View style={styles.locationHeader}>
          <Ionicons name="location-outline" size={22} color={C.gold} />
          <View style={{ flex: 1 }}>
            <Text style={styles.settingsTitle}>Current location</Text>
            <Text style={styles.settingsDescription}>{locationLabel}</Text>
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
            <ActivityIndicator color={C.navy} />
          ) : (
            <Ionicons name="locate-outline" size={18} color={C.navy} />
          )}
          <Text style={styles.locationButtonText}>
            {locationLoading ? "Detecting location..." : "Detect my location"}
          </Text>
        </TouchableOpacity>

        {permissionStatus === "denied" && (
          <TouchableOpacity
            style={styles.settingsLink}
            onPress={() => Linking.openSettings()}
          >
            <Text style={styles.settingsLinkText}>Open app settings</Text>
          </TouchableOpacity>
        )}

        <View style={styles.separator} />

        <View style={styles.preferenceRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.settingsTitle}>Show scan location</Text>
            <Text style={styles.settingsDescription}>
              Allow your scan location details to be displayed in your profile where available.
            </Text>
          </View>
          <TouchableOpacity
            onPress={toggleScanLocation}
            disabled={savingPreference || preferenceLoading}
            style={[
              styles.toggle,
              showScanLocation ? styles.toggleOn : styles.toggleOff,
            ]}
            accessibilityRole="switch"
            accessibilityState={{ checked: showScanLocation }}
          >
            {savingPreference || preferenceLoading ? (
              <ActivityIndicator size="small" color={C.navy} />
            ) : (
              <View
                style={[
                  styles.toggleKnob,
                  showScanLocation ? styles.toggleKnobOn : styles.toggleKnobOff,
                ]}
              />
            )}
          </TouchableOpacity>
        </View>
      </View>

      <Text style={styles.sectionTitle}>ACCOUNT SETTINGS</Text>
      <View style={styles.settingsCard}>
        <View style={styles.settingsRow}>
          <Ionicons name="shield-checkmark-outline" size={22} color={C.gold} />
          <View style={{ flex: 1 }}>
            <Text style={styles.settingsTitle}>Account security</Text>
            <Text style={styles.settingsDescription}>
              Your account is managed through VERITY authentication.
            </Text>
          </View>
        </View>
        <View style={styles.separator} />
        <View style={styles.settingsRow}>
          <Ionicons name="mail-outline" size={22} color={C.gold} />
          <View style={{ flex: 1 }}>
            <Text style={styles.settingsTitle}>Email address</Text>
            <Text style={styles.settingsDescription}>{email || "Not available"}</Text>
          </View>
        </View>
      </View>

      <TouchableOpacity style={styles.signOut} activeOpacity={0.8} onPress={onSignOut}>
        <Ionicons name="log-out-outline" size={21} color={C.white} />
        <Text style={styles.signOutText}>Sign out</Text>
      </TouchableOpacity>

      <Text style={styles.footer}>VERITY · FOOD PRODUCT INTELLIGENCE</Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: { flex: 1, backgroundColor: C.bg },
  content: { padding: 20, paddingBottom: 40 },
  profileCard: {
    backgroundColor: C.navy,
    borderRadius: 23,
    padding: 24,
    alignItems: "center",
    marginBottom: 27,
  },
  avatar: {
    width: 76, height: 76, borderRadius: 40,
    backgroundColor: "#263842", borderWidth: 1, borderColor: C.gold,
    alignItems: "center", justifyContent: "center", marginBottom: 14,
  },
  name: { color: C.white, fontSize: 21, fontWeight: "800", textAlign: "center" },
  email: { color: "#D0D5D5", fontSize: 12, marginTop: 7 },
  roleBadge: {
    backgroundColor: "#263842", borderRadius: 20,
    paddingHorizontal: 15, paddingVertical: 8, marginTop: 17,
  },
  roleText: { color: C.goldLight, fontSize: 9, fontWeight: "800", letterSpacing: 1 },
  sectionHeading: { marginBottom: 14 },
  sectionTitle: {
    color: C.navy, fontSize: 12, fontWeight: "800",
    letterSpacing: 1.1, marginBottom: 10,
  },
  sectionSubtitle: { color: C.muted, fontSize: 11 },
  statsGrid: {
    flexDirection: "row", flexWrap: "wrap",
    justifyContent: "space-between", marginBottom: 18,
  },
  statCard: {
    width: "48.3%", minHeight: 125, backgroundColor: C.white,
    borderRadius: 17, borderWidth: 1, borderColor: C.line,
    padding: 14, marginBottom: 12,
  },
  statIcon: {
    width: 35, height: 35, borderRadius: 11,
    backgroundColor: "#F4EFE4", alignItems: "center", justifyContent: "center",
  },
  statValue: { color: C.navy, fontSize: 25, fontWeight: "800", marginTop: 9 },
  statLabel: { color: C.muted, fontSize: 11, marginTop: 3 },
  favouriteCard: {
    flexDirection: "row", alignItems: "center", gap: 13,
    padding: 17, backgroundColor: C.navy, borderRadius: 18, marginBottom: 14,
  },
  favouriteIcon: {
    width: 49, height: 49, borderRadius: 15,
    backgroundColor: "#263842", alignItems: "center", justifyContent: "center",
  },
  cardEyebrow: { color: C.goldLight, fontSize: 9, fontWeight: "800", letterSpacing: 0.8 },
  favouriteName: { color: C.white, fontSize: 16, fontWeight: "800", marginTop: 6 },
  cardDescription: { color: "#D0D5D5", fontSize: 10, lineHeight: 16, marginTop: 5 },
  reportCard: {
    flexDirection: "row", alignItems: "flex-start", gap: 12,
    padding: 16, backgroundColor: C.white, borderRadius: 17,
    borderWidth: 1, borderColor: C.line, marginBottom: 25,
  },
  reportIcon: {
    width: 40, height: 40, borderRadius: 12,
    backgroundColor: "#F4EFE4", alignItems: "center", justifyContent: "center",
  },
  reportTitle: { color: C.navy, fontSize: 13, fontWeight: "800" },
  reportDescription: { color: C.muted, fontSize: 10, lineHeight: 16, marginTop: 5 },
  pending: { color: C.gold, fontSize: 8, fontWeight: "800" },
  settingsCard: {
    backgroundColor: C.white, borderRadius: 17,
    paddingHorizontal: 16, borderWidth: 1, borderColor: C.line,
    marginTop: 10, marginBottom: 25,
  },
  locationHeader: { flexDirection: "row", alignItems: "flex-start", gap: 13, paddingTop: 17 },
  settingsRow: { flexDirection: "row", alignItems: "center", gap: 13, paddingVertical: 17 },
  settingsTitle: { color: C.navy, fontSize: 13, fontWeight: "800" },
  settingsDescription: { color: C.muted, fontSize: 11, lineHeight: 17, marginTop: 4 },
  permissionText: { color: C.muted, fontSize: 10, marginTop: 5, textTransform: "capitalize" },
  locationButton: {
    minHeight: 42, borderRadius: 11, borderWidth: 1,
    borderColor: C.line, marginTop: 13, marginBottom: 12,
    flexDirection: "row", justifyContent: "center", alignItems: "center", gap: 8,
  },
  locationButtonText: { color: C.navy, fontSize: 11, fontWeight: "800" },
  settingsLink: { paddingVertical: 8 },
  settingsLinkText: { color: C.gold, fontSize: 11, fontWeight: "800" },
  separator: { height: 1, backgroundColor: C.line },
  preferenceRow: { flexDirection: "row", alignItems: "center", gap: 12, paddingVertical: 17 },
  toggle: {
    width: 48, height: 28, borderRadius: 20,
    justifyContent: "center", paddingHorizontal: 3,
  },
  toggleOn: { backgroundColor: C.gold },
  toggleOff: { backgroundColor: "#D9DDE0" },
  toggleKnob: { width: 22, height: 22, borderRadius: 11, backgroundColor: C.white },
  toggleKnobOn: { alignSelf: "flex-end" },
  toggleKnobOff: { alignSelf: "flex-start" },
  signOut: {
    minHeight: 55, backgroundColor: C.navy, borderRadius: 15,
    marginTop: 22, flexDirection: "row", alignItems: "center",
    justifyContent: "center", gap: 10,
  },
  signOutText: { color: C.white, fontSize: 14, fontWeight: "800" },
  footer: { color: C.muted, fontSize: 9, letterSpacing: 1.4, textAlign: "center", marginTop: 25 },
});
