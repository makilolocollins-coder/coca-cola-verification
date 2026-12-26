import React, { useEffect, useRef, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  Alert,
  Image,
  ActivityIndicator,
  TextInput,
  StyleSheet,
} from "react-native";
import { Ionicons, MaterialCommunityIcons } from "@expo/vector-icons";

import {
  ScanRecord,
  ScreenName,
  ScanRow,
  InfoCard,
} from "./components";

import { useTheme } from "../theme-context";

import ScannerScreen from "./scanner-screen";
import ReportScreen from "./report-screen";
import ResultsScreen, { ProductInfo } from "./results-screen";
import HistoryDetailScreen from "./history-detail-screen";

import { detectLocation, ScanLocation } from "./location-service";

import {
  verifyBottle,
  VerificationResponse,
} from "../verification";

import {
  captureLocationPhoto,
  saveScanEvidence,
} from "../photo-evidence";

import {
  saveConsumerVerificationHistory,
  type ConsumerHistoryRecord,
} from "../consumer-data";

import { supabase } from "../supabase";

type Props = {
  screen: ScreenName;
  records: ScanRecord[];
  historyRecords: ConsumerHistoryRecord[];
  onNavigate: (screen: ScreenName) => void;
  onVerify: (code: string) => void;
  onReportSubmitted: () => void;
};

type Product = {
  product_name?: string;
  product_name_en?: string;
  generic_name?: string;
  brands?: string;
  quantity?: string;
  image_front_url?: string;
  categories?: string;
};

type RegistryProduct = {
  id: string;
  brand: string | null;
  product_name: string | null;
  packaging: string | null;
  barcode: string | null;
  product_slot: string | number | null;
  demo_batch_number: string | null;
  source_url: string | null;
};

const QR_MARKER = "__VERITY_QR__:";

