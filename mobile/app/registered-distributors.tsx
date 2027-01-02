
import React, { useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  Linking,
  StyleSheet,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Clipboard from "expo-clipboard";

import { useTheme } from "../theme-context";
import { supabase } from "../supabase";

type Distributor = {
  id: string;
  manufacturer_id: string;
  business_name: string | null;
  phone: string | null;
  email: string | null;
  address: string | null;
  city: string | null;
  lga: string | null;
  state: string | null;
  country: string | null;
  manufacturer_name: string | null;
  brand_name: string | null;
};

type Props = {
  manufacturerId: string | null;
  productName: string;
};

export default function RegisteredDistributors({
  manufacturerId,
  productName,
}: Props) {
  const { colors } = useTheme();
  const styles = createStyles(colors);

  const [distributors, setDistributors] = useState<Distributor[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  const loadDistributors = async () => {
    if (!manufacturerId) {
      setDistributors([]);
      setError("This product is not linked to a manufacturer record.");
      return;
    }

    setLoading(true);
    setError("");

    try {
      const { data, error: queryError } = await supabase
        .from("verity_public_distributors")
        .select(
          "id,manufacturer_id,business_name,phone,email,address,city,lga,state,country,manufacturer_name,brand_name"
        )
        .eq("manufacturer_id", manufacturerId)
        .order("business_name", { ascending: true });

      if (queryError) throw queryError;

      setDistributors((data || []) as Distributor[]);
    } catch (err) {
      console.error("Distributor loading failed:", err);
      setError(
        err instanceof Error
          ? err.message
          : "Unable to load distributors."
      );
      setDistributors([]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    void loadDistributors();
  }, [manufacturerId]);

  const openPhone = async (phone: string) => {
    try {
      await Linking.openURL(
        `tel:${phone.trim().replace(/[^+0-9]/g, "")}`
      );
    } catch {
      Alert.alert("Phone app unavailable", "Unable to open the phone app.");
    }
  };

  const openEmail = async (email: string) => {
    try {
      await Linking.openURL(`mailto:${email.trim()}`);
    } catch {
      Alert.alert("Email app unavailable", "Unable to open the email app.");
    }
  };

  const copyValue = async (value: string, label: string) => {
    try {
      await Clipboard.setStringAsync(value);
      Alert.alert("Copied", `${label} copied to clipboard.`);
    } catch {
      Alert.alert("Copy failed", `Unable to copy ${label.toLowerCase()}.`);
    }
  };

  return (
    <View style={styles.section}>
      <Text style={styles.heading}>Registered distributors</Text>

      <Text style={styles.subtitle}>
        Distributors registered under the manufacturer of {productName}.
      </Text>

      {loading ? (
        <View style={styles.state}>
          <ActivityIndicator color={colors.gold} />
          <Text style={styles.muted}>
            Loading distributors...
          </Text>
        </View>
      ) : error ? (
        <View style={styles.state}>
          <Text style={styles.muted}>{error}</Text>
          <TouchableOpacity onPress={() => void loadDistributors()}>
            <Text style={styles.action}>Try again</Text>
          </TouchableOpacity>
        </View>
      ) : distributors.length === 0 ? (
        <View style={styles.state}>
          <Ionicons
            name="business-outline"
            size={27}
            color={colors.muted}
          />
          <Text style={styles.muted}>
            No active, publicly listed distributors are available yet.
          </Text>
        </View>
      ) : (
        distributors.map((item) => {
          const location = [
            item.address,
            item.city,
            item.lga,
            item.state,
            item.country,
          ]
            .filter(Boolean)
            .join(", ");

          return (
            <View key={item.id} style={styles.card}>
              <View style={styles.cardTop}>
                <View style={styles.iconWrap}>
                  <Ionicons
                    name="business-outline"
                    size={21}
                    color={colors.gold}
                  />
                </View>

                <View style={{ flex: 1 }}>
                  <Text style={styles.businessName}>
                    {item.business_name || "Registered distributor"}
                  </Text>

                  <Text style={styles.brand}>
                    {item.brand_name || item.manufacturer_name}
                  </Text>
                </View>
              </View>

              {location ? (
                <View style={styles.detailRow}>
                  <Ionicons
                    name="location-outline"
                    size={17}
                    color={colors.muted}
                  />
                  <Text style={styles.detail}>{location}</Text>
                </View>
              ) : null}

              {item.phone ? (
                <View style={styles.contactRow}>
                  <TouchableOpacity
                    style={styles.contactMain}
                    onPress={() => void openPhone(item.phone!)}
                  >
                    <Ionicons
                      name="call-outline"
                      size={18}
                      color={colors.gold}
                    />
                    <Text style={styles.contactText}>
                      {item.phone}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.copyButton}
                    onPress={() =>
                      void copyValue(item.phone!, "Phone number")
                    }
                  >
                    <Ionicons
                      name="copy-outline"
                      size={17}
                      color={colors.gold}
                    />
                    <Text style={styles.action}>Copy</Text>
                  </TouchableOpacity>
                </View>
              ) : null}

              {item.email ? (
                <View style={styles.contactRow}>
                  <TouchableOpacity
                    style={styles.contactMain}
                    onPress={() => void openEmail(item.email!)}
                  >
                    <Ionicons
                      name="mail-outline"
                      size={18}
                      color={colors.gold}
                    />
                    <Text style={styles.contactText}>
                      {item.email}
                    </Text>
                  </TouchableOpacity>

                  <TouchableOpacity
                    style={styles.copyButton}
                    onPress={() =>
                      void copyValue(item.email!, "Email address")
                    }
                  >
                    <Ionicons
                      name="copy-outline"
                      size={17}
                      color={colors.gold}
                    />
                    <Text style={styles.action}>Copy</Text>
                  </TouchableOpacity>
                </View>
              ) : null}

              {!item.phone && !item.email ? (
                <Text style={styles.muted}>
                  No public contact details provided.
                </Text>
              ) : null}
            </View>
          );
        })
      )}
    </View>
  );
}

const createStyles = (
  colors: ReturnType<typeof useTheme>["colors"]
) =>
  StyleSheet.create({
    section: {
      marginTop: 22,
      marginBottom: 18,
    },
    heading: {
      color: colors.text,
      fontSize: 19,
      fontWeight: "800",
      marginBottom: 6,
    },
    subtitle: {
      color: colors.muted,
      fontSize: 12,
      lineHeight: 19,
      marginBottom: 14,
    },
    card: {
      padding: 15,
      borderRadius: 17,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      marginBottom: 11,
    },
    cardTop: {
      flexDirection: "row",
      alignItems: "center",
      gap: 11,
      marginBottom: 10,
    },
    iconWrap: {
      width: 42,
      height: 42,
      borderRadius: 12,
      backgroundColor: colors.background,
      alignItems: "center",
      justifyContent: "center",
    },
    businessName: {
      color: colors.text,
      fontSize: 14,
      fontWeight: "800",
    },
    brand: {
      color: colors.gold,
      fontSize: 11,
      fontWeight: "700",
      marginTop: 4,
    },
    detailRow: {
      flexDirection: "row",
      alignItems: "flex-start",
      gap: 8,
      marginBottom: 8,
    },
    detail: {
      flex: 1,
      color: colors.muted,
      fontSize: 12,
      lineHeight: 19,
    },
    contactRow: {
      minHeight: 42,
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      borderTopWidth: 1,
      borderTopColor: colors.border,
      marginTop: 5,
      paddingTop: 7,
      gap: 8,
    },
    contactMain: {
      flex: 1,
      minHeight: 36,
      flexDirection: "row",
      alignItems: "center",
      gap: 9,
    },
    contactText: {
      flex: 1,
      color: colors.text,
      fontSize: 12,
    },
    copyButton: {
      minHeight: 36,
      flexDirection: "row",
      alignItems: "center",
      gap: 5,
      paddingHorizontal: 8,
    },
    action: {
      color: colors.gold,
      fontSize: 11,
      fontWeight: "700",
    },
    state: {
      padding: 17,
      borderRadius: 15,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      alignItems: "center",
      gap: 9,
    },
    muted: {
      color: colors.muted,
      fontSize: 12,
      lineHeight: 19,
      textAlign: "center",
    },
  });
