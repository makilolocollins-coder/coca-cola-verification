import React, { useCallback, useEffect, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TouchableOpacity,
  View,
} from "react-native";
import * as FileSystem from "expo-file-system/legacy";
import { supabase } from "../supabase";
import { useTheme } from "../theme-context";
type Product = {
  id: string;
  brand: string;
  product_name: string;
  packaging: string;
  barcode: string;
  scratch_off_required: boolean;
};

type Pin = {
  serial_number: string;
  pin: string;
};
type PinBatchHistory = {
  id: string;
  product_id: string;
  product_name: string;
  pin_count: number;
  created_at: string;
  exported_at: string | null;
};
export default function ProductSecurityScreen({
  brandName,
}: {
  brandName: string;
}) {
  const { colors } = useTheme();
  const styles = createStyles(colors);

  const [products, setProducts] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [pins, setPins] = useState<Pin[]>([]);
  const [pinsProductName, setPinsProductName] = useState("");
  const [batchHistory, setBatchHistory] = useState<PinBatchHistory[]>([]);
  const [activeBatchId, setActiveBatchId] = useState<string | null>(null);
  const loadProducts = useCallback(async () => {
    setLoading(true);

    try {
      const { data, error } = await supabase
        .from("verity_product_catalog")
        .select(
          "id,brand,product_name,packaging,barcode,scratch_off_required"
        )
        .eq("brand", brandName)
        .order("product_name");

      if (error) throw error;

      setProducts((data || []) as Product[]);
    } catch (error) {
      Alert.alert(
        "Products unavailable",
        error instanceof Error ? error.message : "Unable to load products."
      );
    } finally {
      setLoading(false);
    }
  }, [brandName]);
const loadBatchHistory = useCallback(async () => {
  try {
    const { data, error } = await supabase
      .from("scratch_off_pin_batches")
      .select("id,product_id,product_name,pin_count,created_at,exported_at")
      .order("created_at", { ascending: false })
      .limit(50);

    if (error) throw error;

    setBatchHistory((data || []) as PinBatchHistory[]);
  } catch (error) {
    console.error("PIN batch history error:", error);
  }
}, []);
  useEffect(() => {
  void loadProducts();
  void loadBatchHistory();
}, [loadProducts, loadBatchHistory]);

  const updateRequirement = async (
    product: Product,
    required: boolean
  ) => {
    if (busy) return;

    setBusy(true);

    try {
      const { error } = await supabase.rpc(
        "set_product_scratch_off_required",
        {
          p_product_id: product.id,
          p_required: required,
        }
      );

      if (error) throw error;

      setProducts((current) =>
        current.map((item) =>
          item.id === product.id
            ? { ...item, scratch_off_required: required }
            : item
        )
      );

      setPins([]);
    } catch (error) {
      Alert.alert(
        "Update failed",
        error instanceof Error ? error.message : "Unable to update product."
      );
    } finally {
      setBusy(false);
    }
  };

  const generatePins = (product: Product) => {
    Alert.alert(
      "Generate scratch-off PINs",
      "New PINs will be generated for active bottles that do not already have a PIN. Each readable PIN is displayed only once. Save the list securely for label production.",
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Generate",
          onPress: () => {
            void (async () => {
              setBusy(true);
setPins([]);
setActiveBatchId(null);
setPinsProductName(product.product_name);

              const allPins: Pin[] = [];

try {
  const { data, error } = await supabase.rpc(
    "generate_product_scratch_off_pins",
    { p_product_id: product.id }
  );

  if (error) throw error;

  const batch = (data || []) as Pin[];

  allPins.push(...batch);
  setPins([...allPins]);
  if (batch.length > 0) {
  try {
    const { data: userData, error: userError } =
      await supabase.auth.getUser();

    if (userError) throw userError;
    if (!userData.user) {
      throw new Error("Your session has expired.");
    }

    const { data: historyRow, error: historyError } = await supabase
      .from("scratch_off_pin_batches")
      .insert({
        product_id: product.id,
        user_id: userData.user.id,
        product_name: product.product_name,
        pin_count: batch.length,
      })
      .select(
        "id,product_id,product_name,pin_count,created_at,exported_at"
      )
      .single();

    if (historyError) throw historyError;

    if (historyRow) {
      setActiveBatchId(historyRow.id);
      setBatchHistory((current) => [
        historyRow as PinBatchHistory,
        ...current,
      ]);
    }
  } catch (historyError) {
    Alert.alert(
      "History not saved",
      historyError instanceof Error
        ? historyError.message
        : "PINs were generated, but their history could not be saved."
    );
  }
}

              
                Alert.alert(
                  allPins.length ? "PINs generated" : "No new PINs",
                  allPins.length
                    ? `${allPins.length} PINs generated. Save this list securely now.`
                    : "There are no unissued active bottle credentials."
                );
              } catch (error) {
                setPins(allPins);

                Alert.alert(
                  allPins.length
                    ? "PIN generation incomplete"
                    : "Generation failed",
                  allPins.length
                    ? `${allPins.length} PINs were generated and are displayed below. Save them before trying again.`
                    : error instanceof Error
                      ? error.message
                      : "Unable to generate PINs."
                );
              } finally {
                setBusy(false);
              }

            })();
          },
        },
      ]
    );
  };
    const downloadPins = async () => {
    if (pins.length === 0) {
      Alert.alert("No PINs", "There are no generated PINs to export.");
      return;
    }

    try {
      const available = await Sharing.isAvailableAsync();

      const escapeCsv = (value: string) =>
        `"${String(value).replace(/"/g, '""')}"`;

      const rows = [
        ["Product", "Serial Number", "Scratch-off PIN"],
        ...pins.map((item) => [
          pinsProductName,
          item.serial_number,
          item.pin,
        ]),
      ];

      const csv =
        "\uFEFF" +
        rows.map((row) => row.map(escapeCsv).join(",")).join("\r\n");

      const safeName = pinsProductName.replace(/[^a-z0-9_-]/gi, "_");

      const permissions =
        await FileSystem.StorageAccessFramework.requestDirectoryPermissionsAsync();

      if (!permissions.granted) {
        Alert.alert(
          "Save cancelled",
          "Choose a folder to save the PIN export."
        );
        return;
      }

      const fileUri =
        await FileSystem.StorageAccessFramework.createFileAsync(
          permissions.directoryUri,
          `VERITY_${safeName}_PINs_${Date.now()}`,
          "text/csv"
        );

      await FileSystem.writeAsStringAsync(fileUri, csv, {
        encoding: FileSystem.EncodingType.UTF8,
      });
            if (activeBatchId) {
        const exportedAt = new Date().toISOString();

        const { error: exportError } = await supabase
          .from("scratch_off_pin_batches")
          .update({ exported_at: exportedAt })
          .eq("id", activeBatchId);

        if (exportError) {
          Alert.alert(
            "Export saved",
"The PIN file was saved, but the export status could not be updated."
          );
        } else {
          setBatchHistory((current) =>
            current.map((item) =>
              item.id === activeBatchId
                ? { ...item, exported_at: exportedAt }
                : item
            )
          );
        }
      }
    } catch (error) {
      Alert.alert(
        "Export failed",
        error instanceof Error
          ? error.message
          : "Unable to export the PIN file."
      );
    }
  };

  return (
    <ScrollView style={styles.container}>
      <Text style={styles.eyebrow}>VERITY / PRODUCT PROTECTION</Text>
      <Text style={styles.title}>Scratch-off authentication</Text>
      <Text style={styles.description}>
        Choose which products require a concealed PIN after QR scanning.
        Every registered bottle receives its own one-time PIN.
      </Text>

      {loading ? (
        <ActivityIndicator color={colors.gold} />
      ) : products.length === 0 ? (
        <Text style={styles.description}>
          No products were found for this manufacturer.
        </Text>
      ) : (
        products.map((product) => (
          <View key={product.id} style={styles.card}>
            <Text style={styles.productName}>
              {product.product_name}
            </Text>

            <Text style={styles.meta}>{product.packaging}</Text>
            <Text style={styles.meta}>Barcode: {product.barcode}</Text>

            <View style={styles.switchRow}>
              <Text style={styles.label}>Require scratch-off PIN</Text>
              <Switch
                value={product.scratch_off_required}
                onValueChange={(value) =>
                  void updateRequirement(product, value)
                }
                disabled={busy}
                trackColor={{
                  false: colors.border,
                  true: colors.gold,
                }}
              />
            </View>

            <Text style={styles.status}>
              {product.scratch_off_required
                ? "PIN REQUIRED"
                : "PIN NOT REQUIRED"}
            </Text>

            {product.scratch_off_required && (
              <TouchableOpacity
                style={styles.button}
                onPress={() => generatePins(product)}
                disabled={busy}
              >
                <Text style={styles.buttonText}>
                  Generate unissued PINs
                </Text>
              </TouchableOpacity>
            )}
          </View>
        ))
      )}

      {pins.length > 0 && (
        <View style={styles.pinPanel}>
          <Text style={styles.productName}>New PIN batch</Text>
          <Text style={styles.warning}>
            Save these codes securely. They cannot be retrieved again.
          </Text>
          <TouchableOpacity
  style={styles.button}
  onPress={() => void downloadPins()}
  disabled={busy}
>
  <Text style={styles.buttonText}>
    Download PINs as CSV
  </Text>
</TouchableOpacity>

          {pins.map((item) => (
            <View key={item.serial_number} style={styles.pinRow}>
              <Text style={styles.meta}>{item.serial_number}</Text>
              <Text style={styles.pin}>{item.pin}</Text>
            </View>
          ))}
        </View>
      )}


        <View style={styles.card}>
        <Text style={styles.productName}>PIN GENERATION HISTORY</Text>
        <Text style={styles.meta}>
          Your 50 most recent generated PIN batches
        </Text>

        {batchHistory.length === 0 ? (
          <Text style={styles.meta}>
            No PIN batches have been recorded yet.
          </Text>
        ) : (
          batchHistory.map((item) => (
            <View
              key={item.id}
              style={styles.pinRow}
            >
              <View style={{ flex: 1 }}>
                <Text style={styles.label}>
                  {item.product_name}
                </Text>
                <Text style={styles.meta}>
                  {item.pin_count} PINs generated
                </Text>
                <Text style={styles.meta}>
                  {new Date(item.created_at).toLocaleString()}
                </Text>
              </View>

              <Text style={styles.status}>
                {item.exported_at ? "SHARED" : "NOT SHARED"}
              </Text>
            </View>
          ))
        )}
      </View>
      
            <TouchableOpacity
        style={styles.refresh}
        onPress={() => {
          void loadProducts();
          void loadBatchHistory();
        }}
        disabled={loading || busy}
      >
        <Text style={styles.buttonText}>
          Refresh products & PIN history
        </Text>
      </TouchableOpacity>
      
    </ScrollView>
  );
}

