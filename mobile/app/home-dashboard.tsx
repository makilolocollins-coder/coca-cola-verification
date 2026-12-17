
import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  ActivityIndicator,
  ScrollView,
  StyleSheet,
} from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";

import {
  categories,
  sections,
  ScanRecord,
  ScreenName,
  ScanRow,
} from "./components";

import { useTheme } from "../theme-context";

type Props = {
  scans: ScanRecord[];
  historyLoading: boolean;
  historyError: string;
  onNavigate: (screen: ScreenName) => void;
  onHistoryRetry: () => void;
  onHistoryRecord: (record: ScanRecord) => void;
};

export default function HomeDashboard({
  scans,
  historyLoading,
  historyError,
  onNavigate,
  onHistoryRetry,
  onHistoryRecord,
}: Props) {
  const { colors, resolvedMode } = useTheme();
  const styles = createStyles(colors, resolvedMode);

  const verifiedCount = scans.filter(
    (item) => item.status === "VERIFIED"
  ).length;

  const checkNeededCount = scans.filter(
    (item) =>
      item.status === "SUSPICIOUS" ||
      item.status === "UNVERIFIED"
  ).length;

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.contentContainer}
      showsVerticalScrollIndicator={false}
      nestedScrollEnabled
    >
      {/* BRAND HEADER */}
      <View style={styles.topBar}>
        <View style={styles.brand}>
          <View style={styles.logo}>
            <MaterialCommunityIcons
              name="shield-check"
              size={27}
              color={colors.gold}
            />
          </View>

          <View>
            <Text style={styles.brandName}>VERITY</Text>
            <Text style={styles.brandCaption}>
              FOOD INTELLIGENCE
            </Text>
          </View>
        </View>

        <TouchableOpacity
          style={styles.notification}
          onPress={() => onNavigate("Alerts")}
          activeOpacity={0.8}
        >
          <Ionicons
            name="notifications-outline"
            size={22}
            color={colors.text}
          />
        </TouchableOpacity>
      </View>

      {/* WELCOME */}
      <View style={styles.welcome}>
        <Text style={styles.welcomeEyebrow}>
          CONSUMER PROTECTION PLATFORM
        </Text>

        <Text style={styles.welcomeTitle}>
          Know what
        </Text>

        <Text style={styles.welcomeGold}>
          you're buying.
        </Text>

        <Text style={styles.welcomeDescription}>
          Make more informed food choices. Identify products
          and check individual product credentials against
          VERITY records.
        </Text>
      </View>

      {/* MAIN SCANNER ACTION */}
      <TouchableOpacity
        style={styles.scanCard}
        onPress={() => onNavigate("Verify")}
        activeOpacity={0.88}
      >
        <View style={styles.scanCardTop}>
          <View style={styles.scanIcon}>
            <MaterialCommunityIcons
              name="line-scan"
              size={34}
              color={colors.navy}
            />
          </View>

          <View style={styles.scanArrow}>
            <Ionicons
              name="arrow-up"
              size={21}
              color={colors.navy}
            />
          </View>
        </View>

        <Text style={styles.scanEyebrow}>
          PRODUCT IDENTIFICATION
        </Text>

        <Text style={styles.scanTitle}>
          Identify a product
        </Text>

        <Text style={styles.scanDescription}>
          Scan its barcode and individual QR credential
          to begin a VERITY check.
        </Text>

        <View style={styles.scanFooter}>
          <Text style={styles.scanFooterText}>
            START IDENTIFICATION
          </Text>

          <Ionicons
            name="arrow-forward"
            size={17}
            color={colors.goldLight}
          />
        </View>
      </TouchableOpacity>

      {/* LIVE ACTIVITY SUMMARY */}
      <View style={styles.statsRow}>
        <TouchableOpacity
          style={styles.statCard}
          onPress={() => onNavigate("History")}
          activeOpacity={0.8}
        >
          <View style={styles.statIcon}>
            <Ionicons
              name="scan-outline"
              size={19}
              color={colors.gold}
            />
          </View>

          <Text style={styles.statValue}>
            {scans.length}
          </Text>

          <Text style={styles.statLabel}>
            TOTAL CHECKS
          </Text>
        </TouchableOpacity>

        <View style={styles.statCard}>
          <View style={styles.statIcon}>
            <Ionicons
              name="shield-checkmark-outline"
              size={19}
              color={colors.gold}
            />
          </View>

          <Text style={styles.statValue}>
            {verifiedCount}
          </Text>

          <Text style={styles.statLabel}>
            VERIFIED
          </Text>
        </View>

        <View style={styles.statCard}>
          <View style={styles.statIcon}>
            <Ionicons
              name="alert-circle-outline"
              size={19}
              color={colors.gold}
            />
          </View>

          <Text style={styles.statValue}>
            {checkNeededCount}
          </Text>

          <Text style={styles.statLabel}>
            CHECK NEEDED
          </Text>
        </View>
      </View>

      {/* EXPLORE */}
      <View style={styles.sectionHeader}>
        <View>
          <Text style={styles.sectionEyebrow}>
            DISCOVER
          </Text>

          <Text style={styles.sectionTitle}>
            Explore VERITY
          </Text>
        </View>
      </View>

      <View style={styles.exploreGrid}>
        {sections.map((item) => (
          <TouchableOpacity
            key={item.screen}
            style={styles.exploreCard}
            onPress={() => onNavigate(item.screen)}
            activeOpacity={0.8}
          >
            <View style={styles.exploreIcon}>
              <MaterialCommunityIcons
                name={item.icon as any}
                size={23}
                color={colors.gold}
              />
            </View>

            <Text style={styles.exploreTitle}>
              {item.title}
            </Text>

            <Text style={styles.exploreDescription}>
              {item.subtitle}
            </Text>

            <View style={styles.exploreArrow}>
              <Ionicons
                name="arrow-forward"
                size={16}
                color={colors.gold}
              />
            </View>
          </TouchableOpacity>
        ))}
      </View>

      {/* PRODUCT CATEGORIES */}
      <View style={styles.sectionHeader}>
        <View>
          <Text style={styles.sectionEyebrow}>
            PRODUCT DISCOVERY
          </Text>

          <Text style={styles.sectionTitle}>
            Browse categories
          </Text>
        </View>

        <TouchableOpacity
          onPress={() => onNavigate("Registry")}
          style={styles.viewAll}
        >
          <Text style={styles.viewAllText}>
            View registry
          </Text>

          <Ionicons
            name="arrow-forward"
            size={15}
            color={colors.gold}
          />
        </TouchableOpacity>
      </View>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.categoryList}
        nestedScrollEnabled
      >
        {categories.map((item) => (
          <TouchableOpacity
            key={item.name}
            style={styles.categoryCard}
            onPress={() => onNavigate("Registry")}
            activeOpacity={0.85}
          >
            <Image
              source={{ uri: item.image }}
              style={styles.categoryImage}
            />

            <View style={styles.categoryOverlay} />

            <View style={styles.categoryIcon}>
              <MaterialCommunityIcons
                name={item.icon as any}
                size={21}
                color={colors.goldLight}
              />
            </View>

            <View style={styles.categoryCopy}>
              <Text style={styles.categoryName}>
                {item.name}
              </Text>

              <Text style={styles.categorySubtitle}>
                {item.sub}
              </Text>
            </View>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {/* RECENT VERIFICATIONS */}
      <View style={styles.sectionHeader}>
        <View>
          <Text style={styles.sectionEyebrow}>
            YOUR ACTIVITY
          </Text>

          <Text style={styles.sectionTitle}>
            Recent verifications
          </Text>
        </View>

        <TouchableOpacity
          onPress={() => onNavigate("History")}
          style={styles.viewAll}
        >
          <Text style={styles.viewAllText}>
            See all
          </Text>

          <Ionicons
            name="arrow-forward"
            size={15}
            color={colors.gold}
          />
        </TouchableOpacity>
      </View>

      <View style={styles.historyCard}>
        {historyLoading ? (
          <View style={styles.emptyState}>
            <ActivityIndicator
              color={colors.gold}
              size="small"
            />

            <Text style={styles.emptyText}>
              Loading your verification history...
            </Text>
          </View>
        ) : historyError ? (
          <View style={styles.emptyState}>
            <Ionicons
              name="cloud-offline-outline"
              size={25}
              color={colors.muted}
            />

            <Text style={styles.emptyText}>
              {historyError}
            </Text>

            <TouchableOpacity
              style={styles.retryButton}
              onPress={onHistoryRetry}
            >
              <Text style={styles.retryText}>
                Try again
              </Text>
            </TouchableOpacity>
          </View>
        ) : scans.length > 0 ? (
          scans.slice(0, 3).map((item) => (
            <ScanRow
              key={item.id}
              item={item}
              onPress={() => onHistoryRecord(item)}
            />
          ))
        ) : (
          <View style={styles.emptyState}>
            <MaterialCommunityIcons
              name="shield-search-outline"
              size={31}
              color={colors.gold}
            />

            <Text style={styles.emptyTitle}>
              Your activity starts here
            </Text>

            <Text style={styles.emptyText}>
              Completed product verifications will appear
              here when they have been saved to your account.
            </Text>

            <TouchableOpacity
              style={styles.emptyAction}
              onPress={() => onNavigate("Verify")}
            >
              <Text style={styles.emptyActionText}>
                Identify your first product
              </Text>

              <Ionicons
                name="arrow-forward"
                size={16}
                color={colors.navy}
              />
            </TouchableOpacity>
          </View>
        )}
      </View>

      {/* TRUST STATEMENT */}
      <View style={styles.trustCard}>
        <View style={styles.trustIcon}>
          <MaterialCommunityIcons
            name="shield-check-outline"
            size={27}
            color={colors.gold}
          />
        </View>

        <View style={{ flex: 1 }}>
          <Text style={styles.trustTitle}>
            Evidence matters.
          </Text>

          <Text style={styles.trustDescription}>
            VERITY checks product credentials against
            available records. A public product listing
            alone does not prove authenticity.
          </Text>
        </View>
      </View>

      {/* COMPANY ACCESS */}
      <TouchableOpacity
        style={styles.companyCard}
        onPress={() => onNavigate("Company")}
        activeOpacity={0.8}
      >
        <MaterialCommunityIcons
          name="domain"
          size={24}
          color={colors.gold}
        />

        <View style={{ flex: 1 }}>
          <Text style={styles.companyTitle}>
            Industry access
          </Text>

          <Text style={styles.companySubtitle}>
            Food manufacturers and FMCG companies
          </Text>
        </View>

        <Ionicons
          name="arrow-forward"
          size={18}
          color={colors.gold}
        />
      </TouchableOpacity>

      <Text style={styles.footer}>
        VERITY · FOOD INTELLIGENCE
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
    container: {
      flex: 1,
      backgroundColor: colors.bg,
    },

    contentContainer: {
      paddingTop: 12,
      paddingBottom: 22,
    },

    topBar: {
      paddingHorizontal: 21,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginBottom: 31,
    },

    brand: {
      flexDirection: "row",
      alignItems: "center",
      gap: 11,
    },

    logo: {
      width: 45,
      height: 45,
      borderRadius: 14,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.gold,
      alignItems: "center",
      justifyContent: "center",
    },

    brandName: {
      color: colors.text,
      fontSize: 22,
      fontWeight: "900",
      letterSpacing: 4,
    },

    brandCaption: {
      color: colors.gold,
      fontSize: 8,
      letterSpacing: 2,
      fontWeight: "800",
      marginTop: 3,
    },

    notification: {
      width: 44,
      height: 44,
      borderRadius: 15,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: "center",
      justifyContent: "center",
    },

    welcome: {
      paddingHorizontal: 23,
      marginBottom: 25,
    },

    welcomeEyebrow: {
      color: colors.gold,
      fontSize: 9,
      fontWeight: "800",
      letterSpacing: 1.7,
      marginBottom: 13,
    },

    welcomeTitle: {
      color: colors.text,
      fontSize: 39,
      lineHeight: 44,
      fontWeight: "800",
      letterSpacing: -1.5,
    },

    welcomeGold: {
      color: colors.gold,
      fontSize: 39,
      lineHeight: 45,
      fontWeight: "800",
      letterSpacing: -1.5,
    },

    welcomeDescription: {
      color: colors.textSecondary,
      fontSize: 12,
      lineHeight: 20,
      marginTop: 13,
      maxWidth: 310,
    },

    scanCard: {
      marginHorizontal: 19,
      padding: 19,
      borderRadius: 22,
      backgroundColor: dark ? "#14232D" : "#10202A",
      borderWidth: 1,
      borderColor: dark ? "#46503F" : "#B18A4B",
      marginBottom: 14,
    },

    scanCardTop: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginBottom: 19,
    },

    scanIcon: {
      width: 57,
      height: 57,
      borderRadius: 17,
      backgroundColor: colors.gold,
      alignItems: "center",
      justifyContent: "center",
    },

    scanArrow: {
      width: 35,
      height: 35,
      borderRadius: 18,
      backgroundColor: colors.goldLight,
      alignItems: "center",
      justifyContent: "center",
    },

    scanEyebrow: {
      color: colors.goldLight,
      fontSize: 9,
      fontWeight: "800",
      letterSpacing: 1.5,
      marginBottom: 7,
    },

    scanTitle: {
      color: "#FFFFFF",
      fontSize: 23,
      fontWeight: "800",
    },

    scanDescription: {
      color: "#D0D7DA",
      fontSize: 11,
      lineHeight: 18,
      marginTop: 7,
      maxWidth: 280,
    },

    scanFooter: {
      flexDirection: "row",
      alignItems: "center",
      gap: 9,
      marginTop: 19,
      paddingTop: 13,
      borderTopWidth: 1,
      borderTopColor: "#52616A",
    },

    scanFooterText: {
      color: colors.goldLight,
      fontSize: 9,
      fontWeight: "900",
      letterSpacing: 1.2,
    },

    statsRow: {
      flexDirection: "row",
      gap: 8,
      marginHorizontal: 19,
      marginBottom: 28,
    },

    statCard: {
      flex: 1,
      minWidth: 0,
      minHeight: 112,
      padding: 11,
      borderRadius: 17,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
    },

    statIcon: {
      width: 32,
      height: 32,
      borderRadius: 10,
      backgroundColor: colors.surface,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 8,
    },

    statValue: {
      color: colors.text,
      fontSize: 21,
      fontWeight: "800",
    },

    statLabel: {
      color: colors.textSecondary,
      fontSize: 8,
      fontWeight: "800",
      letterSpacing: 0.7,
      marginTop: 3,
    },

    sectionHeader: {
      paddingHorizontal: 21,
      marginBottom: 13,
      marginTop: 5,
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-end",
    },

    sectionEyebrow: {
      color: colors.gold,
      fontSize: 8,
      fontWeight: "800",
      letterSpacing: 1.5,
      marginBottom: 5,
    },

    sectionTitle: {
      color: colors.text,
      fontSize: 18,
      fontWeight: "800",
    },

    exploreGrid: {
      paddingHorizontal: 19,
      flexDirection: "row",
      flexWrap: "wrap",
      justifyContent: "space-between",
      marginBottom: 24,
    },

    exploreCard: {
      width: "48.5%",
      minHeight: 145,
      backgroundColor: colors.card,
      borderRadius: 17,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 13,
      marginBottom: 10,
    },

    exploreIcon: {
      width: 39,
      height: 39,
      borderRadius: 12,
      backgroundColor: colors.surface,
      alignItems: "center",
      justifyContent: "center",
      marginBottom: 11,
    },

    exploreTitle: {
      color: colors.text,
      fontSize: 12,
      fontWeight: "800",
    },

    exploreDescription: {
      color: colors.textSecondary,
      fontSize: 9,
      lineHeight: 14,
      marginTop: 5,
      paddingRight: 3,
    },

    exploreArrow: {
      position: "absolute",
      right: 12,
      top: 16,
    },

    viewAll: {
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingBottom: 2,
    },

    viewAllText: {
      color: colors.gold,
      fontSize: 10,
      fontWeight: "700",
    },

    categoryList: {
      paddingLeft: 19,
      paddingRight: 10,
      gap: 11,
      marginBottom: 25,
    },

    categoryCard: {
      width: 145,
      height: 175,
      borderRadius: 17,
      overflow: "hidden",
      backgroundColor: colors.card,
    },

    categoryImage: {
      ...StyleSheet.absoluteFillObject,
      width: undefined,
      height: undefined,
    },

    categoryOverlay: {
      ...StyleSheet.absoluteFillObject,
      backgroundColor: "rgba(4, 11, 16, 0.65)",
    },

    categoryIcon: {
      position: "absolute",
      top: 13,
      left: 13,
      width: 37,
      height: 37,
      borderRadius: 12,
      backgroundColor: "rgba(12, 20, 25, 0.9)",
      borderWidth: 1,
      borderColor: "#B18A4B",
      alignItems: "center",
      justifyContent: "center",
    },

    categoryCopy: {
      position: "absolute",
      left: 13,
      right: 9,
      bottom: 13,
    },

    categoryName: {
      color: "#FFFFFF",
      fontSize: 12,
      fontWeight: "800",
      marginBottom: 5,
    },

    categorySubtitle: {
      color: "#E1E5E7",
      fontSize: 9,
      lineHeight: 14,
    },

    historyCard: {
      marginHorizontal: 19,
      backgroundColor: colors.card,
      borderRadius: 17,
      borderWidth: 1,
      borderColor: colors.border,
      overflow: "hidden",
      marginBottom: 22,
    },

    emptyState: {
      padding: 22,
      alignItems: "center",
    },

    emptyTitle: {
      color: colors.text,
      fontSize: 14,
      fontWeight: "800",
      marginTop: 11,
    },

    emptyText: {
      color: colors.textSecondary,
      fontSize: 10,
      lineHeight: 16,
      textAlign: "center",
      marginTop: 9,
    },

    emptyAction: {
      backgroundColor: colors.gold,
      borderRadius: 11,
      paddingHorizontal: 14,
      paddingVertical: 11,
      flexDirection: "row",
      alignItems: "center",
      gap: 8,
      marginTop: 15,
    },

    emptyActionText: {
      color: colors.navy,
      fontSize: 10,
      fontWeight: "900",
    },

    retryButton: {
      backgroundColor: colors.gold,
      borderRadius: 10,
      paddingHorizontal: 15,
      paddingVertical: 9,
      marginTop: 12,
    },

    retryText: {
      color: colors.navy,
      fontSize: 10,
      fontWeight: "800",
    },

    trustCard: {
      marginHorizontal: 19,
      padding: 16,
      borderRadius: 17,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 13,
      marginBottom: 13,
    },

    trustIcon: {
      width: 43,
      height: 43,
      borderRadius: 13,
      backgroundColor: colors.surface,
      alignItems: "center",
      justifyContent: "center",
    },

    trustTitle: {
      color: colors.text,
      fontSize: 13,
      fontWeight: "800",
      marginBottom: 6,
    },

    trustDescription: {
      color: colors.textSecondary,
      fontSize: 10,
      lineHeight: 16,
    },

    companyCard: {
      marginHorizontal: 19,
      padding: 16,
      borderRadius: 16,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      flexDirection: "row",
      alignItems: "center",
      gap: 12,
    },

    companyTitle: {
      color: colors.text,
      fontSize: 12,
      fontWeight: "800",
    },

    companySubtitle: {
      color: colors.textSecondary,
      fontSize: 9,
      marginTop: 4,
    },

    footer: {
      color: colors.muted,
      fontSize: 8,
      fontWeight: "700",
      letterSpacing: 2,
      textAlign: "center",
      marginTop: 25,
    },
  });
}
