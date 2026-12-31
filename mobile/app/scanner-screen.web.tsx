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
import { BrowserMultiFormatReader } from "@zxing/browser";
import { C } from "./components";

type ScannerScreenProps = {
  onScan: (code: string) => void;
  onCancel: () => void;
  qrOnly: boolean;
};

const QR_MARKER = "__VERITY_QR__:";

const BARCODE_FORMATS = [
  "EAN_13",
  "EAN_8",
  "UPC_A",
  "UPC_E",
  "CODE_128",
  "CODE_39",
  "CODE_93",
  "ITF",
];

export default function ScannerScreen({
  onScan,
  onCancel,
  qrOnly,
}: ScannerScreenProps) {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const readerRef = useRef<BrowserMultiFormatReader | null>(null);
  const controlsRef = useRef<any>(null);
  const scanLock = useRef(false);

  const [cameraOn, setCameraOn] = useState(false);
  const [processing, setProcessing] = useState(false);
  const [cameraError, setCameraError] = useState("");

  const stopCamera = () => {
    try {
      controlsRef.current?.stop();
    } catch {
      // Camera may already be stopped.
    }

    controlsRef.current = null;
    setCameraOn(false);
  };

  const submitCode = (
    rawData: string,
    format: string
  ) => {
    const cleaned = rawData.trim();

    if (!cleaned || scanLock.current) {
      return;
    }

    const isQR = format === "QR_CODE";
    const isBarcode = BARCODE_FORMATS.includes(format);

    if (qrOnly && !isQR) {
      return;
    }

    if (!qrOnly && (!isBarcode || isQR)) {
      return;
    }

    let finalResult = cleaned;

    if (isQR) {
      let payload = cleaned;

      while (payload.startsWith(QR_MARKER)) {
        payload = payload
          .slice(QR_MARKER.length)
          .trim();
      }

      if (!payload) {
        Alert.alert(
          "Invalid QR code",
          "This QR code does not contain a readable VERITY verification credential."
        );
        return;
      }

      finalResult = `${QR_MARKER}${payload}`;
    }

    scanLock.current = true;
    stopCamera();
    onScan(finalResult);
  };

  const startCamera = async () => {
    if (cameraOn || scanLock.current) {
      return;
    }

    setCameraError("");

    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError(
        "Camera access is unavailable. Open VERITY using HTTPS in Safari or another supported browser."
      );
      return;
    }

    if (!videoRef.current) {
      setCameraError(
        "Camera preview is not ready. Please try again."
      );
      return;
    }

    try {
      const reader = new BrowserMultiFormatReader();

      readerRef.current = reader;

      const controls = await reader.decodeFromVideoDevice(
        undefined,
        videoRef.current,
        (result) => {
          if (!result || scanLock.current) {
            return;
          }

          const format = String(
            result.getBarcodeFormat()
          );

          submitCode(result.getText(), format);
        }
      );

      controlsRef.current = controls;
      setCameraOn(true);
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : "Unable to access the camera.";

      setCameraError(
        `${message} Check your browser camera permission and try again.`
      );

      stopCamera();
    }
  };

  const uploadCodeImage = async (
    file?: File
  ) => {
    if (!file || processing || scanLock.current) {
      return;
    }

    setProcessing(true);

    const imageUrl = URL.createObjectURL(file);

    try {
      const reader = new BrowserMultiFormatReader();

      const result = await reader.decodeFromImageUrl(
        imageUrl
      );

      const format = String(
        result.getBarcodeFormat()
      );

      const isQR = format === "QR_CODE";
      const isBarcode = BARCODE_FORMATS.includes(format);

      if (qrOnly && !isQR) {
        Alert.alert(
          "QR code required",
          "This stage accepts only the QR verification credential. A product barcode will not be accepted."
        );
        return;
      }

      if (!qrOnly && !isBarcode) {
        Alert.alert(
          "Product barcode required",
          "This stage accepts only a supported product barcode. A QR code will not be accepted."
        );
        return;
      }

      submitCode(result.getText(), format);
    } catch {
      Alert.alert(
        "Code not detected",
        "VERITY could not read a supported code from this image. Try a clearer image with the complete code visible."
      );
    } finally {
      URL.revokeObjectURL(imageUrl);
      setProcessing(false);

      if (inputRef.current) {
        inputRef.current.value = "";
      }
    }
  };

  React.useEffect(() => {
    return () => {
      try {
        controlsRef.current?.stop();
      } catch {
        // Ignore cleanup errors.
      }
    };
  }, []);

  const videoPreview = React.createElement(
    "video" as any,
    {
      ref: (node: HTMLVideoElement | null) => {
        videoRef.current = node;
      },
      autoPlay: true,
      muted: true,
      playsInline: true,
      style: {
        width: "100%",
        height: "100%",
        objectFit: "cover",
        borderRadius: 18,
        backgroundColor: "#000000",
      },
    }
  );

  const fileInput = React.createElement(
    "input" as any,
    {
      ref: (node: HTMLInputElement | null) => {
        inputRef.current = node;
      },
      type: "file",
      accept: "image/*",
      style: {
        display: "none",
      },
      onChange: (event: any) => {
        const file = event.target.files?.[0];

        if (file) {
          uploadCodeImage(file);
        }
      },
    }
  );

  return (
    <View style={styles.container}>
      {fileInput}

      <View style={styles.header}>
        <TouchableOpacity
          style={styles.closeButton}
          onPress={() => {
            stopCamera();
            onCancel();
          }}
        >
          <Ionicons
            name="close"
            size={24}
            color="#FFFFFF"
          />
        </TouchableOpacity>

        <Text style={styles.heading}>
          {qrOnly
            ? "Scan product QR"
            : "Scan product barcode"}
        </Text>

        <Text style={styles.instruction}>
          {qrOnly
            ? "The product barcode has been captured. Now scan the QR verification credential on the same product."
            : "First identify the product by scanning its barcode. QR credentials are not accepted at this stage."}
        </Text>
      </View>

      <View style={styles.previewContainer}>
        {videoPreview}

        {!cameraOn && (
          <View style={styles.previewPlaceholder}>
            <Ionicons
              name="camera-outline"
              size={48}
              color={C.gold}
            />

            <Text style={styles.placeholderText}>
              Camera preview
            </Text>

            <Text style={styles.placeholderHint}>
              Start the camera to scan your code.
            </Text>
          </View>
        )}
      </View>

      {cameraError ? (
        <Text style={styles.errorText}>
          {cameraError}
        </Text>
      ) : null}

      <View style={styles.actions}>
        {!cameraOn ? (
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={startCamera}
            activeOpacity={0.85}
          >
            <Ionicons
              name="camera"
              size={21}
              color="#FFFFFF"
            />

            <Text style={styles.primaryButtonText}>
              Start camera
            </Text>
          </TouchableOpacity>
        ) : (
          <TouchableOpacity
            style={styles.primaryButton}
            onPress={stopCamera}
            activeOpacity={0.85}
          >
            <Ionicons
              name="pause-circle-outline"
              size={21}
              color="#FFFFFF"
            />

            <Text style={styles.primaryButtonText}>
              Stop camera
            </Text>
          </TouchableOpacity>
        )}

        <TouchableOpacity
          style={styles.secondaryButton}
          onPress={() => inputRef.current?.click()}
          disabled={processing}
          activeOpacity={0.85}
        >
          {processing ? (
            <ActivityIndicator color={C.navy} />
          ) : (
            <Ionicons
              name="image-outline"
              size={21}
              color={C.navy}
            />
          )}

          <Text style={styles.secondaryButtonText}>
            {processing
              ? "Reading image..."
              : qrOnly
                ? "Upload QR image"
                : "Upload barcode image"}
          </Text>
        </TouchableOpacity>

        <Text style={styles.footerText}>
          {qrOnly
            ? "Only QR verification credentials are accepted at this stage."
            : "Only supported product barcodes are accepted at this stage."}
        </Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    minHeight: 600,
    backgroundColor: C.background,
    padding: 20,
    justifyContent: "space-between",
  },

  header: {
    alignItems: "center",
    paddingTop: 20,
    paddingBottom: 20,
  },

  closeButton: {
    alignSelf: "flex-end",
    width: 42,
    height: 42,
    borderRadius: 21,
    backgroundColor: C.navy,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },

  heading: {
    fontSize: 25,
    fontWeight: "800",
    color: C.navy,
    textAlign: "center",
  },

  instruction: {
    fontSize: 14,
    color: C.muted,
    lineHeight: 22,
    textAlign: "center",
    marginTop: 10,
    maxWidth: 480,
  },

  previewContainer: {
    width: "100%",
    maxWidth: 520,
    height: 300,
    alignSelf: "center",
    backgroundColor: "#000000",
    borderRadius: 18,
    overflow: "hidden",
    position: "relative",
  },

  previewPlaceholder: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#101B2D",
    gap: 10,
  },

  placeholderText: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "700",
  },

  placeholderHint: {
    color: "#D5D5D5",
    fontSize: 13,
  },

  actions: {
    width: "100%",
    maxWidth: 520,
    alignSelf: "center",
    gap: 14,
    paddingTop: 24,
    paddingBottom: 20,
  },

  primaryButton: {
    minHeight: 54,
    borderRadius: 14,
    backgroundColor: C.navy,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },

  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 15,
    fontWeight: "700",
  },

  secondaryButton: {
    minHeight: 54,
    borderRadius: 14,
    backgroundColor: "#EDE7D9",
    borderWidth: 1,
    borderColor: C.border,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },

  secondaryButtonText: {
    color: C.navy,
    fontSize: 15,
    fontWeight: "700",
  },

  footerText: {
    fontSize: 12,
    lineHeight: 18,
    color: C.muted,
    textAlign: "center",
  },

  errorText: {
    color: C.navy,
    fontSize: 13,
    textAlign: "center",
    marginTop: 12,
  },
});
