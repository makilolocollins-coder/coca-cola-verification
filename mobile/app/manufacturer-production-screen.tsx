import React, { useCallback, useEffect, useRef, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Switch,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { exportLabels } from "./label-export";
import { supabase } from "../supabase";
import { useTheme } from "../theme-context";
import ScannerScreen from "./scanner-screen";

type Product = {
  id: string;
  product_name: string;
  packaging: string;
  barcode: string;
  scratch_off_required: boolean;
  product_slot: number;
  category?: string | null;
  ingredients_text?: string | null;
  product_image_url?: string | null;
};

type Batch = {
  id: string;
  product_id: string;
  batch_number: string;
  unit_count: number;
  status: string;
  is_legacy_import: boolean;
  scratch_off_required: boolean;
  production_completed_at: string | null;
  credentials_activated_at: string | null;
  closed_at: string | null;
  production_date: string | null;
  expiry_date: string | null;
  manufacturing_location: string | null;
  last_exported_at: string | null;
  export_count: number;
};

type Unit = {
  serial_number: string;
  status: string;
};

type PrintLabelResponse = {
  html: string;
  count: number;
  batch_number: string;
  filename: string;
  error?: string;
};

export default function ManufacturerProductionScreen({
  manufacturerId,
  brandName,
}: {
  manufacturerId: string;
  brandName: string;
}) {
  const { colors } = useTheme();
  const styles = createStyles(colors);

  const [products, setProducts] = useState<Product[]>([]);
  const [batches, setBatches] = useState<Batch[]>([]);
  const [units, setUnits] = useState<Unit[]>([]);
  const [selectedProductId, setSelectedProductId] = useState("");
  const [selectedBatchId, setSelectedBatchId] = useState("");
  const [productName, setProductName] = useState("");
  const [packaging, setPackaging] = useState("");
  const [barcode, setBarcode] = useState("");
  const [productCategory, setProductCategory] = useState("");
  const [ingredientsText, setIngredientsText] = useState("");
  const [productImageUrl, setProductImageUrl] = useState("");
  const [apiBrand, setApiBrand] = useState("");
  const [productLookupStatus, setProductLookupStatus] = useState("");
  const [scanningProductBarcode, setScanningProductBarcode] = useState(false);
  const [scratchOffRequired, setScratchOffRequired] = useState(false);
  const [batchNumber, setBatchNumber] = useState("");
  const [unitCount, setUnitCount] = useState("100");
  const [productionDate, setProductionDate] = useState("");
  const [expiryDate, setExpiryDate] = useState("");
  const [manufacturingLocation, setManufacturingLocation] = useState("");
  const [serialToRevoke, setSerialToRevoke] = useState("");
  const [revocationReason, setRevocationReason] = useState("");
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [unitsLoading, setUnitsLoading] = useState(false);
  const sharingLabelsRef = useRef(false);

  const selectedBatch = batches.find(
    (item) => item.id === selectedBatchId
  );

  const selectedProduct = products.find(
    (item) => item.id === selectedProductId
  );

  const lookupProductBarcode = async (scannedCode: string) => {
    const scannedBarcode = scannedCode.trim();

    if (!/^[0-9]{8,14}$/.test(scannedBarcode)) {
      Alert.alert("Invalid barcode", "The scanned code is not a supported 8 to 14 digit product barcode.");
      return;
    }

    setBarcode(scannedBarcode);
    setScanningProductBarcode(false);
    setProductLookupStatus("Checking product database...");
    setApiBrand("");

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

      const response = await fetch(
        `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(scannedBarcode)}.json?fields=${fields}`,
        { headers: { Accept: "application/json" } }
      );

      if (!response.ok) {
        throw new Error(`Product lookup returned HTTP ${response.status}`);
      }

      const result = await response.json();

      if (result.status !== 1 || !result.product) {
        setProductLookupStatus(
          "No API match. Enter the product details manually, then save to VERITY."
        );
        return;
      }

      const product = result.product;

      setProductName(product.product_name || "");
      setPackaging(product.quantity || "");
      setProductCategory(product.categories || "");
      setIngredientsText(product.ingredients_text || "");
      setProductImageUrl(
        typeof product.image_front_url === "string" &&
        product.image_front_url.startsWith("https://")
          ? product.image_front_url
          : ""
      );
      setApiBrand(product.brands || "");

      setProductLookupStatus(
        "Product found. Review the imported details and correct anything that is inaccurate before saving."
      );
    } catch (error) {
      console.error("VERITY manufacturer barcode lookup failed:", error);
      setProductLookupStatus(
        "API lookup unavailable. You can still enter the product details manually."
      );
    }
  };
  
  const loadData = useCallback(async () => {
    setLoading(true);

    try {
      const [productResult, batchResult] = await Promise.all([
        supabase
          .from("verity_product_catalog")
          .select(
            "id,product_name,packaging,barcode,scratch_off_required,product_slot"
          )
          .eq("manufacturer_id", manufacturerId)
          .order("product_name"),

        supabase
          .from("manufacturer_product_batches")
          .select(
            "id,product_id,batch_number,unit_count,status,is_legacy_import,scratch_off_required,created_at,production_completed_at,credentials_activated_at,closed_at,production_date,expiry_date,manufacturing_location,last_exported_at,export_count"
          )
          .eq("manufacturer_id", manufacturerId)
          .order("created_at", { ascending: false })
          .limit(100),
      ]);

      if (productResult.error) throw productResult.error;
      if (batchResult.error) throw batchResult.error;

      const nextProducts = (productResult.data || []) as Product[];
      const nextBatches = (batchResult.data || []) as Batch[];

      setProducts(nextProducts);
      setBatches(nextBatches);

      if (
        !selectedProductId &&
        nextProducts.length > 0
      ) {
        setSelectedProductId(nextProducts[0].id);
      }

      if (
        selectedBatchId &&
        !nextBatches.some((item) => item.id === selectedBatchId)
      ) {
        setSelectedBatchId("");
        setUnits([]);
      }
    } catch (error) {
      Alert.alert(
        "Production records unavailable",
        error instanceof Error
          ? error.message
          : "Unable to load production records."
      );
    } finally {
      setLoading(false);
    }
  }, [manufacturerId, selectedProductId, selectedBatchId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const loadUnits = async (batchId: string) => {
    setUnitsLoading(true);
    setSelectedBatchId(batchId);
    setSerialToRevoke("");
    setRevocationReason("");

    try {
      const { data, error } = await supabase
        .from("bottle_registry")
        .select("serial_number,status")
        .eq("manufacturer_id", manufacturerId)
        .eq("batch_id", batchId)
        .order("serial_number")
        .limit(500);

      if (error) throw error;

      setUnits((data || []) as Unit[]);
    } catch (error) {
      Alert.alert(
        "Batch units unavailable",
        error instanceof Error
          ? error.message
          : "Unable to load this batch."
      );

      setUnits([]);
    } finally {
      setUnitsLoading(false);
    }
  };
const updateProductScratchOff = async (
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

    Alert.alert(
      "Product security updated",
      required
        ? "New batches will require scratch-off PINs. Existing batches keep their original setting."
        : "New batches will not require scratch-off PINs. Existing batches keep their original setting."
    );
  } catch (error) {
    Alert.alert(
      "Security setting not changed",
      error instanceof Error
        ? error.message
        : "Unable to update this product's PIN requirement."
    );
  } finally {
    setBusy(false);
  }
};
  const registerProduct = async () => {
    if (busy) return;

    if (
      productName.trim().length < 2 ||
      packaging.trim().length < 2
    ) {
      Alert.alert(
        "Product details required",
        "Enter the product name and packaging description."
      );
      return;
    }

    if (!/^[0-9]{8,14}$/.test(barcode.trim())) {
      Alert.alert(
        "Barcode not valid",
        "Enter an 8 to 14 digit product barcode."
      );
      return;
    }

    setBusy(true);

    try {

            const { data, error } = await supabase.rpc(
        "register_manufacturer_product_with_details",
        {
          p_product_name: productName.trim(),
          p_packaging: packaging.trim(),
          p_barcode: barcode.trim(),
          p_scratch_off_required: scratchOffRequired,
          p_category: productCategory.trim() || null,
          p_ingredients_text: ingredientsText.trim() || null,
          p_product_image_url: productImageUrl.trim() || null,
        }
      );

      if (error) throw error;

      const created = Array.isArray(data) ? data[0] : data;

      if (!created?.product_id) {
        throw new Error(
          "The server did not return the new product record."
        );
      }

      setProductName("");
      setPackaging("");
      setBarcode("");
      setProductCategory("");
      setIngredientsText("");
      setProductImageUrl("");
      setApiBrand("");
      setProductLookupStatus("");
      setScratchOffRequired(false);

      await loadData();
      setSelectedProductId(created.product_id);

      Alert.alert(
        "Product registered",
        "The product is now linked to your manufacturer account."
      );
    } catch (error) {
      Alert.alert(
        "Product registration failed",
        error instanceof Error
          ? error.message
          : "Unable to register this product."
      );
    } finally {
      setBusy(false);
    }
  };

  const registerBatch = async () => {
    const isValidDate = (value: string) => {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return false;
  }

  const parsed = new Date(`${value}T00:00:00.000Z`);

  return (
    !Number.isNaN(parsed.getTime()) &&
    parsed.toISOString().slice(0, 10) === value
  );
};

if (!isValidDate(productionDate.trim())) {
  Alert.alert(
    "Invalid manufacturing date",
    "Enter the manufacturing date in YYYY-MM-DD format."
  );
  return;
}

if (!isValidDate(expiryDate.trim())) {
  Alert.alert(
    "Invalid expiry date",
    "Enter the expiry date in YYYY-MM-DD format."
  );
  return;
}

if (expiryDate.trim() < productionDate.trim()) {
  Alert.alert(
    "Invalid expiry date",
    "The expiry date cannot be earlier than the manufacturing date."
  );
  return;
}

if (manufacturingLocation.trim().length < 3) {
  Alert.alert(
    "Manufacturing location required",
    "Enter the manufacturing plant name or location."
  );
  return;
}
    if (busy) return;

    const quantity = Number(unitCount.trim());

    if (!selectedProductId) {
      Alert.alert(
        "Select a product",
        "Choose a registered product before creating a batch."
      );
      return;
    }

    if (
      !Number.isInteger(quantity) ||
      quantity < 1 ||
      quantity > 500
    ) {
      Alert.alert(
        "Batch size not valid",
        "A test batch must contain between 1 and 500 units."
      );
      return;
    }

    if (
      !/^[A-Za-z0-9][A-Za-z0-9_-]{2,49}$/.test(
        batchNumber.trim()
      )
    ) {
      Alert.alert(
        "Batch number not valid",
        "Use 3 to 50 letters, numbers, hyphens, or underscores."
      );
      return;
    }

    setBusy(true);

    try {
      const { data, error } = await supabase.rpc(
  "register_manufacturer_batch_with_traceability",
  {
    p_product_id: selectedProductId,
    p_batch_number: batchNumber.trim().toUpperCase(),
    p_unit_count: quantity,
    p_production_date: productionDate.trim(),
    p_expiry_date: expiryDate.trim(),
    p_manufacturing_location: manufacturingLocation.trim(),
  }
);

      if (error) throw error;

      const generated = (data || []) as Array<{
        batch_id: string;
        unit_number: number;
        serial_number: string;
      }>;

      if (
        generated.length !== quantity ||
        !generated[0]?.batch_id
      ) {
        throw new Error(
          "The server did not create the full batch."
        );
      }

      const createdBatchId = generated[0].batch_id;

      setBatchNumber("");
      setProductionDate("");
      setExpiryDate("");
      setManufacturingLocation("");
      
      await loadData();
      await loadUnits(createdBatchId);

      Alert.alert(
        "Production batch registered",
        `${generated.length} individual QR credentials${selectedProduct?.scratch_off_required ? " and matching scratch-off PINs" : ""} have been created. Export the credentials for label production.`
      );
    } catch (error) {
      
            const message =
        error instanceof Error
          ? error.message
          : error &&
              typeof error === "object" &&
              "message" in error &&
              typeof error.message === "string"
            ? error.message
            : JSON.stringify(error);

      Alert.alert("Batch registration failed", message);
      
    } finally {
      setBusy(false);
    }
  };

  const runBatchTransition = async (
    batch: Batch,
    action:
      | "complete_manufacturer_batch_production"
      | "activate_manufacturer_batch_credentials"
      | "close_manufacturer_batch"
  ) => {
    if (busy) return;

    const actionLabels = {
      complete_manufacturer_batch_production:
        "Confirm production completed",
      activate_manufacturer_batch_credentials:
        "Activate credentials",
      close_manufacturer_batch:
        "Close batch",
    };

    setBusy(true);

    try {
      const { error } = await supabase.rpc(action, {
        p_batch_id: batch.id,
      });

      if (error) throw error;

      await loadData();

      Alert.alert(
        "Batch status updated",
        `${batch.batch_number}: ${actionLabels[action]} completed successfully.`
      );
    } catch (error) {
      Alert.alert(
        "Batch update failed",
        error instanceof Error
          ? error.message
          : "Unable to update this batch."
      );
    } finally {
      setBusy(false);
    }
  };

  const exportBatch = async (batch: Batch) => {
  if (busy || sharingLabelsRef.current) return;

  sharingLabelsRef.current = true;
  setBusy(true);
        let stage = "Requesting label data";

    try {
      

      const { data, error } = await supabase.functions.invoke(
        "manufacturer-print-labels",
        {
          body: {
            batch_id: batch.id,
          },
        }
      );

      if (error) throw error;

      const result = data as PrintLabelResponse | null;

      if (
        !result ||
        typeof result.html !== "string" ||
        !result.html.trim() ||
        result.count < 1
      ) {
        throw new Error(
          result?.error || "Unable to prepare printable labels."
        );
      }

            stage = "Exporting manufacturer labels";

      const baseFileName =
        result.filename ||
        `VERITY_${batch.batch_number}_LABELS.pdf`;

      await exportLabels(
        result.html,
        baseFileName
      );
      
await loadData();

Alert.alert(
  "Label export completed",
  `${result.count} QR and PIN labels have been exported. Keep this file restricted to authorised label-production staff.`
);

       } catch (error) {
      Alert.alert(
        "Label generation failed",
        `Failed during: ${stage}\n\n${
          error instanceof Error
            ? error.message
            : "Unable to prepare labels"
        }`,
      );
      
    } finally {
  sharingLabelsRef.current = false;
  setBusy(false);
}
    
  };

  const revokeCredential = async () => {
    if (busy || !serialToRevoke.trim()) return;

    if (revocationReason.trim().length < 5) {
      Alert.alert(
        "Reason required",
        "Enter a clear revocation reason of at least five characters."
      );
      return;
    }

    setBusy(true);

    try {
      const { data, error } = await supabase.rpc(
        "revoke_manufacturer_credential",
        {
          p_serial_number: serialToRevoke.trim(),
          p_reason: revocationReason.trim(),
        }
      );

      if (error) throw error;

      setSerialToRevoke("");
      setRevocationReason("");

      if (selectedBatchId) {
        await loadUnits(selectedBatchId);
      }

      Alert.alert(
        "Credential revoked",
        data?.already_revoked
          ? "This credential was already revoked."
          : "The credential is now revoked and will fail future verification."
      );
    } catch (error) {
      Alert.alert(
        "Revocation failed",
        error instanceof Error
          ? error.message
          : "Unable to revoke this credential."
      );
    } finally {
      setBusy(false);
    }
  };
  if (scanningProductBarcode) {
    return (
      <ScannerScreen
        qrOnly={false}
        onScan={(code) => void lookupProductBarcode(code)}
        onCancel={() => setScanningProductBarcode(false)}
      />
    );
  }
  
  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      showsVerticalScrollIndicator={false}
    >
      <Text style={styles.eyebrow}>
        VERITY / {brandName.toUpperCase()} PRODUCTION
      </Text>

      <Text style={styles.title}>
        Product and batch registration
      </Text>

      <Text style={styles.description}>
        Register products, create traceable production batches,
        export individual QR credentials and revoke compromised units.
      </Text>

      <View style={styles.notice}>
        <Text style={styles.noticeTitle}>
          Credential handling
        </Text>

        <Text style={styles.noticeText}>
          Label PDFs contain sensitive QR credentials and scratch-off PINs. Restrict access to authorised label-production staff and cover every PIN with opaque scratch-off foil before sale.
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>
          Register a product
        </Text>
        <TouchableOpacity
          style={styles.primaryButton}
          onPress={() => setScanningProductBarcode(true)}
          disabled={busy}
        >
          <Text style={styles.primaryButtonText}>
            Scan product barcode
          </Text>
        </TouchableOpacity>

        {productLookupStatus ? (
          <Text style={styles.helper}>
            {productLookupStatus}
          </Text>
        ) : null}

        {apiBrand ? (
          <Text style={styles.helper}>
            API brand information: {apiBrand}. Your registered manufacturer brand remains {brandName}.
          </Text>
        ) : null}
        
        <Text style={styles.label}>Product name</Text>

        <TextInput
          value={productName}
          onChangeText={setProductName}
          placeholder="Example: Fanta Orange 500ml"
          placeholderTextColor={colors.muted}
          style={styles.input}
          maxLength={120}
        />

        <Text style={styles.label}>
          Packaging description
        </Text>

        <TextInput
          value={packaging}
          onChangeText={setPackaging}
          placeholder="Example: PET bottle 500ml"
          placeholderTextColor={colors.muted}
          style={styles.input}
          maxLength={120}
        />

        <Text style={styles.label}>Product barcode</Text>

        <TextInput
          value={barcode}
          onChangeText={setBarcode}
          placeholder="8 to 14 digits"
          placeholderTextColor={colors.muted}
          style={styles.input}
          keyboardType="number-pad"
          maxLength={14}
        />

                <Text style={styles.label}>Product category</Text>
        <TextInput
          value={productCategory}
          onChangeText={setProductCategory}
          placeholder="Example: Carbonated soft drink"
          placeholderTextColor={colors.muted}
          style={styles.input}
          maxLength={500}
        />

        <Text style={styles.label}>Ingredients</Text>
        <TextInput
          value={ingredientsText}
          onChangeText={setIngredientsText}
          placeholder="Enter ingredients, if available"
          placeholderTextColor={colors.muted}
          style={[styles.input, { minHeight: 85, textAlignVertical: "top" }]}
          multiline
          maxLength={5000}
        />

        <Text style={styles.label}>Product image URL (optional)</Text>
        <TextInput
          value={productImageUrl}
          onChangeText={setProductImageUrl}
          placeholder="https://..."
          placeholderTextColor={colors.muted}
          style={styles.input}
          autoCapitalize="none"
          keyboardType="url"
        />

        <View style={styles.switchRow}>
          <Text style={styles.label}>
            Require scratch-off PIN
          </Text>

          <Switch
            value={scratchOffRequired}
            onValueChange={setScratchOffRequired}
            trackColor={{
              false: colors.border,
              true: colors.gold,
            }}
          />
        </View>

        <TouchableOpacity
          style={[
            styles.primaryButton,
            busy && styles.disabledButton,
          ]}
          onPress={() => void registerProduct()}
          disabled={busy}
        >
          <Text style={styles.primaryButtonText}>
            Register product
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>
          Registered products
        </Text>

        {loading ? (
          <ActivityIndicator color={colors.gold} />
        ) : products.length === 0 ? (
          <Text style={styles.mutedText}>
            No products have been registered to this manufacturer.
          </Text>
        ) : (
                    products.map((item) => (
            <View
              key={item.id}
              style={[
                styles.productOption,
                selectedProductId === item.id &&
                  styles.selectedOption,
              ]}
            >
              <TouchableOpacity
                style={{ flex: 1 }}
                onPress={() => setSelectedProductId(item.id)}
                disabled={busy}
              >
                <Text style={styles.productName}>
                  {item.product_name}
                </Text>

                <Text style={styles.mutedText}>
                  {item.packaging}
                </Text>

                <Text style={styles.mutedText}>
                  Barcode {item.barcode}
                </Text>

                <Text style={styles.optionState}>
                  {selectedProductId === item.id
                    ? "SELECTED FOR BATCH"
                    : "TAP TO SELECT FOR BATCH"}
                </Text>
              </TouchableOpacity>

              <View style={styles.productSecurityControl}>
                <Text style={styles.securitySwitchLabel}>
                  {item.scratch_off_required
                    ? "PIN REQUIRED"
                    : "PIN OFF"}
                </Text>
                <Switch
                  value={item.scratch_off_required}
                  onValueChange={(value) =>
                    void updateProductScratchOff(item, value)
                  }
                  disabled={busy}
                  trackColor={{
                    false: colors.border,
                    true: colors.gold,
                  }}
                />
              </View>
            </View>
          ))
        )}
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>
          Register a production batch
        </Text>

        <Text style={styles.mutedText}>
          Selected product:{" "}
          {selectedProduct?.product_name || "No product selected"}
        </Text>

        <Text style={styles.label}>Batch number</Text>

        <TextInput
          value={batchNumber}
          onChangeText={setBatchNumber}
          placeholder="Example: FANTA-ORANGE-PILOT-002"
          placeholderTextColor={colors.muted}
          style={styles.input}
          autoCapitalize="characters"
          maxLength={50}
        />

        <Text style={styles.label}>
  Manufacturing date
</Text>

<TextInput
  value={productionDate}
  onChangeText={setProductionDate}
  placeholder="YYYY-MM-DD"
  placeholderTextColor={colors.muted}
  style={styles.input}
  keyboardType="numbers-and-punctuation"
  maxLength={10}
/>

<Text style={styles.label}>
  Expiry date
</Text>

<TextInput
  value={expiryDate}
  onChangeText={setExpiryDate}
  placeholder="YYYY-MM-DD"
  placeholderTextColor={colors.muted}
  style={styles.input}
  keyboardType="numbers-and-punctuation"
  maxLength={10}
/>

<Text style={styles.label}>
  Manufacturing plant / location
</Text>

<TextInput
  value={manufacturingLocation}
  onChangeText={setManufacturingLocation}
  placeholder="Example: Plant 1, Ibadan, Oyo State"
  placeholderTextColor={colors.muted}
  style={styles.input}
  autoCapitalize="words"
  maxLength={150}
/>
        <Text style={styles.label}>
          Number of individual units
        </Text>

        <TextInput
          value={unitCount}
          onChangeText={setUnitCount}
          placeholder="100"
          placeholderTextColor={colors.muted}
          style={styles.input}
          keyboardType="number-pad"
          maxLength={3}
        />

        <Text style={styles.helper}>
          Batch size is limited to 1–500 units for the pilot.
        </Text>

        <TouchableOpacity
          style={[
            styles.primaryButton,
            busy && styles.disabledButton,
          ]}
          onPress={() => void registerBatch()}
          disabled={busy || products.length === 0}
        >
          <Text style={styles.primaryButtonText}>
            Generate serials and register batch
          </Text>
        </TouchableOpacity>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>
          Production batches
        </Text>

        {loading ? (
          <ActivityIndicator color={colors.gold} />
        ) : batches.length === 0 ? (
          <Text style={styles.mutedText}>
            No production batches have been created yet.
          </Text>
        ) : (
          batches.map((item) => (
            <View key={item.id} style={styles.batchRow}>
              <View style={{ flex: 1 }}>
                <Text style={styles.productName}>
                  {item.batch_number}
                </Text>

                <Text style={styles.mutedText}>
                  {products.find(
                    (product) => product.id === item.product_id
                  )?.product_name || "Registered product"}
                </Text>

                <Text style={styles.mutedText}>
                  {item.unit_count} units · {item.is_legacy_import ? "LEGACY IMPORTED" : item.status}
                </Text>

                <Text style={styles.mutedText}>
  Scratch-off PIN: {item.scratch_off_required ? "REQUIRED" : "NOT REQUIRED"}
</Text>
                
                <Text style={styles.mutedText}>
                  Exports: {item.export_count}
                </Text>
              </View>

              {!item.is_legacy_import &&
                item.status === "REGISTERED" && (
                  <TouchableOpacity
                    style={styles.smallButton}
                    onPress={() =>
                      void runBatchTransition(
                        item,
                        "complete_manufacturer_batch_production"
                      )
                    }
                    disabled={busy}
                  >
                    <Text style={styles.smallButtonText}>
                      Production completed
                    </Text>
                  </TouchableOpacity>
                )}

              {!item.is_legacy_import &&
                item.status === "PRODUCTION_COMPLETED" && (
                  <TouchableOpacity
                    style={styles.smallButton}
                    onPress={() =>
                      void runBatchTransition(
                        item,
                        "activate_manufacturer_batch_credentials"
                      )
                    }
                    disabled={busy}
                  >
                    <Text style={styles.smallButtonText}>
                      Activate credentials
                    </Text>
                  </TouchableOpacity>
                )}

              {!item.is_legacy_import &&
                item.status === "CREDENTIALS_ACTIVATED" && (
                  <TouchableOpacity
                    style={styles.smallButton}
                    onPress={() =>
                      void runBatchTransition(
                        item,
                        "close_manufacturer_batch"
                      )
                    }
                    disabled={busy}
                  >
                    <Text style={styles.smallButtonText}>
                      Close batch
                    </Text>
                  </TouchableOpacity>
                )}

              <View style={styles.batchActions}>
                {!item.is_legacy_import &&
                  ["CREDENTIALS_ACTIVATED", "CLOSED"].includes(item.status) && (
                    <TouchableOpacity
                      style={styles.smallButton}
                      onPress={() => void exportBatch(item)}
                      disabled={busy}
                    >
                      <Text style={styles.smallButtonText}>
                        Print labels
                      </Text>
                    </TouchableOpacity>
                  )}

                <TouchableOpacity
                  style={styles.outlineButton}
                  onPress={() => void loadUnits(item.id)}
                  disabled={busy}
                >
                  <Text style={styles.outlineButtonText}>
                    Units
                  </Text>
                </TouchableOpacity>
              </View>
            </View>
          ))
        )}
      </View>

      {selectedBatch && (
        <View style={styles.card}>
          <Text style={styles.sectionTitle}>
            Individual credentials
          </Text>

          <Text style={styles.mutedText}>
            {selectedBatch.batch_number}
          </Text>

          {unitsLoading ? (
            <ActivityIndicator color={colors.gold} />
          ) : units.length === 0 ? (
            <Text style={styles.mutedText}>
              No units are available in this batch.
            </Text>
          ) : (
            units.map((unit) => (
              <View
                key={unit.serial_number}
                style={styles.unitRow}
              >
                <View style={{ flex: 1 }}>
                  <Text style={styles.serial}>
                    {unit.serial_number}
                  </Text>

                  <Text style={styles.mutedText}>
                    {unit.status}
                  </Text>
                </View>

                                {unit.status === "ACTIVE" ? (
                  <TouchableOpacity
                    style={styles.revokeSelect}
                    onPress={() =>
                      setSerialToRevoke(unit.serial_number)
                    }
                  >
                    <Text style={styles.revokeSelectText}>
                      {serialToRevoke === unit.serial_number
                        ? "SELECTED"
                        : "Revoke"}
                    </Text>
                  </TouchableOpacity>
                ) : unit.status === "REVOKED" ? (
                  <Text style={styles.revokedText}>
                    REVOKED
                  </Text>
                ) : null}
                
              </View>
            ))
          )}

          {serialToRevoke !== "" && (
            <View style={styles.revokePanel}>
              <Text style={styles.label}>
                Selected serial
              </Text>

              <Text style={styles.serial}>
                {serialToRevoke}
              </Text>

              <Text style={styles.label}>
                Reason for revocation
              </Text>

              <TextInput
                value={revocationReason}
                onChangeText={setRevocationReason}
                placeholder="Describe why this credential must be revoked"
                placeholderTextColor={colors.muted}
                style={[
                  styles.input,
                  styles.reasonInput,
                ]}
                multiline
                maxLength={500}
              />

              <TouchableOpacity
                style={[
                  styles.dangerButton,
                  busy && styles.disabledButton,
                ]}
                onPress={() => void revokeCredential()}
                disabled={busy}
              >
                <Text style={styles.primaryButtonText}>
                  Confirm credential revocation
                </Text>
              </TouchableOpacity>
            </View>
          )}
        </View>
      )}

      <TouchableOpacity
        style={styles.refreshButton}
        onPress={() => void loadData()}
        disabled={loading || busy}
      >
        <Text style={styles.outlineButtonText}>
          Refresh production records
        </Text>
      </TouchableOpacity>
    </ScrollView>
  );
}

