
import React from "react";
import {
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import { C } from "./components";
import type { VerificationResponse } from "../verification";

export type ProductInfo = {
  name?: string;
  brand?: string;
  barcode?: string;
  image?: string;
  quantity?: string;
  categories?: string;
};

type ResultsScreenProps = {
  product: ProductInfo | null;
  barcode: string;
  nextScanLabel?: string;
  loading: boolean;
  message: string;
  verificationResult?: VerificationResponse | null;
  verificationMessage?: string;
  onScanAgain: () => void;
  onVerify: () => void;
};

function DetailRow({
  label,
  value,
}: {
  label: string;
  value: string;
}) {
  return (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );
}

export default function ResultsScreen({
  product,
  barcode,
  loading,
  message,
  verificationResult,
  verificationMessage,
  onScanAgain,
  onVerify,
  nextScanLabel = "Verify another product",
}: ResultsScreenProps) {
  const result = verificationResult || null;

  const rawStatus = String(
    result?.verification || ""
  ).trim().toUpperCase();

  // The Edge Function returns REGISTERED on a successful match.
  
  const isVerified =
    rawStatus === "VERIFIED" ||
    rawStatus === "REGISTERED";

  const isMismatch = rawStatus === "MISMATCH";

  const isUnregistered =
    rawStatus === "UNREGISTERED" ||
    rawStatus === "NOT_REGISTERED" ||
    rawStatus === "NOT_FOUND" ||
    rawStatus === "INVALID_QR";

  const isSuspicious =
    rawStatus === "SUSPICIOUS";



  
  const statusColor = isVerified
    ? C.blue
    : isSuspicious || isMismatch
      ? C.amber
      : C.grey;

  const statusLabel = isVerified
    ? "REGISTERED"
    : isUnregistered
      ? "UNREGISTERED"
      : isMismatch
        ? "MISMATCH"
        : rawStatus
          ? rawStatus.replace(/[_-]+/g, " ")
          : "NOT AVAILABLE";

  
  const identifierMatch =
    result?.identifiers_match === true
      ? "MATCHED"
      : result?.identifiers_match === false
        ? "DO NOT MATCH"
        : "NOT AVAILABLE";

  const riskScore =
    typeof result?.risk_score === "number"
      ? Math.max(0, Math.min(100, result.risk_score))
      : null;

  return (
    <View style={styles.container}>
      <View style={styles.heading}>
        <Text style={styles.eyebrow}>
          VERITY / PRODUCT INTELLIGENCE
        </Text>

        <Text style={styles.title}>
          {result ? "Verification result" : "Product details"}
        </Text>

        <Text style={styles.subtitle}>
          {result
            ? "Review the registry response and available risk indicators."
            : "Review the product information before checking its individual QR credential."}
        </Text>
      </View>

      <View style={styles.productCard}>
        <View style={styles.productIcon}>
          <Ionicons
            name="cube-outline"
            size={29}
            color={C.gold}
          />
        </View>

        <Text style={styles.sectionEyebrow}>
          IDENTIFIED PRODUCT
        </Text>

        <Text style={styles.productName}>
          {result?.product?.product_name ||
            product?.name ||
            "Product not identified"}
        </Text>

        <Text style={styles.brand}>
          {result?.product?.brand ||
            product?.brand ||
            "Brand unavailable"}
        </Text>

        <View style={styles.divider} />

        <DetailRow
          label="BARCODE"
          value={barcode || "Not available"}
        />

        <DetailRow
          label="PACKAGE SIZE"
          value={product?.quantity || "Not available"}
        />

        <DetailRow
          label="CATEGORY"
          value={product?.categories || "Not available"}
        />

        <Text style={styles.informationNote}>
          General product information is informational only.
          It does not establish individual package authenticity.
        </Text>
      </View>

      {result ? (
        <>
          <View style={styles.resultCard}>
            <View style={styles.resultTop}>
              <View
                style={[
                  styles.statusIcon,
                  { borderColor: statusColor },
                ]}
              >
                <Ionicons
                  name={
                    isVerified
                      ? "shield-checkmark"
                      : isSuspicious
                        ? "alert-circle"
                        : "help-circle"
                  }
                  size={30}
                  color={statusColor}
                />
              </View>

              <View style={{ flex: 1 }}>
                <Text style={styles.resultEyebrow}>
                  VERITY REGISTRY RESPONSE
                </Text>

                <Text
                  style={[
                    styles.statusText,
                    { color: statusColor },
                  ]}
                >
                  {statusLabel}
                </Text>
              </View>
            </View>

            <Text style={styles.resultExplanation}>
               
              {isVerified
                ? "The QR credential and product barcode matched an active VERITY registry record. This product is REGISTERED."
                : isMismatch
                  ? "This QR credential belongs to a different product or barcode. Do not accept this product as registered."
                  : isUnregistered
                    ? "This QR credential was not found in the VERITY registry. This product is UNREGISTERED."
                    : isSuspicious
                      ? "The verification service returned a SUSPICIOUS status. Do not assume this product is genuine. Review the reasons below."
                      : "The verification service could not confirm a registry match. Treat this result as inconclusive until the available details are reviewed."}

            </Text>

            <View style={styles.divider} />

            <Text style={styles.sectionEyebrow}>
              IDENTIFIER ASSESSMENT
            </Text>

            <DetailRow
              label="BARCODE AND QR MATCH"
              value={identifierMatch}
            />

            <DetailRow
              label="REGISTERED SERIAL NUMBER"
              value={
                result.product?.serial_number ||
                "Not available"
              }
            />

            <DetailRow
              label="REGISTERED BATCH"
              value={
                result.product?.batch_number ||
                "Not available"
              }
            />

            <DetailRow
              label="PACKAGING"
              value={
                result.product?.packaging ||
                "Not available"
              }
            />

          <DetailRow
  label="MANUFACTURING DATE"
  value={
    result.product?.production_date ||
    "Not provided"
  }
/>

<DetailRow
  label="EXPIRY DATE"
  value={
    result.product?.expiry_date ||
    "Not provided"
  }
/>

<DetailRow
  label="MANUFACTURING PLANT / LOCATION"
  value={
    result.product?.manufacturing_location ||
    "Not provided"
  }
/>  
            <View style={styles.riskPanel}>
              <Text style={styles.sectionEyebrow}>
                RISK ASSESSMENT
              </Text>

              <View style={styles.riskHeader}>
                <Text style={styles.riskLevel}>
                  {result.risk_level || "NOT AVAILABLE"}
                </Text>

                <Text style={styles.riskScore}>
                  {riskScore !== null
                    ? `${riskScore}/100`
                    : "N/A"}
                </Text>
              </View>

              {riskScore !== null ? (
                <View style={styles.progressTrack}>
                  <View
                    style={[
                      styles.progressFill,
                      {
                        width: `${riskScore}%`,
                        backgroundColor:
                          riskScore >= 70
                            ? C.red
                            : riskScore >= 35
                              ? C.amber
                              : C.blue,
                      },
                    ]}
                  />
                </View>
              ) : null}

              {result.risk_reasons?.length ? (
                <View style={styles.reasons}>
                  <Text style={styles.reasonHeading}>
                    Assessment reasons
                  </Text>

                  {result.risk_reasons.map(
                    (reason, index) => (
                      <View
                        key={`${index}-${reason}`}
                        style={styles.reasonRow}
                      >
                        <Ionicons
                          name="alert-circle-outline"
                          size={17}
                          color={C.amber}
                        />

                        <Text style={styles.reasonText}>
                          {reason}
                        </Text>
                      </View>
                    )
                  )}
                </View>
              ) : (
                <Text style={styles.noReasons}>
                  No additional risk reasons were supplied
                  by the verification service.
                </Text>
              )}
            </View>

            <View style={styles.divider} />

            <Text style={styles.sectionEyebrow}>
              VERIFICATION EVIDENCE
            </Text>

            <DetailRow
              label="PREVIOUS SCANS IN 24 HOURS"
              value={
                typeof result.previous_scans_24h === "number"
                  ? String(result.previous_scans_24h)
                  : "Not available"
              }
            />

            <DetailRow
              label="LOCATION RECORDED"
              value={
                result.location_recorded === true
                  ? "YES"
                  : result.location_recorded === false
                    ? "NO"
                    : "Not available"
              }
            />

            <Text style={styles.resultNote}>
              {verificationMessage ||
                result.note ||
                "Verification response received."}
            </Text>
          </View>

          <View style={styles.disclaimerCard}>
            <Ionicons
              name="information-circle-outline"
              size={20}
              color={C.gold}
            />

            <Text style={styles.disclaimer}>
              This assessment reflects the response and
              available signals returned by VERITY. It is
              not a substitute for regulatory inspection
              or independent laboratory testing.
            </Text>
          </View>

          <TouchableOpacity
            style={styles.primaryButton}
            onPress={onScanAgain}
            activeOpacity={0.85}
          >
            <Ionicons
              name="scan-outline"
              size={20}
              color={C.navy}
            />

           <Text style={styles.primaryButtonText}>
              {nextScanLabel}
            </Text>
          </TouchableOpacity>
        </>
      ) : (
        <>
          {message ? (
            <View style={styles.messageCard}>
              <Ionicons
                name="information-circle-outline"
                size={20}
                color={C.gold}
              />

              <Text style={styles.messageText}>
                {message}
              </Text>
            </View>
          ) : null}

          <TouchableOpacity
            style={styles.primaryButton}
            onPress={onVerify}
            disabled={loading || !barcode}
            activeOpacity={0.85}
          >
            {loading ? (
              <ActivityIndicator color={C.navy} />
            ) : (
              <>
                <Ionicons
                  name="shield-checkmark-outline"
                  size={20}
                  color={C.navy}
                />

                <Text style={styles.primaryButtonText}>
                  Continue verification
                </Text>
              </>
            )}
          </TouchableOpacity>

          <TouchableOpacity
            style={styles.secondaryButton}
            onPress={onScanAgain}
            activeOpacity={0.85}
          >
            <Ionicons
              name="scan-outline"
              size={19}
              color={C.gold}
            />

            <Text style={styles.secondaryButtonText}>
              Scan another product
            </Text>
          </TouchableOpacity>
        </>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    width: "100%",
  },
  heading: {
    marginBottom: 19,
  },
  eyebrow: {
    color: C.gold,
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1.8,
    marginBottom: 9,
  },
  title: {
    color: C.white,
    fontSize: 27,
    fontWeight: "900",
    letterSpacing: -0.7,
  },
  subtitle: {
    color: C.muted,
    fontSize: 12,
    lineHeight: 19,
    marginTop: 8,
  },
  productCard: {
    padding: 18,
    borderRadius: 19,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
    marginBottom: 14,
  },
  productIcon: {
    width: 53,
    height: 53,
    borderRadius: 16,
    backgroundColor: C.navy2,
    borderWidth: 1,
    borderColor: "#4A4639",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 17,
  },
  sectionEyebrow: {
    color: C.gold,
    fontSize: 9,
    fontWeight: "900",
    letterSpacing: 1.3,
    marginBottom: 9,
  },
  productName: {
    color: C.white,
    fontSize: 20,
    fontWeight: "900",
    lineHeight: 27,
  },
  brand: {
    color: C.muted,
    fontSize: 13,
    marginTop: 5,
  },
  divider: {
    height: 1,
    backgroundColor: C.line,
    marginVertical: 16,
  },
  detailRow: {
    paddingVertical: 9,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
  },
  detailLabel: {
    color: C.muted,
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1,
    marginBottom: 5,
  },
  detailValue: {
    color: C.white,
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 19,
  },
  informationNote: {
    color: C.muted,
    fontSize: 10,
    lineHeight: 16,
    marginTop: 14,
  },
  resultCard: {
    padding: 18,
    borderRadius: 19,
    backgroundColor: "#101C24",
    borderWidth: 1,
    borderColor: "#46503F",
    marginBottom: 13,
  },
  resultTop: {
    flexDirection: "row",
    alignItems: "center",
    gap: 13,
  },
  statusIcon: {
    width: 57,
    height: 57,
    borderRadius: 17,
    borderWidth: 1,
    backgroundColor: C.navy,
    alignItems: "center",
    justifyContent: "center",
  },
  resultEyebrow: {
    color: C.muted,
    fontSize: 8,
    fontWeight: "900",
    letterSpacing: 1.1,
    marginBottom: 6,
  },
  statusText: {
    fontSize: 19,
    fontWeight: "900",
  },
  resultExplanation: {
    color: C.muted,
    fontSize: 11,
    lineHeight: 18,
    marginTop: 15,
  },
  riskPanel: {
    padding: 14,
    borderRadius: 14,
    backgroundColor: C.navy,
    marginTop: 16,
  },
  riskHeader: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  riskLevel: {
    color: C.white,
    fontSize: 14,
    fontWeight: "900",
  },
  riskScore: {
    color: C.goldLight,
    fontSize: 17,
    fontWeight: "900",
  },
  progressTrack: {
    height: 7,
    backgroundColor: "#26343D",
    borderRadius: 5,
    overflow: "hidden",
    marginTop: 12,
  },
  progressFill: {
    height: "100%",
    borderRadius: 5,
  },
  reasons: {
    marginTop: 15,
  },
  reasonHeading: {
    color: C.white,
    fontSize: 11,
    fontWeight: "800",
    marginBottom: 10,
  },
  reasonRow: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 8,
    marginTop: 8,
  },
  reasonText: {
    flex: 1,
    color: C.muted,
    fontSize: 11,
    lineHeight: 17,
  },
  noReasons: {
    color: C.muted,
    fontSize: 10,
    lineHeight: 16,
    marginTop: 12,
  },
  resultNote: {
    color: C.goldLight,
    fontSize: 11,
    lineHeight: 18,
    marginTop: 16,
  },
  messageCard: {
    padding: 14,
    borderRadius: 14,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    marginBottom: 14,
  },
  messageText: {
    flex: 1,
    color: C.muted,
    fontSize: 11,
    lineHeight: 18,
  },
  disclaimerCard: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    padding: 14,
    borderRadius: 14,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
    marginBottom: 14,
  },
  disclaimer: {
    flex: 1,
    color: C.muted,
    fontSize: 10,
    lineHeight: 16,
  },
  primaryButton: {
    minHeight: 53,
    borderRadius: 14,
    backgroundColor: C.gold,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    marginTop: 5,
  },
  primaryButtonText: {
    color: C.navy,
    fontSize: 13,
    fontWeight: "900",
  },
  secondaryButton: {
    minHeight: 51,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: C.line,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
    marginTop: 11,
  },
  secondaryButtonText: {
    color: C.white,
    fontSize: 12,
    fontWeight: "800",
  },
});
