import React, { useRef, useState } from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  Alert,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import {
  CameraView,
  scanFromURLAsync,
  useCameraPermissions,
  type BarcodeType,
  type BarcodeScanningResult,
} from "expo-camera";
import * as ImagePicker from "expo-image-picker";
import { C } from "./components";

type ScannerScreenProps = {
  onScan: (code: string) => void;
  onCancel: () => void;
  qrOnly: boolean;
};

const QR_MARKER = "__VERITY_QR__:";

const BARCODE_TYPES: BarcodeType[] = [
  "ean13",
  "ean8",
  "upc_a",
  "upc_e",
  "code128",
  "code39",
  "code93",
  "itf14",
];

type ImageScanResult = {
  data?: unknown;
  rawValue?: unknown;
  type?: unknown;
  [key: string]: unknown;
};

export default function ScannerScreen({
  onScan,
  onCancel,
  qrOnly,
}: ScannerScreenProps) {
  const [permission, requestPermission] =
    useCameraPermissions();

  const [processingImage, setProcessingImage] =
    useState(false);

  const [hasScanned, setHasScanned] =
    useState(false);

  const scanLock = useRef(false);

  const getResultData = (
    item: ImageScanResult
  ): string => {
    if (
      typeof item.data === "string" &&
      item.data.trim().length > 0
    ) {
      return item.data.trim();
    }

    if (
      typeof item.rawValue === "string" &&
      item.rawValue.trim().length > 0
    ) {
      return item.rawValue.trim();
    }

    return "";
  };

  const submitCode = (
    data: string,
    type: BarcodeType
  ) => {
    const cleaned =
      typeof data === "string" ? data.trim() : "";

    if (!cleaned || scanLock.current) {
      return;
    }

    // Enforce the current scanning stage.
    if (qrOnly && type !== "qr") {
      Alert.alert(
        "QR code required",
        "The product barcode has already been captured. Scan or upload the QR verification credential on this same product."
      );
      return;
    }

    if (!qrOnly && type === "qr") {
      Alert.alert(
        "Product barcode required",
        "Scan or upload the product barcode first. QR credentials are accepted only after the barcode has been identified."
      );
      return;
    }

    let result = cleaned;

    if (type === "qr") {
      let qrPayload = cleaned;

      // Remove duplicate VERITY prefixes.
      while (qrPayload.startsWith(QR_MARKER)) {
        qrPayload = qrPayload
          .slice(QR_MARKER.length)
          .trim();
      }

      if (!qrPayload) {
        Alert.alert(
          "Invalid QR code",
          "The QR code does not contain a readable verification token."
        );
        return;
      }

      result = `${QR_MARKER}${qrPayload}`;
    }

    scanLock.current = true;
    setHasScanned(true);

    onScan(result);
  };

  const handleCameraScan = (
    result: BarcodeScanningResult
  ) => {
    if (
      !result ||
      typeof result.data !== "string"
    ) {
      return;
    }

    // CameraView is configured for only one code category
    // at a time. This additional check prevents wrong-stage
    // results from being accepted.
    if (qrOnly && result.type !== "qr") {
      return;
    }

    if (!qrOnly && result.type === "qr") {
      return;
    }

    submitCode(result.data, result.type);
  };

  const uploadCodeImage = async () => {
    if (processingImage || scanLock.current) {
      return;
    }

    try {
      const permissionResult =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permissionResult.granted) {
        Alert.alert(
          "Gallery permission needed",
          "Allow VERITY to access your photos so you can upload the required code image."
        );
        return;
      }

      const pickerResult =
        await ImagePicker.launchImageLibraryAsync({
          mediaTypes: ["images"],
          allowsEditing: false,
          quality: 1,
        });

      if (
        pickerResult.canceled ||
        !pickerResult.assets ||
        !pickerResult.assets[0]?.uri
      ) {
        return;
      }

      setProcessingImage(true);

      const imageUri = pickerResult.assets[0].uri;

      // Only scan the code type allowed at this stage.
      const allowedTypes: BarcodeType[] = qrOnly
        ? ["qr"]
        : BARCODE_TYPES;

      let detectedResults: ImageScanResult[] = [];

      try {
        const results = await scanFromURLAsync(
          imageUri,
          allowedTypes
        );

        if (Array.isArray(results)) {
          detectedResults =
            results as ImageScanResult[];
        }
      } catch (error) {
        const errorMessage =
          error instanceof Error
            ? error.message
            : String(error);

        Alert.alert(
          "Image scanning failed",
          errorMessage
        );
        return;
      }

      const codeMatch = detectedResults.find(
        (item) => getResultData(item).length > 0
      );

      if (!codeMatch) {
        Alert.alert(
          qrOnly
            ? "QR code required"
            : "Product barcode required",
          qrOnly
            ? "This stage accepts only the QR verification credential on the product. A barcode image will not be accepted."
            : "This stage accepts only the product barcode. A QR code image will not be accepted."
        );
        return;
      }

      const codeData = getResultData(codeMatch);

      let detectedType: BarcodeType;

      if (qrOnly) {
        detectedType = "qr";
      } else if (
        typeof codeMatch.type === "string" &&
        BARCODE_TYPES.includes(
          codeMatch.type as BarcodeType
        )
      ) {
        detectedType = codeMatch.type as BarcodeType;
      } else {
        detectedType = "code128";
      }

      submitCode(codeData, detectedType);
    } catch (error) {
      const errorMessage =
        error instanceof Error
          ? error.message
          : String(error || "Unknown error");

      Alert.alert(
        "Image scanning failed",
        errorMessage
      );
    } finally {
      setProcessingImage(false);
    }
  };

  if (!permission) {
    return (
      <View style={styles.center}>
        <ActivityIndicator
          size="large"
          color={C.gold}
        />

        <Text style={styles.text}>
          Checking camera permission...
        </Text>
      </View>
    );
  }

  if (!permission.granted) {
    return (
      <View style={styles.center}>
        <View style={styles.permissionIcon}>
          <Ionicons
            name="camera-outline"
            size={38}
            color={C.gold}
          />
        </View>

        <Text style={styles.title}>
          Camera access needed
        </Text>

        <Text style={styles.text}>
          {qrOnly
            ? "Allow camera access to scan the individual QR verification credential. You can also upload a QR image from your gallery."
            : "Allow camera access to scan the product barcode. You can also upload a barcode image from your gallery."}
        </Text>

        <TouchableOpacity
          style={styles.button}
          onPress={requestPermission}
          activeOpacity={0.85}
        >
          <Ionicons
            name="camera"
            size={19}
            color="#FFFFFF"
          />

          <Text style={styles.buttonText}>
            Allow camera access
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={uploadCodeImage}
          disabled={processingImage}
          activeOpacity={0.85}
        >
          {processingImage ? (
            <ActivityIndicator color={C.navy} />
          ) : (
            <Ionicons
              name="image-outline"
              size={20}
              color={C.navy}
            />
          )}

          <Text style={styles.secondaryButtonText}>
            {processingImage
              ? "Reading image..."
              : qrOnly
                ? "Upload QR code image"
                : "Upload product barcode image"}
          </Text>
        </TouchableOpacity>

        <TouchableOpacity onPress={onCancel}>
          <Text style={styles.cancelText}>
            Cancel
          </Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <CameraView
        style={StyleSheet.absoluteFillObject}
        facing="back"
        barcodeScannerSettings={{
          barcodeTypes: qrOnly
            ? ["qr"]
            : BARCODE_TYPES,
        }}
        onBarcodeScanned={
          hasScanned ? undefined : handleCameraScan
        }
      />

      <View style={styles.overlay}>
        <TouchableOpacity
          style={styles.closeButton}
          onPress={onCancel}
          activeOpacity={0.8}
        >
          <Ionicons
            name="close"
            size={25}
            color="#FFFFFF"
          />
        </TouchableOpacity>

        <View style={styles.heading}>
          <Text style={styles.headingTitle}>
            {qrOnly
              ? "Scan product QR"
              : "Scan product barcode"}
          </Text>

          <Text style={styles.instruction}>
            {qrOnly
              ? "The product barcode has been captured. Now scan or upload the QR verification credential on this same product. Barcodes are not accepted at this stage."
              : "Scan or upload the product barcode to identify the product. QR codes are not accepted at this stage."}
          </Text>
        </View>

        <View style={styles.scanArea}>
          <View style={styles.scanFrame}>
            <View style={styles.cornerTopLeft} />
            <View style={styles.cornerTopRight} />
            <View style={styles.cornerBottomLeft} />
            <View style={styles.cornerBottomRight} />
            <View style={styles.scanLine} />
          </View>

          <Text style={styles.frameHint}>
            Align the complete code within the frame
          </Text>
        </View>

        <View style={styles.bottomPanel}>
          <TouchableOpacity
            style={styles.uploadButton}
            onPress={uploadCodeImage}
            disabled={processingImage}
            activeOpacity={0.85}
          >
            {processingImage ? (
              <ActivityIndicator color={C.navy} />
            ) : (
              <View style={styles.uploadIcon}>
                <Ionicons
                  name="image-outline"
                  size={23}
                  color={C.navy}
                />
              </View>
            )}

            <View style={styles.uploadTextContainer}>
              <Text style={styles.uploadTitle}>
                {processingImage
                  ? "Reading image..."
                  : qrOnly
                    ? "Upload QR code image"
                    : "Upload product barcode image"}
              </Text>

              <Text style={styles.uploadSubtitle}>
                {qrOnly
                  ? "Select the QR credential from your gallery"
                  : "Select the product barcode from your gallery"}
              </Text>
            </View>

            <Ionicons
              name="chevron-forward"
              size={20}
              color={C.muted}
            />
          </TouchableOpacity>

          <Text style={styles.footerText}>
            Product barcodes identify catalogue products.
            QR credentials are checked against the matching
            product record and individual bottle registry.
            Uploading an image does not bypass location or
            verification requirements.
          </Text>
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000000",
  },

  overlay: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 24,
  },

  heading: {
    position: "absolute",
    top: 90,
    left: 24,
    right: 24,
    alignItems: "center",
  },

  headingTitle: {
    color: "#FFFFFF",
    fontSize: 26,
    fontWeight: "800",
    marginBottom: 10,
    letterSpacing: -0.5,
    textAlign: "center",
  },

  instruction: {
    color: "rgba(255,255,255,0.8)",
    fontSize: 14,
    lineHeight: 21,
    textAlign: "center",
  },

  closeButton: {
    position: "absolute",
    top: 40,
    right: 20,
    width: 44,
    height: 44,
    borderRadius: 22,
    backgroundColor: "rgba(0,0,0,0.65)",
    alignItems: "center",
    justifyContent: "center",
    zIndex: 5,
  },

  scanArea: {
    alignItems: "center",
    justifyContent: "center",
  },

  scanFrame: {
    width: 285,
    height: 220,
    position: "relative",
    alignItems: "center",
    justifyContent: "center",
  },

  cornerTopLeft: {
    position: "absolute",
    top: 0,
    left: 0,
    width: 38,
    height: 38,
    borderTopWidth: 4,
    borderLeftWidth: 4,
    borderColor: "#FFFFFF",
    borderTopLeftRadius: 12,
  },

  cornerTopRight: {
    position: "absolute",
    top: 0,
    right: 0,
    width: 38,
    height: 38,
    borderTopWidth: 4,
    borderRightWidth: 4,
    borderColor: "#FFFFFF",
    borderTopRightRadius: 12,
  },

  cornerBottomLeft: {
    position: "absolute",
    bottom: 0,
    left: 0,
    width: 38,
    height: 38,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
    borderColor: "#FFFFFF",
    borderBottomLeftRadius: 12,
  },

  cornerBottomRight: {
    position: "absolute",
    bottom: 0,
    right: 0,
    width: 38,
    height: 38,
    borderBottomWidth: 4,
    borderRightWidth: 4,
    borderColor: "#FFFFFF",
    borderBottomRightRadius: 12,
  },

  scanLine: {
    width: "82%",
    height: 2,
    backgroundColor: C.gold,
    opacity: 0.9,
  },

  frameHint: {
    color: "rgba(255,255,255,0.8)",
    fontSize: 12,
    marginTop: 17,
    textAlign: "center",
  },

  bottomPanel: {
    position: "absolute",
    bottom: 26,
    left: 0,
    right: 0,
    alignItems: "center",
  },

  uploadButton: {
    width: "100%",
    minHeight: 82,
    backgroundColor: C.background,
    borderRadius: 18,
    paddingHorizontal: 16,
    paddingVertical: 14,
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
  },

  uploadIcon: {
    width: 44,
    height: 44,
    borderRadius: 13,
    backgroundColor: "#EDE7D9",
    alignItems: "center",
    justifyContent: "center",
  },

  uploadTextContainer: {
    flex: 1,
  },

  uploadTitle: {
    color: C.navy,
    fontSize: 15,
    fontWeight: "800",
  },

  uploadSubtitle: {
    color: C.muted,
    fontSize: 12,
    marginTop: 5,
  },

  footerText: {
    color: "rgba(255,255,255,0.85)",
    fontSize: 11,
    lineHeight: 17,
    textAlign: "center",
    marginTop: 15,
    paddingHorizontal: 10,
  },

  center: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 28,
    backgroundColor: C.background,
    gap: 16,
  },

  permissionIcon: {
    width: 76,
    height: 76,
    borderRadius: 24,
    backgroundColor: "#EDE7D9",
    alignItems: "center",
    justifyContent: "center",
  },

  title: {
    color: C.navy,
    fontSize: 21,
    fontWeight: "800",
    textAlign: "center",
  },

  text: {
    color: C.muted,
    fontSize: 14,
    textAlign: "center",
    lineHeight: 22,
  },

  button: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    paddingHorizontal: 22,
    paddingVertical: 15,
    borderRadius: 13,
    backgroundColor: C.navy,
  },

  buttonText: {
    color: "#FFFFFF",
    fontWeight: "700",
    fontSize: 14,
  },

  secondaryButton: {
    width: "100%",
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    paddingHorizontal: 18,
    paddingVertical: 14,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: C.border,
  },

  secondaryButtonText: {
    color: C.navy,
    fontWeight: "700",
    fontSize: 14,
  },

  cancelText: {
    color: C.navy,
    padding: 12,
    fontWeight: "600",
  },
});
