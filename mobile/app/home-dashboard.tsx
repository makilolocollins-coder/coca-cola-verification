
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
  C,
  categories,
  sections,
  ScanRecord,
  ScreenName,
  ScanRow,
} from "./components";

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
              color={C.gold}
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
            color={C.white}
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
              color={C.navy}
            />
          </View>

          <View style={styles.scanArrow}>
            <Ionicons
              name="arrow-up"
              size={21}
              color={C.navy}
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
            color={C.goldLight}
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
              color={C.gold}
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
              color={C.gold}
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
              color={C.gold}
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
                color={C.gold}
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
                color={C.gold}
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
            color={C.gold}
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
                color={C.goldLight}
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
            color={C.gold}
          />
        </TouchableOpacity>
      </View>

      <View style={styles.historyCard}>
        {historyLoading ? (
          <View style={styles.emptyState}>
            <ActivityIndicator
              color={C.gold}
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
              color={C.muted}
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
              color={C.gold}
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
                color={C.navy}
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
            color={C.gold}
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
          color={C.gold}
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
          color={C.gold}
        />
      </TouchableOpacity>

      <Text style={styles.footer}>
        VERITY · FOOD INTELLIGENCE
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: C.bg,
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
    backgroundColor: "#17232B",
    borderWidth: 1,
    borderColor: "#554832",
    alignItems: "center",
    justifyContent: "center",
  },

  brandName: {
    color: C.white,
    fontSize: 22,
    fontWeight: "900",
    letterSpacing: 4,
  },

  brandCaption: {
    color: C.gold,
    fontSize: 8,
    letterSpacing: 2,
    fontWeight: "800",
    marginTop: 3,
  },

  notification: {
    width: 44,
    height: 44,
    borderRadius: 15,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
    alignItems: "center",
    justifyContent: "center",
  },

  welcome: {
    paddingHorizontal: 23,
    marginBottom: 25,
  },

  welcomeEyebrow: {
    color: C.gold,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.7,
    marginBottom: 13,
  },

  welcomeTitle: {
    color: C.white,
    fontSize: 39,
    lineHeight: 44,
    fontWeight: "800",
    letterSpacing: -1.5,
  },

  welcomeGold: {
    color: C.gold,
    fontSize: 39,
    lineHeight: 45,
    fontWeight: "800",
    letterSpacing: -1.5,
  },

  welcomeDescription: {
    color: C.muted,
    fontSize: 12,
    lineHeight: 20,
    marginTop: 13,
    maxWidth: 310,
  },

  scanCard: {
    marginHorizontal: 19,
    padding: 19,
    borderRadius: 22,
    backgroundColor: "#14232D",
    borderWidth: 1,
    borderColor: "#46503F",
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
    backgroundColor: C.gold,
    alignItems: "center",
    justifyContent: "center",
  },

  scanArrow: {
    width: 35,
    height: 35,
    borderRadius: 18,
    backgroundColor: C.goldLight,
    alignItems: "center",
    justifyContent: "center",
  },

  scanEyebrow: {
    color: C.gold,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.5,
    marginBottom: 7,
  },

  scanTitle: {
    color: C.white,
    fontSize: 23,
    fontWeight: "800",
  },

  scanDescription: {
    color: "#B5C0C6",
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
    borderTopColor: "#35434B",
  },

  scanFooterText: {
    color: C.goldLight,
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
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
  },

  statIcon: {
    width: 32,
    height: 32,
    borderRadius: 10,
    backgroundColor: "#202B30",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 8,
  },

  statValue: {
    color: C.white,
    fontSize: 21,
    fontWeight: "800",
  },

  statLabel: {
    color: C.muted,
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
    color: C.gold,
    fontSize: 8,
    fontWeight: "800",
    letterSpacing: 1.5,
    marginBottom: 5,
  },

  sectionTitle: {
    color: C.white,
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
    backgroundColor: C.card,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: C.line,
    padding: 13,
    marginBottom: 10,
  },

  exploreIcon: {
    width: 39,
    height: 39,
    borderRadius: 12,
    backgroundColor: "#202B30",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 11,
  },

  exploreTitle: {
    color: C.white,
    fontSize: 12,
    fontWeight: "800",
  },

  exploreDescription: {
    color: C.muted,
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
    color: C.gold,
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
    backgroundColor: C.card,
  },

  categoryImage: {
    ...StyleSheet.absoluteFillObject,
    width: undefined,
    height: undefined,
  },

  categoryOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(4, 11, 16, 0.62)",
  },

  categoryIcon: {
    position: "absolute",
    top: 13,
    left: 13,
    width: 37,
    height: 37,
    borderRadius: 12,
    backgroundColor: "rgba(12, 20, 25, 0.85)",
    borderWidth: 1,
    borderColor: "#77613D",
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
    color: C.white,
    fontSize: 12,
    fontWeight: "800",
    marginBottom: 5,
  },

  categorySubtitle: {
    color: "#D0D7DA",
    fontSize: 9,
    lineHeight: 14,
  },

  historyCard: {
    marginHorizontal: 19,
    backgroundColor: C.card,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: C.line,
    overflow: "hidden",
    marginBottom: 22,
  },

  emptyState: {
    padding: 22,
    alignItems: "center",
  },

  emptyTitle: {
    color: C.white,
    fontSize: 14,
    fontWeight: "800",
    marginTop: 11,
  },

  emptyText: {
    color: C.muted,
    fontSize: 10,
    lineHeight: 16,
    textAlign: "center",
    marginTop: 9,
  },

  emptyAction: {
    backgroundColor: C.gold,
    borderRadius: 11,
    paddingHorizontal: 14,
    paddingVertical: 11,
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 15,
  },

  emptyActionText: {
    color: C.navy,
    fontSize: 10,
    fontWeight: "900",
  },

  retryButton: {
    backgroundColor: C.gold,
    borderRadius: 10,
    paddingHorizontal: 15,
    paddingVertical: 9,
    marginTop: 12,
  },

  retryText: {
    color: C.navy,
    fontSize: 10,
    fontWeight: "800",
  },

  trustCard: {
    marginHorizontal: 19,
    padding: 16,
    borderRadius: 17,
    backgroundColor: "#101C22",
    borderWidth: 1,
    borderColor: "#35433F",
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 13,
    marginBottom: 13,
  },

  trustIcon: {
    width: 43,
    height: 43,
    borderRadius: 13,
    backgroundColor: "#202B30",
    alignItems: "center",
    justifyContent: "center",
  },

  trustTitle: {
    color: C.white,
    fontSize: 13,
    fontWeight: "800",
    marginBottom: 6,
  },

  trustDescription: {
    color: C.muted,
    fontSize: 10,
    lineHeight: 16,
  },

  companyCard: {
    marginHorizontal: 19,
    padding: 16,
    borderRadius: 16,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },

  companyTitle: {
    color: C.white,
    fontSize: 12,
    fontWeight: "800",
  },

  companySubtitle: {
    color: C.muted,
    fontSize: 9,
    marginTop: 4,
  },

  footer: {
    color: "#58666F",
    fontSize: 8,
    fontWeight: "700",
    letterSpacing: 2,
    textAlign: "center",
    marginTop: 25,
  },
});