function createStyles(
  colors: ReturnType<typeof useTheme>["colors"]
) {
  return StyleSheet.create({
    container: {
      flex: 1,
      width: "100%",
    },
    content: {
      paddingBottom: 32,
    },
    eyebrow: {
      color: colors.gold,
      fontSize: 9,
      fontWeight: "900",
      letterSpacing: 1.4,
      marginTop: 12,
    },
    title: {
      color: colors.text,
      fontSize: 22,
      fontWeight: "900",
      marginTop: 8,
    },
    description: {
      color: colors.muted,
      fontSize: 12,
      lineHeight: 19,
      marginTop: 8,
      marginBottom: 12,
    },
    notice: {
      backgroundColor: colors.card,
      borderColor: colors.gold,
      borderWidth: 1,
      borderRadius: 13,
      padding: 13,
      marginTop: 8,
    },
    noticeTitle: {
      color: colors.gold,
      fontSize: 11,
      fontWeight: "900",
    },
    noticeText: {
      color: colors.text,
      fontSize: 11,
      lineHeight: 17,
      marginTop: 5,
    },
    card: {
      backgroundColor: colors.card,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: 15,
      padding: 15,
      marginTop: 13,
    },
    sectionTitle: {
      color: colors.text,
      fontSize: 15,
      fontWeight: "900",
      marginBottom: 11,
    },
    label: {
      color: colors.text,
      fontSize: 11,
      fontWeight: "800",
      marginTop: 10,
      marginBottom: 6,
    },
    input: {
      color: colors.text,
      backgroundColor: colors.bg,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 11,
      fontSize: 12,
    },
    switchRow: {
      flexDirection: "row",
      alignItems: "center",
      justifyContent: "space-between",
      marginTop: 9,
    },
    primaryButton: {
      backgroundColor: colors.gold,
      padding: 13,
      borderRadius: 10,
      alignItems: "center",
      marginTop: 14,
    },
    primaryButtonText: {
      color: colors.navy,
      fontSize: 11,
      fontWeight: "900",
    },
    disabledButton: {
      opacity: 0.5,
    },
    productOption: {
      flexDirection: "row",
      alignItems: "center",
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingVertical: 11,
      gap: 8,
    },
    selectedOption: {
      borderLeftWidth: 3,
      borderLeftColor: colors.gold,
      paddingLeft: 9,
    },
        productSecurityControl: {
      alignItems: "center",
      justifyContent: "center",
      minWidth: 76,
      marginLeft: 8,
    },
    securitySwitchLabel: {
      color: colors.gold,
      fontSize: 8,
      fontWeight: "900",
      textAlign: "center",
      marginBottom: 3,
    },
    
    productName: {
      color: colors.text,
      fontSize: 12,
      fontWeight: "800",
    },
    mutedText: {
      color: colors.muted,
      fontSize: 10,
      lineHeight: 15,
      marginTop: 4,
    },
    optionState: {
      color: colors.gold,
      fontSize: 8,
      fontWeight: "900",
    },
    helper: {
      color: colors.muted,
      fontSize: 9,
      marginTop: 6,
    },
    batchRow: {
      flexDirection: "row",
      alignItems: "center",
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingVertical: 11,
      gap: 8,
    },
    batchActions: {
      gap: 7,
      alignItems: "stretch",
    },
    smallButton: {
      backgroundColor: colors.gold,
      borderRadius: 8,
      paddingHorizontal: 13,
      paddingVertical: 8,
    },
    smallButtonText: {
      color: colors.navy,
      fontSize: 9,
      fontWeight: "900",
      textAlign: "center",
    },
    outlineButton: {
      borderWidth: 1,
      borderColor: colors.gold,
      borderRadius: 8,
      paddingHorizontal: 13,
      paddingVertical: 8,
    },
    outlineButtonText: {
      color: colors.gold,
      fontSize: 9,
      fontWeight: "900",
      textAlign: "center",
    },
    unitRow: {
      flexDirection: "row",
      alignItems: "center",
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingVertical: 9,
      gap: 8,
    },
    serial: {
      color: colors.text,
      fontSize: 10,
      fontWeight: "800",
    },
    revokeSelect: {
      borderWidth: 1,
      borderColor: colors.gold,
      borderRadius: 8,
      padding: 8,
    },
    revokeSelectText: {
      color: colors.gold,
      fontSize: 8,
      fontWeight: "900",
    },
    revokedText: {
      color: colors.muted,
      fontSize: 8,
      fontWeight: "900",
    },
    revokePanel: {
      borderTopWidth: 1,
      borderTopColor: colors.border,
      marginTop: 10,
      paddingTop: 10,
    },
    reasonInput: {
      minHeight: 70,
      textAlignVertical: "top",
    },
    dangerButton: {
      backgroundColor: colors.navy,
      borderRadius: 10,
      padding: 13,
      alignItems: "center",
      marginTop: 12,
    },
    refreshButton: {
      borderWidth: 1,
      borderColor: colors.gold,
      borderRadius: 10,
      padding: 13,
      marginTop: 15,
      marginBottom: 15,
    },
  });
}
