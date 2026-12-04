
import React from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
} from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";

import { C, ScanRecord } from "./components";

type Props = {
  records: ScanRecord[];
  fullName: string;
  email: string;
  role: string;
  onSignOut: () => void;
};

export default function ProfileDashboard({
  records,
  fullName,
  email,
  role,
  onSignOut,
}: Props) {
  const total = records.length;

  const verified = records.filter(
    (item) => item.status === "VERIFIED"
  ).length;

  const suspicious = records.filter(
    (item) => item.status === "SUSPICIOUS"
  ).length;

  const unverified = records.filter(
    (item) => item.status === "UNVERIFIED"
  ).length;

  // Identify the most frequently scanned beverage.
  const beverageScans = records.filter((item) => {
    const category = item.category.toLowerCase();

    return (
      category.includes("beverage") ||
      category.includes("drink") ||
      category.includes("juice")
    );
  });

  const beverageCounts: Record<string, number> = {};

  beverageScans.forEach((item) => {
    beverageCounts[item.name] =
      (beverageCounts[item.name] || 0) + 1;
  });

  const favouriteBeverage = Object.entries(beverageCounts)
    .sort((a, b) => b[1] - a[1])[0];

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

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.profileCard}>
        <View style={styles.avatar}>
          <Ionicons
            name="person"
            size={35}
            color={C.goldLight}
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
            {role.toUpperCase()} ACCOUNT
          </Text>
        </View>
      </View>

      <View style={styles.sectionHeading}>
        <Text style={styles.sectionTitle}>YOUR ACTIVITY</Text>
        <Text style={styles.sectionSubtitle}>
          Based on your saved VERITY scans
        </Text>
      </View>

      <View style={styles.statsGrid}>
        <StatCard
          label="Total scans"
          value={total}
          icon="scan-outline"
        />

        <StatCard
          label="Verified"
          value={verified}
          icon="shield-checkmark-outline"
        />

        <StatCard
          label="Suspicious"
          value={suspicious}
          icon="alert-circle-outline"
        />

        <StatCard
          label="Unverified"
          value={unverified}
          icon="help-circle-outline"
        />
      </View>

      <View style={styles.favouriteCard}>
        <View style={styles.favouriteIcon}>
          <MaterialCommunityIcons
            name="cup-water"
            size={27}
            color={C.gold}
          />
        </View>

        <View style={{ flex: 1 }}>
          <Text style={styles.cardEyebrow}>
            YOUR MOST SCANNED BEVERAGE
          </Text>

          <Text style={styles.favouriteName}>
            {favouriteBeverage
              ? favouriteBeverage[0]
              : "Not enough scan data"}
          </Text>

          <Text style={styles.cardDescription}>
            {favouriteBeverage
              ? `Scanned ${favouriteBeverage[1]} time${favouriteBeverage[1] === 1 ? "" : "s"}.`
              : "Scan beverages with VERITY to discover your most frequently scanned drink."}
          </Text>
        </View>
      </View>

      <View style={styles.reportCard}>
        <View style={styles.reportIcon}>
          <Ionicons
            name="flag-outline"
            size={23}
            color={C.gold}
          />
        </View>

        <View style={{ flex: 1 }}>
          <Text style={styles.reportTitle}>
            Product reports
          </Text>

          <Text style={styles.reportDescription}>
            Report tracking is not connected yet. Your report
            count will appear here when the reporting service
            is integrated.
          </Text>
        </View>

        <Text style={styles.pending}>PENDING</Text>
      </View>

      <Text style={styles.sectionTitle}>ACCOUNT SETTINGS</Text>

      <View style={styles.settingsCard}>
        <View style={styles.settingsRow}>
          <Ionicons
            name="shield-checkmark-outline"
            size={22}
            color={C.gold}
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
            color={C.gold}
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

      <TouchableOpacity
        style={styles.signOut}
        activeOpacity={0.8}
        onPress={onSignOut}
      >
        <Ionicons
          name="log-out-outline"
          size={21}
          color={C.white}
        />
        <Text style={styles.signOutText}>Sign out</Text>
      </TouchableOpacity>

      <Text style={styles.footer}>
        VERITY · FOOD AUTHENTICATION
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: C.bg,
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  profileCard: {
    backgroundColor: C.navy,
    borderRadius: 23,
    padding: 24,
    alignItems: "center",
    marginBottom: 27,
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
  name: {
    color: C.white,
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
    backgroundColor: "#263842",
    borderRadius: 20,
    paddingHorizontal: 15,
    paddingVertical: 8,
    marginTop: 17,
  },
  roleText: {
    color: C.goldLight,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1,
  },
  sectionHeading: {
    marginBottom: 14,
  },
  sectionTitle: {
    color: C.navy,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1.1,
    marginBottom: 6,
  },
  sectionSubtitle: {
    color: C.muted,
    fontSize: 11,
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
    backgroundColor: C.white,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: C.line,
    padding: 14,
    marginBottom: 12,
  },
  statIcon: {
    width: 35,
    height: 35,
    borderRadius: 11,
    backgroundColor: "#F4EFE4",
    alignItems: "center",
    justifyContent: "center",
  },
  statValue: {
    color: C.navy,
    fontSize: 25,
    fontWeight: "800",
    marginTop: 9,
  },
  statLabel: {
    color: C.muted,
    fontSize: 11,
    marginTop: 3,
  },
  favouriteCard: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    padding: 17,
    backgroundColor: C.navy,
    borderRadius: 18,
    marginBottom: 14,
  },
  favouriteIcon: {
    width: 49,
    height: 49,
    borderRadius: 15,
    backgroundColor: "#263842",
    alignItems: "center",
    justifyContent: "center",
  },
  cardEyebrow: {
    color: C.goldLight,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 0.8,
  },
  favouriteName: {
    color: C.white,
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
    backgroundColor: C.white,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: C.line,
    marginBottom: 25,
  },
  reportIcon: {
    width: 40,
    height: 40,
    borderRadius: 12,
    backgroundColor: "#F4EFE4",
    alignItems: "center",
    justifyContent: "center",
  },
  reportTitle: {
    color: C.navy,
    fontSize: 13,
    fontWeight: "800",
  },
  reportDescription: {
    color: C.muted,
    fontSize: 10,
    lineHeight: 16,
    marginTop: 5,
  },
  pending: {
    color: C.gold,
    fontSize: 8,
    fontWeight: "800",
  },
  settingsCard: {
    backgroundColor: C.white,
    borderRadius: 17,
    paddingHorizontal: 16,
    borderWidth: 1,
    borderColor: C.line,
    marginTop: 10,
  },
  settingsRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
    paddingVertical: 17,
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
  separator: {
    height: 1,
    backgroundColor: C.line,
  },
  signOut: {
    minHeight: 55,
    backgroundColor: C.navy,
    borderRadius: 15,
    marginTop: 22,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  signOutText: {
    color: C.white,
    fontSize: 14,
    fontWeight: "800",
  },
  footer: {
    color: C.muted,
    fontSize: 9,
    letterSpacing: 1.4,
    textAlign: "center",
    marginTop: 25,
  },
});