export default function Screens({
  screen,
  records,
  historyRecords,
  onNavigate,
  onReportSubmitted,
}: Props) {
  const { colors } = useTheme();
  const styles = createStyles(colors);

  const [scannerOpen, setScannerOpen] = useState(false);
  const [loading, setLoading] = useState(false);
  const [verifying, setVerifying] = useState(false);
  const [locationLoading, setLocationLoading] = useState(false);

  const [product, setProduct] = useState<Product | null>(null);
  const [barcode, setBarcode] = useState("");
  const [qrToken, setQrToken] = useState("");
  const [scratchOffPin, setScratchOffPin] = useState("");
  const [message, setMessage] = useState("");
  const [verificationMessage, setVerificationMessage] = useState("");
  const [locationError, setLocationError] = useState("");

  const [verificationResult, setVerificationResult] =
    useState<VerificationResponse | null>(null);

  const [scanLocation, setScanLocation] =
    useState<ScanLocation | null>(null);

  const [locationConfirmed, setLocationConfirmed] = useState(false);

  const [locationPhoto, setLocationPhoto] = useState<string | null>(null);
  const [locationLabel, setLocationLabel] = useState("");
  const [photoEvidencePath, setPhotoEvidencePath] = useState<string | null>(null);
  const [photoLoading, setPhotoLoading] = useState(false);

  const [selectedHistoryRecord, setSelectedHistoryRecord] =
    useState<ConsumerHistoryRecord | null>(null);

  const [registryProducts, setRegistryProducts] =
    useState<RegistryProduct[]>([]);
  const [registryLoading, setRegistryLoading] = useState(false);
  const [registryError, setRegistryError] = useState("");
  const [registrySearch, setRegistrySearch] = useState("");

  const locationAttemptedForVerify = useRef(false);

  // RESET CURRENT VERIFICATION
  const reset = () => {
    setScannerOpen(false);
    setLoading(false);
    setVerifying(false);
    setLocationLoading(false);

    setProduct(null);
    setBarcode("");
    setQrToken("");
    setScratchOffPin("");

    setMessage("");
    setVerificationMessage("");
    setLocationError("");

    setVerificationResult(null);

    setScanLocation(null);
    setLocationConfirmed(false);

    setLocationPhoto(null);
    setLocationLabel("");
    setPhotoEvidencePath(null);
    setPhotoLoading(false);

    locationAttemptedForVerify.current = false;
  };

  // LOAD PUBLIC PRODUCT CATALOGUE
  // Individual bottle credentials and serial numbers
  // are deliberately excluded from this query.
  const loadRegistry = async () => {
    setRegistryLoading(true);
    setRegistryError("");

    try {
      const { data, error } = await supabase
        .from("verity_product_catalog")
        .select(
          "id,brand,product_name,packaging,barcode,product_slot,demo_batch_number,source_url"
        )
        .order("brand", { ascending: true })
        .order("product_name", { ascending: true });

      if (error) {
        throw error;
      }

      setRegistryProducts((data || []) as RegistryProduct[]);
    } catch (error) {
      console.error("VERITY registry loading failed:", error);

      setRegistryError(
        error instanceof Error
          ? error.message
          : "Unable to load the product catalogue."
      );

      setRegistryProducts([]);
    } finally {
      setRegistryLoading(false);
    }
  };

  useEffect(() => {
    if (screen === "Registry") {
      void loadRegistry();
    }
  }, [screen]);

  const filteredRegistryProducts = registryProducts.filter((item) => {
    const query = registrySearch.trim().toLowerCase();

    if (!query) return true;

    return [
      item.brand,
      item.product_name,
      item.packaging,
      item.barcode,
    ].some((value) =>
      String(value || "").toLowerCase().includes(query)
    );
  });

  // STEP 1: DETECT USER LOCATION
  const prepareLocation = async () => {
    if (locationLoading) return;

    setLocationLoading(true);
    setLocationError("");
    setLocationConfirmed(false);
    setScanLocation(null);
    setLocationPhoto(null);
    setLocationLabel("");
    setPhotoEvidencePath(null);

    try {
      const location = await detectLocation();
      setScanLocation(location);
    } catch (error) {
      setLocationError(
        error instanceof Error
          ? error.message
          : "Could not detect your location. Please try again."
      );
    } finally {
      setLocationLoading(false);
    }
  };

  // AUTOMATICALLY DETECT LOCATION WHEN VERIFY SCREEN OPENS
  useEffect(() => {
    if (screen !== "Verify") {
      locationAttemptedForVerify.current = false;
      return;
    }

    if (!locationAttemptedForVerify.current) {
      locationAttemptedForVerify.current = true;
      void prepareLocation();
    }
  }, [screen]);

  // STEP 2: CAPTURE SURROUNDINGS PHOTOGRAPH
  const takeLocationPhoto = async () => {
    if (!scanLocation) {
      Alert.alert(
        "Location required",
        "Detect your location before taking the photograph."
      );
      return;
    }

    if (photoLoading) return;

    setPhotoLoading(true);

    try {
      const photoUri = await captureLocationPhoto();

      setLocationPhoto(photoUri);
      setPhotoEvidencePath(null);
    } catch (error) {
      const errorMessage =
        error instanceof Error ? error.message : "";

      if (errorMessage !== "Photo capture was cancelled.") {
        Alert.alert(
          "Photo capture failed",
          errorMessage || "Please try taking the photograph again."
        );
      }
    } finally {
      setPhotoLoading(false);
    }
  };

  // STEP 3: CONFIRM LOCATION AND PHOTOGRAPH
  const confirmLocationAndScan = () => {
    if (!scanLocation) {
      Alert.alert(
        "Location required",
        "Detect your location before opening the scanner."
      );
      return;
    }

    if (!locationPhoto) {
      Alert.alert(
        "Photograph required",
        "Please photograph your surroundings before proceeding."
      );
      return;
    }

    if (!locationLabel.trim()) {
      Alert.alert(
        "Exact place required",
        "Please enter the name or address of the shop, market, street, supermarket or landmark where you took the photograph."
      );
      return;
    }

    setLocationConfirmed(true);
    setLocationError("");
    setScannerOpen(true);
  };


  const openScanner = () => {
    if (!scanLocation || !locationConfirmed || !locationPhoto) {
      Alert.alert(
        "Scan preparation incomplete",
        "Detect your location, capture a photograph and confirm before scanning."
      );
      return;
    }

    setScannerOpen(true);
  };

  // OPEN VERIFY SCREEN
  const openVerifyScreen = () => {
    reset();
    onNavigate("Verify");
  };

  // START A FRESH VERIFICATION
  const startNewScan = () => {
    reset();
    void prepareLocation();
  };

  const locationPhotoPreview = () => {
    if (!locationPhoto) return null;

    return (
      <Image
        source={{ uri: locationPhoto }}
        style={styles.locationMapImage}
        resizeMode="cover"
      />
    );
  };

  // STEP 4: HANDLE BARCODE AND QR SCANS SEPARATELY
  const handleScan = (code: string) => {
    const scannedValue = code.trim();

    if (!scannedValue) {
      setScannerOpen(false);
      setMessage("The scanner did not return a readable code.");
      return;
    }

    // QR CREDENTIAL
    if (scannedValue.startsWith(QR_MARKER)) {
      const capturedQr = scannedValue
        .slice(QR_MARKER.length)
        .trim();

      setScannerOpen(false);

      if (!capturedQr) {
        setMessage("The QR code could not be read. Please try again.");
        return;
      }

      if (!barcode) {
        setMessage(
          "A product barcode must be captured first. Scan the barcode before scanning the QR credential."
        );
        return;
      }

      setQrToken(capturedQr);
      setMessage("QR captured. Checking the product-to-QR match...");

      void submitVerification(capturedQr);
      return;
    }

    // DO NOT ACCEPT A SECOND BARCODE DURING THE QR STAGE
    if (barcode) {
      setScannerOpen(false);
      setMessage(
        "The product barcode is already captured. Scan or upload the QR credential instead."
      );
      return;
    }

    // ACCEPT ONE PRODUCT BARCODE ONLY
    void lookupProduct(scannedValue);
  };

  // STEP 5: CHECK VERITY CATALOGUE FIRST
  // OpenFoodFacts is informational only.
  // It cannot establish VERITY registration or authenticity.
  const lookupProduct = async (code: string) => {
    const cleanCode = code.trim();

    if (!cleanCode || loading || verifying) return;

    setBarcode(cleanCode);
    setQrToken("");
    setVerificationResult(null);
    setVerificationMessage("");
    setScannerOpen(false);

    setLoading(true);
    setProduct(null);
    setMessage("Checking the VERITY product catalogue...");

    try {
      const { data: registeredProduct, error: catalogueError } =
        await supabase
          .from("verity_product_catalog")
          .select("id,brand,product_name,packaging,barcode")
          .eq("barcode", cleanCode)
          .maybeSingle();

      if (catalogueError) {
        throw catalogueError;
      }

      if (registeredProduct) {
        setProduct({
          product_name: registeredProduct.product_name || "",
          brands: registeredProduct.brand || "",
          quantity: registeredProduct.packaging || "",
          categories: "VERITY registered product",
        });

        setMessage(
          "Product found in the VERITY catalogue. Now scan the QR credential on this same product. VERITY will check that the QR belongs to this exact catalogue product."
        );

        return;
      }

      // Public product data is only a fallback.
      // A product missing from VERITY's catalogue cannot
      // receive a registered authenticity result.
      const fields = [
        "code",
        "product_name",
        "product_name_en",
        "generic_name",
        "brands",
        "quantity",
        "categories",
        "image_front_url",
      ].join(",");

      const response = await fetch(
        `https://world.openfoodfacts.org/api/v2/product/${encodeURIComponent(
          cleanCode
        )}.json?fields=${fields}`,
        {
          method: "GET",
          headers: {
            Accept: "application/json",
          },
        }
      );

      if (response.ok) {
        const result = await response.json();

        if (result.status === 1 && result.product) {
          setProduct(result.product);
        }
      }

      setMessage(
        "This barcode is not registered in the VERITY product catalogue. Public product information, if available, is informational only. VERITY cannot classify this product as registered."
      );
    } catch (error) {
      console.error("VERITY barcode lookup failed:", error);

      setMessage(
        error instanceof Error
          ? `Product catalogue lookup failed: ${error.message}`
          : "The VERITY product catalogue could not be checked. Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  // STEP 6: SAVE PHOTOGRAPH EVIDENCE AND VERIFY PRODUCT
  const submitVerification = async (
  token: string,
  pin?: string
) => {
    if (!token.trim() || !barcode.trim()) {
      setVerificationMessage(
        "A product barcode and QR credential are required."
      );
      return;
    }

        if (!locationPhoto) {
      setVerificationMessage(
        "A photograph of the surroundings is required before verification."
      );
      return;
    }

    if (!locationLabel.trim()) {
      setVerificationMessage(
        "Please enter the exact place where you took the surroundings photograph."
      );
      return;
    }

    if (!locationPhoto) {
      setVerificationMessage(
        "A photograph of the surroundings is required before verification."
      );
      return;
    }

    if (verifying) return;

    setVerifying(true);
    setVerificationMessage("");
    setVerificationResult(null);

    try {
            let evidencePath = photoEvidencePath;

      if (!evidencePath) {
        evidencePath = await saveScanEvidence(
          locationPhoto,
          barcode.trim(),
          scanLocation,
          locationLabel.trim()
        );

        setPhotoEvidencePath(evidencePath);
      }
      const result = await verifyBottle({
  qr_token: token.trim(),
  barcode: barcode.trim(),
  latitude: scanLocation.latitude,
  longitude: scanLocation.longitude,
  scratch_off_pin: pin?.trim() || undefined,
});

      setVerificationResult(result);
if (
  result.verification === "PIN_REQUIRED" ||
  result.verification === "PIN_INVALID" ||
  result.verification === "PIN_ALREADY_REDEEMED" ||
  result.verification === "PIN_NOT_ISSUED" ||
  result.verification === "PIN_REJECTED"
) {
  setVerificationMessage(
    result.note || result.error || "Scratch-off verification is required."
  );
  return;
}
      const historySaved = await saveConsumerVerificationHistory({
        barcode: barcode.trim(),
        category: product?.categories ?? null,
        evidencePhotoPath: evidencePath,
        result,
      });

      if (historySaved) {
        setVerificationMessage(
          result.note ||
            "Verification completed and saved to your history."
        );
      } else {
        setVerificationMessage(
          (result.note || "Verification response received.") +
            " However, this result could not be saved to your history."
        );
      }
    } catch (error) {
      setVerificationMessage(
        error instanceof Error
          ? error.message
          : "Verification could not be completed."
      );
    } finally {
      setVerifying(false);
    }
  };

  // HANDLE CONTINUE VERIFICATION
  const handleVerify = () => {
    if (!barcode) {
      Alert.alert(
        "Barcode required",
        "Scan the product barcode first."
      );
      return;
    }

    if (!qrToken) {
      setMessage(
        "Product identified. Scan the QR credential on the individual product to continue."
      );

      openScanner();
      return;
    }

    void submitVerification(qrToken);
  };

  // LOCATION CARD
  const locationCard = () => (
    <View style={styles.locationCard}>
      <Ionicons
        name="location-outline"
        size={22}
        color={colors.gold}
      />

      <View style={{ flex: 1 }}>
        <Text style={styles.locationTitle}>
          Confirmed scan location
        </Text>

        <Text style={styles.locationPlace}>
          {scanLocation?.placeName || "Location not recorded"}
        </Text>

        <Text style={styles.locationDetails}>
          {scanLocation?.locationText || "No location details available"}
        </Text>

        {locationLabel.trim() ? (
          <Text style={styles.locationDetails}>
            Entered place: {locationLabel.trim()}
          </Text>
        ) : null}

        {locationPhotoPreview()}

        {scanLocation ? (
          <Text style={styles.accuracyText}>
            GPS accuracy: approximately{" "}
            {Math.round(scanLocation.accuracy)} metres
          </Text>
        ) : null}

        {photoEvidencePath ? (
          <Text style={styles.photoSuccess}>
            Surroundings photograph saved to VERITY evidence storage.
          </Text>
        ) : null}
      </View>
    </View>
  );

  // OPEN HISTORY RECORD
  const openHistoryRecord = (recordId: string) => {
    const record = historyRecords.find(
      (item) => item.id === recordId
    );

    if (!record) {
      Alert.alert(
        "Record unavailable",
        "This verification record could not be found in your saved history. Refresh your history and try again."
      );
      return;
    }

    setSelectedHistoryRecord(record);
  };


if (selectedHistoryRecord) {
    return (
      <HistoryDetailScreen
        record={selectedHistoryRecord}
        onBack={() => setSelectedHistoryRecord(null)}
      />
    );
  }

  // PRODUCT REPORT SCREEN
  if (screen === "Report") {
    return <ReportScreen onSubmitted={onReportSubmitted} />;
  }

  // CAMERA SCREEN
  if (screen === "Verify" && scannerOpen) {
    return (
      <ScannerScreen
        onScan={handleScan}
        onCancel={() => setScannerOpen(false)}
        qrOnly={Boolean(barcode)}
      />
    );
  }

  // PRODUCT AND VERIFICATION RESULTS
  if (
    screen === "Verify" &&
    (
      loading ||
      verifying ||
      barcode ||
      message ||
      qrToken ||
      verificationResult ||
      verificationMessage
    )
  ) {
    const resultProduct: ProductInfo | null = product
      ? {
          name:
            product.product_name ||
            product.product_name_en ||
            product.generic_name,
          brand: product.brands,
          barcode,
          image: product.image_front_url,
          quantity: product.quantity,
          categories: product.categories,
        }
      : null;

    return (
      <ScrollView
        style={styles.page}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        {locationCard()}

        {loading ? (
          <View style={styles.loading}>
            <ActivityIndicator
              size="large"
              color={colors.gold}
            />
            <Text style={styles.description}>
              Retrieving product information...
            </Text>
          </View>
        ) : null}


    {(
  verificationResult?.verification === "PIN_REQUIRED" ||
  verificationResult?.verification === "PIN_INVALID"
) && (
  <View style={styles.card}>
    <Ionicons
      name="shield-checkmark-outline"
      size={32}
      color={colors.gold}
    />

    <Text style={styles.cardTitle}>
      Scratch-off authentication
    </Text>

    <Text style={styles.description}>
      This product has additional protection. Scratch the
      concealed security panel on the package and enter
      the PIN revealed underneath.
    </Text>

    <TextInput
      value={scratchOffPin}
      onChangeText={setScratchOffPin}
      placeholder="Enter scratch-off PIN"
      placeholderTextColor={colors.muted}
      style={styles.locationInput}
      autoCapitalize="characters"
      autoCorrect={false}
      maxLength={32}
    />

    <TouchableOpacity
      style={[
        styles.primaryButton,
        (scratchOffPin.trim().length < 6 || verifying) && {
          opacity: 0.5,
        },
      ]}
      disabled={scratchOffPin.trim().length < 6 || verifying}
      onPress={() => {
        void submitVerification(qrToken, scratchOffPin);
      }}
    >
      {verifying ? (
        <ActivityIndicator color={colors.white} />
      ) : (
        <Text style={styles.primaryButtonText}>
          Validate scratch-off PIN
        </Text>
      )}
    </TouchableOpacity>
  </View>
)}
        <ResultsScreen
          product={resultProduct}
          barcode={barcode}
          loading={loading || verifying}
          message={message}
          verificationResult={verificationResult}
          nextScanLabel={
            barcode && !qrToken
              ? "Scan product QR credential"
              : "Verify another product"
          }
          verificationMessage={verificationMessage}
          onScanAgain={() => {
            if (barcode && !qrToken) {
              openScanner();
              return;
            }

            startNewScan();
          }}
          onVerify={handleVerify}
        />
      </ScrollView>
    );
  }

  // VERIFY / SCAN PREPARATION SCREEN
  if (screen === "Verify") {
    return (
      <ScrollView
        style={styles.page}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.eyebrow}>
          VERITY / PRODUCT CHECK
        </Text>

        <Text style={styles.title}>
          Identify product.
        </Text>

        <Text style={styles.description}>
          Detect your location and photograph the surroundings before
          scanning. You can also enter the exact shop, market, street
          or landmark to improve VERITY's location data.
        </Text>

        <View style={styles.card}>
          <MaterialCommunityIcons
            name="map-marker-radius-outline"
            size={44}
            color={colors.gold}
          />

          <Text style={styles.cardTitle}>
            Step 1. Confirm your location
          </Text>

          <Text style={styles.formDescription}>
            VERITY needs foreground location permission and a
            sufficiently accurate GPS reading before scanning.
          </Text>

          {locationLoading ? (
            <View style={styles.loading}>
              <ActivityIndicator
                size="large"
                color={colors.gold}
              />
              <Text style={styles.description}>
                Detecting your location...
              </Text>
            </View>
          ) : null}

          {locationError ? (
            <Text style={styles.errorText}>
              {locationError}
            </Text>
          ) : null}

          {scanLocation ? (
            <View style={styles.locationPreview}>
              <Text style={styles.locationPlace}>
                {scanLocation.placeName}
              </Text>

              <Text style={styles.locationDetails}>
                {scanLocation.locationText}
              </Text>

              <Text style={styles.accuracyText}>
                GPS accuracy: approximately{" "}
                {Math.round(scanLocation.accuracy)} metres
              </Text>

              <Text style={styles.locationDetails}>
                Captured:{" "}
                {new Date(
                  scanLocation.capturedAt
                ).toLocaleTimeString()}
              </Text>
            </View>
          ) : null}

          <TouchableOpacity
            style={[
              styles.secondaryButton,
              locationLoading && { opacity: 0.6 },
            ]}
            onPress={prepareLocation}
            disabled={locationLoading}
          >
            <Text style={styles.secondaryText}>
              {scanLocation
                ? "Detect location again"
                : "Detect my location"}
            </Text>
          </TouchableOpacity>

          {scanLocation ? (
            <View style={styles.photoSection}>
              <Text style={styles.cardTitle}>
                Step 2. Photograph your surroundings
              </Text>

              <Text style={styles.formDescription}>
                Take a photograph showing the actual surroundings
                where this product identification is taking place.
              </Text>

              {locationPhoto ? (
                <Image
                  source={{ uri: locationPhoto }}
                  style={styles.locationPhoto}
                  resizeMode="cover"
                />
              ) : (
                <View style={styles.photoPlaceholder}>
                  <Ionicons
                    name="camera-outline"
                    size={38}
                    color={colors.gold}
                  />
                  <Text style={styles.photoPlaceholderText}>
                    No surroundings photograph captured yet.
                  </Text>
                </View>
              )}

              <TouchableOpacity
                style={styles.primaryButton}
                onPress={takeLocationPhoto}
                disabled={photoLoading}
              >
                {photoLoading ? (
                  <ActivityIndicator color={colors.white} />
                ) : (
                  <Text style={styles.primaryButtonText}>
                    {locationPhoto
                      ? "Retake surroundings photo"
                      : "Take surroundings photo"}
                  </Text>
                )}
              </TouchableOpacity>

              {locationPhoto ? (
                <>
                  <Text style={styles.photoSuccess}>
                    Photograph captured.
                  </Text>

                  <Text style={styles.formTitle}>
                    Identify the exact place
                  </Text>

                  <Text style={styles.formDescription}>
                    Enter the shop, market, street, supermarket or
                    landmark where you took this photograph. This
                    description will be saved with the location evidence.
                  </Text>

                  <TextInput
                    value={locationLabel}
                    onChangeText={(value) => {
                      setLocationLabel(value);
                      setPhotoEvidencePath(null);
                    }}
                    placeholder="e.g. Shop 12, Eku Market, Delta State"
                    placeholderTextColor={colors.muted}
                    style={styles.locationInput}
                    maxLength={200}
                    autoCapitalize="words"
                    returnKeyType="done"
                  />
                </>
              ) : null}
            </View>
          ) : null}

          {scanLocation ? (
            <TouchableOpacity
                    style={[
                styles.primaryButton,
                (!locationPhoto || !locationLabel.trim()) && {
                  opacity: 0.45,
                },
              ]}
              onPress={confirmLocationAndScan}
              disabled={
                !locationPhoto ||
                !locationLabel.trim() ||
                photoLoading
              }
            >
              <Text style={styles.primaryButtonText}>
                Confirm location & continue
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>

        <View style={styles.card}>
          <MaterialCommunityIcons
            name="barcode-scan"
            size={44}
            color={colors.gold}
          />

          <Text style={styles.cardTitle}>
            Step 3. Scan your product
          </Text>

          <Text style={styles.description}>
            First scan the product barcode to identify the product.
            Then scan its individual QR credential to retrieve its
            registered serial number.
          </Text>

          <TouchableOpacity
            style={[
              styles.primaryButton,
              (!locationConfirmed || !locationPhoto) && {
                opacity: 0.45,
              },
            ]}
            onPress={openScanner}
            disabled={!locationConfirmed || !locationPhoto}
          >
            <Text style={styles.primaryButtonText}>
              Open camera scanner
            </Text>
          </TouchableOpacity>
        </View>

        <InfoCard
          icon="information-circle-outline"
          title="Identify product"
          text="Scan the barcode to retrieve available product information, then scan the individual QR credential to obtain the VERITY registry response."
        />
      </ScrollView>
    );
  }

  // HISTORY SCREEN
  if (screen === "History") {
    return (
      <ScrollView
        style={styles.page}
        contentContainerStyle={styles.content}
      >
        <Text style={styles.eyebrow}>
          YOUR ACTIVITY
        </Text>

        <Text style={styles.title}>
          Scan history
        </Text>

        {records.length > 0 ? (
          records.map((record, index) => (
            <TouchableOpacity
              key={record.id || index}
              activeOpacity={0.8}
              onPress={() => openHistoryRecord(record.id)}
              style={styles.historyTouchable}
            >
              <ScanRow record={record} />

              <View style={styles.historyOpenHint}>
                <Text style={styles.historyOpenText}>
                  View verification details
                </Text>

                <Ionicons
                  name="chevron-forward"
                  size={17}
                  color={colors.gold}
                />
              </View>
            </TouchableOpacity>
          ))
        ) : (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              No scans yet
            </Text>

            <Text style={styles.description}>
              Start scanning products to review their available details.
            </Text>
          </View>
        )}
      </ScrollView>
    );
  }

  // PROFILE SCREEN
  if (screen === "Profile") {
    return (
      <ScrollView
        style={styles.page}
        contentContainerStyle={styles.content}
      >
        <Text style={styles.eyebrow}>
          YOUR ACCOUNT
        </Text>

        <Text style={styles.title}>
          Profile
        </Text>

        <InfoCard
          icon="shield-checkmark-outline"
          title="VERITY"
          text="Review your account information and verification activity."
        />
      </ScrollView>
    );
  }

  // ALERTS SCREEN
  if (screen === "Alerts") {
    return (
      <ScrollView
        style={styles.page}
        contentContainerStyle={styles.content}
      >
        <Text style={styles.eyebrow}>
          PRODUCT SAFETY
        </Text>

        <Text style={styles.title}>
          Alerts
        </Text>

        <InfoCard
          icon="notifications-outline"
          title="Product alerts"
          text="Published product alerts will appear here when an alerts feed is connected."
        />
      </ScrollView>
    );
  }

  // LIVE PRODUCT REGISTRY
  if (screen === "Registry") {
    return (
      <ScrollView
        style={styles.page}
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
      >
        <Text style={styles.eyebrow}>
          VERITY / PRODUCT DATABASE
        </Text>

        <Text style={styles.title}>
          Product Registry
        </Text>

        <Text style={styles.description}>
          Browse product catalogue records registered with VERITY.
          These records identify product types. They do not by themselves
          prove that an individual bottle or package is authentic.
        </Text>

        <View style={styles.registrySearchWrap}>
          <Ionicons
            name="search-outline"
            size={20}
            color={colors.muted}
          />

          <TextInput
            value={registrySearch}
            onChangeText={setRegistrySearch}
            placeholder="Search brand, product or barcode"
            placeholderTextColor={colors.muted}
            style={styles.registrySearch}
            autoCapitalize="none"
            autoCorrect={false}
          />

          {registrySearch.length > 0 ? (
            <TouchableOpacity
              onPress={() => setRegistrySearch("")}
            >
              <Ionicons
                name="close-circle"
                size={19}
                color={colors.muted}
              />
            </TouchableOpacity>
          ) : null}
        </View>

        {registryLoading ? (
          <View style={styles.loading}>
            <ActivityIndicator
              size="large"
              color={colors.gold}
            />
            <Text style={styles.description}>
              Loading registered products...
            </Text>
          </View>
        ) : registryError ? (
          <View style={styles.card}>
            <Ionicons
              name="alert-circle-outline"
              size={32}
              color={colors.gold}
            />

            <Text style={styles.cardTitle}>
              Registry unavailable
            </Text>

            <Text style={styles.description}>
              {registryError}
            </Text>

            <TouchableOpacity
              style={styles.primaryButton}
              onPress={() => void loadRegistry()}
            >
              <Text style={styles.primaryButtonText}>
                Try again
              </Text>
            </TouchableOpacity>
          </View>
        ) : filteredRegistryProducts.length > 0 ? (
          <>
            <Text style={styles.registryCount}>
              {filteredRegistryProducts.length} catalogue record
              {filteredRegistryProducts.length === 1 ? "" : "s"}
            </Text>

            {filteredRegistryProducts.map((item) => (
              <View
                key={item.id}
                style={styles.registryItem}
              >
                <View style={styles.registryItemTop}>
                  <View style={styles.registryIcon}>
                    <MaterialCommunityIcons
                      name="package-variant-closed"
                      size={23}
                      color={colors.gold}
                    />
                  </View>

                  <View style={{ flex: 1 }}>
                    <Text style={styles.registryBrand}>
                      {item.brand || "Brand unavailable"}
                    </Text>

                    <Text style={styles.registryName}>
                      {item.product_name || "Product name unavailable"}
                    </Text>
                  </View>
                </View>

                {item.packaging ? (
                  <Text style={styles.registryMeta}>
                    Packaging: {item.packaging}
                  </Text>
                ) : null}

                {item.barcode ? (
                  <Text style={styles.registryMeta}>
                    Barcode: {item.barcode}
                  </Text>
                ) : null}

                <Text style={styles.registryNotice}>
                  Catalogue information only. Scan the individual
                  product QR credential to request a VERITY verification.
                </Text>
              </View>
            ))}
          </>
        ) : (
          <View style={styles.card}>
            <Text style={styles.cardTitle}>
              {registrySearch.trim()
                ? "No matching products"
                : "No catalogue records"}
            </Text>

            <Text style={styles.description}>
              {registrySearch.trim()
                ? "Try another brand, product name or barcode."
                : "There are currently no public product catalogue records to display."}
            </Text>
          </View>
        )}

        <View style={styles.card}>
          <MaterialCommunityIcons
            name="shield-check-outline"
            size={35}
            color={colors.gold}
          />

          <Text style={styles.cardTitle}>
            Verify an individual product
          </Text>

          <Text style={styles.description}>
            Product catalogue information is different from individual
            package verification. Use the scanner to check a barcode
            and its matching QR credential.
          </Text>

          <TouchableOpacity
            style={styles.primaryButton}
            onPress={openVerifyScreen}
          >
            <Text style={styles.primaryButtonText}>
              Identify product
            </Text>
          </TouchableOpacity>
        </View>
      </ScrollView>
    );
  }

  // COMPANY PORTAL SCREEN
  if (screen === "Company") {
    return (
      <ScrollView
        style={styles.page}
        contentContainerStyle={styles.content}
      >
        <Text style={styles.eyebrow}>
          VERITY / BUSINESS SOLUTIONS
        </Text>

        <Text style={styles.title}>
          Company Portal
        </Text>

        <Text style={styles.description}>
          A dedicated space for food manufacturers and authorised
          brand representatives to manage product verification.
        </Text>

        <View style={styles.card}>
          <MaterialCommunityIcons
            name="domain"
            size={42}
            color={colors.gold}
          />

          <Text style={styles.cardTitle}>
            Manufacturer dashboard
          </Text>

          <Text style={styles.description}>
            Manufacturer accounts access their dedicated dashboard
            after signing in with an authorised account.
          </Text>
        </View>

        <InfoCard
          icon="shield-checkmark-outline"
          title="Authorised access"
          text="Manufacturer access is controlled by VERITY account roles. Sign in with an authorised manufacturer account to access the fleet and company dashboard."
        />
      </ScrollView>
    );
  }

  // HOME FALLBACK
  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.content}
    >
      <Text style={styles.eyebrow}>
        VERITY / PRODUCT INTELLIGENCE
      </Text>

      <Text style={styles.title}>
        Look closer.
      </Text>

      <Text style={styles.description}>
        Review food product information and check available
        verification records before you buy.
      </Text>

      <View style={styles.hero}>
        <MaterialCommunityIcons
          name="barcode-scan"
          size={48}
          color={colors.gold}
        />

        <Text style={styles.heroTitle}>
          Know what you're checking.
        </Text>

        <Text style={styles.description}>
          Scan a product barcode, review its details, and
          check the individual product's QR credential against
          the VERITY registry.
        </Text>

        <TouchableOpacity
          style={styles.primaryButton}
          onPress={openVerifyScreen}
        >
          <Text style={styles.primaryButtonText}>
            Identify product
          </Text>
        </TouchableOpacity>
      </View>

      <Text style={styles.sectionTitle}>
        How it works
      </Text>

      <InfoCard
        icon="scan-outline"
        title="01. Locate"
        text="Detect and confirm your GPS location before scanning."
      />

      <InfoCard
        icon="barcode-outline"
        title="02. Identify"
        text="Scan the product barcode and review its available information."
      />

      <InfoCard
        icon="qr-code-outline"
        title="03. Check the QR credential"
        text="Scan the individual QR credential to retrieve its registered product response."
      />

      <InfoCard
        icon="shield-checkmark-outline"
        title="04. Review"
        text="Review the registry response and risk assessment."
      />
    </ScrollView>
  );
}

const createStyles = (colors: ReturnType<typeof useTheme>["colors"]) => StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: colors.background,
  },

  content: {
    padding: 22,
    paddingBottom: 40,
  },

  eyebrow: {
    fontSize: 11,
    fontWeight: "700",
    letterSpacing: 2,
    color: colors.muted,
    marginBottom: 12,
  },

  title: {
    fontSize: 30,
    fontWeight: "800",
    color: colors.text,
    marginBottom: 12,
  },

  description: {
    fontSize: 14,
    lineHeight: 22,
    color: colors.muted,
    marginTop: 8,
    marginBottom: 18,
  },

  card: {
    padding: 22,
    borderRadius: 22,
    backgroundColor: colors.card,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: colors.border,
  },

  cardTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: colors.text,
    marginTop: 13,
    marginBottom: 8,
  },

  hero: {
    padding: 22,
    borderRadius: 24,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    marginTop: 10,
    marginBottom: 28,
  },

  heroTitle: {
    fontSize: 23,
    fontWeight: "800",
    color: colors.text,
    marginTop: 18,
  },

  primaryButton: {
    minHeight: 52,
    borderRadius: 15,
    backgroundColor: colors.navy,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 18,
    marginTop: 8,
  },

  primaryButtonText: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.white,
  },

  secondaryButton: {
    minHeight: 48,
    borderRadius: 15,
    backgroundColor: colors.card,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 12,
    borderWidth: 1,
    borderColor: colors.border,
  },

  secondaryText: {
    fontSize: 14,
    fontWeight: "700",
    color: colors.text,
  },

  loading: {
    padding: 24,
    alignItems: "center",
    gap: 14,
  },

  productImage: {
    width: "100%",
    height: 200,
    borderRadius: 16,
    backgroundColor: colors.white,
    marginBottom: 18,
  },

  locationCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 12,
    padding: 16,
    borderRadius: 18,
    backgroundColor: colors.card,
    marginBottom: 18,
    borderWidth: 1,
    borderColor: colors.border,
  },

  locationTitle: {
    fontSize: 13,
    fontWeight: "700",
    color: colors.text,
    marginBottom: 6,
  },

  locationPlace: {
    fontSize: 14,
    lineHeight: 21,
    fontWeight: "600",
    color: colors.text,
    marginBottom: 5,
  },

  locationDetails: {
    fontSize: 12,
    lineHeight: 19,
    color: colors.muted,
  },

  accuracyText: {
    fontSize: 12,
    lineHeight: 19,
    color: colors.gold,
    fontWeight: "700",
    marginTop: 7,
  },

  locationMapImage: {
    width: "100%",
    height: 180,
    borderRadius: 13,
    marginTop: 12,
    backgroundColor: colors.background,
  },

  locationPreview: {
    padding: 14,
    borderRadius: 14,
    backgroundColor: colors.background,
    marginTop: 12,
  },

  photoSection: {
    padding: 14,
    borderRadius: 16,
    backgroundColor: colors.background,
    marginTop: 14,
  },

  locationPhoto: {
    width: "100%",
    height: 200,
    borderRadius: 14,
    marginTop: 12,
  },

  photoPlaceholder: {
    minHeight: 130,
    borderRadius: 14,
    backgroundColor: colors.card,
    alignItems: "center",
    justifyContent: "center",
    padding: 18,
    marginTop: 12,
  },

  photoPlaceholderText: {
    fontSize: 12,
    color: colors.muted,
    textAlign: "center",
    marginTop: 10,
  },

  photoSuccess: {
    fontSize: 12,
    color: colors.gold,
    fontWeight: "700",
    marginTop: 10,
    lineHeight: 18,
  },

  errorText: {
    color: "#D18A7E",
    fontSize: 13,
    lineHeight: 20,
    marginTop: 12,
  },

  locationInput: {
    minHeight: 52,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 12,
    paddingHorizontal: 14,
    color: colors.text,
    backgroundColor: colors.card,
    fontSize: 14,
    marginTop: 8,
  },

  formTitle: {
    fontSize: 19,
    fontWeight: "800",
    color: colors.text,
    marginTop: 16,
  },

  formDescription: {
    fontSize: 13,
    lineHeight: 20,
    color: colors.muted,
    marginTop: 8,
    marginBottom: 18,
  },

  historyTouchable: {
    marginBottom: 13,
    borderRadius: 16,
    overflow: "hidden",
  },

  historyOpenHint: {
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    paddingHorizontal: 15,
    paddingVertical: 11,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },

  historyOpenText: {
    fontSize: 11,
    fontWeight: "700",
    color: colors.gold,
  },

  registrySearchWrap: {
    minHeight: 52,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    borderRadius: 14,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 16,
  },

  registrySearch: {
    flex: 1,
    minHeight: 50,
    color: colors.text,
    fontSize: 13,
  },

  registryCount: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "700",
    marginBottom: 12,
  },

  registryItem: {
    padding: 16,
    borderRadius: 17,
    backgroundColor: colors.card,
    borderWidth: 1,
    borderColor: colors.border,
    marginBottom: 12,
  },

  registryItemTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 12,
  },

  registryIcon: {
    width: 44,
    height: 44,
    borderRadius: 13,
    backgroundColor: colors.background,
    alignItems: "center",
    justifyContent: "center",
  },

  registryBrand: {
    color: colors.gold,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1,
    marginBottom: 4,
  },

  registryName: {
    color: colors.text,
    fontSize: 15,
    fontWeight: "800",
  },

  registryMeta: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 19,
    marginTop: 4,
  },

  registryNotice: {
    color: colors.muted,
    fontSize: 10,
    lineHeight: 16,
    marginTop: 12,
    paddingTop: 10,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },

  sectionTitle: {
    fontSize: 19,
    fontWeight: "800",
    color: colors.text,
    marginBottom: 16,
  },
});