function createStyles(colors: ReturnType<typeof useTheme>["colors"]) {
  return StyleSheet.create({
    container: {
      flex: 1,
      width: "100%",
    },
    eyebrow: {
      color: colors.gold,
      fontSize: 10,
      fontWeight: "800",
      letterSpacing: 1.4,
      marginTop: 12,
    },
    title: {
      color: colors.text,
      fontSize: 23,
      fontWeight: "900",
      marginTop: 8,
    },
    description: {
      color: colors.muted,
      fontSize: 13,
      lineHeight: 20,
      marginTop: 9,
      marginBottom: 12,
    },
    card: {
      backgroundColor: colors.card,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: 15,
      padding: 16,
      marginTop: 12,
    },
    productName: {
      color: colors.text,
      fontSize: 15,
      fontWeight: "800",
    },
    meta: {
      color: colors.muted,
      fontSize: 11,
      marginTop: 6,
    },
    switchRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: 15,
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingTop: 12,
    },
    label: {
      color: colors.text,
      fontSize: 12,
      fontWeight: "700",
      flex: 1,
    },
    status: {
      color: colors.gold,
      fontSize: 10,
      fontWeight: "900",
      marginTop: 8,
    },
    button: {
      backgroundColor: colors.navy,
      padding: 13,
      borderRadius: 10,
      alignItems: "center",
      marginTop: 13,
    },
    buttonText: {
      color: colors.white,
      fontSize: 12,
      fontWeight: "800",
    },
    pinPanel: {
      backgroundColor: colors.card,
      borderColor: colors.gold,
      borderWidth: 1,
      borderRadius: 15,
      padding: 15,
      marginTop: 20,
    },
    warning: {
      color: colors.muted,
      fontSize: 11,
      marginTop: 8,
      marginBottom: 10,
    },
    pinRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingVertical: 9,
      gap: 8,
    },
    pin: {
      color: colors.text,
      fontSize: 13,
      fontWeight: "900",
      letterSpacing: 1,
    },
    refresh: {
      borderWidth: 1,
      borderColor: colors.gold,
      borderRadius: 10,
      padding: 13,
      alignItems: "center",
      marginTop: 18,
      marginBottom: 25,
    },
  });
}
