
import React, { useState } from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  ActivityIndicator,
  Alert,
  StyleSheet,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";

import { ConsumerHistoryRecord } from "../consumer-data";

type Props = {
  record: ConsumerHistoryRecord;
  onBack: () => void;
};

const C = {
  navy: "#142630",
  gold: "#B69A68",
  background: "#F7F5EF",
  white: "#FFFFFF",
  text: "#26343A",
  muted: "#7A8588",
  line: "#E8E3D8",
};

function escapeHtml(value: string): string {
  return value
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function displayValue(value: string | null | undefined): string {
  return value && value.trim() ? value.trim() : "Not available";
}

function formatDate(value: string): string {
  const date = new Date(value);

  if (Number.isNaN(date.getTime())) {
    return "Date unavailable";
  }

  return date.toLocaleString();
}

function createReportHtml(record: ConsumerHistoryRecord): string {
  const status = escapeHtml(
    displayValue(record.verification_status).toUpperCase()
  );

  const product = escapeHtml(
    displayValue(record.product_name)
  );

  const brand = escapeHtml(
    displayValue(record.brand)
  );

  const category = escapeHtml(
    displayValue(record.category)
  );

  const barcode = escapeHtml(
    displayValue(record.barcode)
  );

  const riskLevel = escapeHtml(
    displayValue(record.risk_level)
  );

  const riskScore =
    typeof record.risk_score === "number"
      ? `${record.risk_score}/100`
      : "Not available";

  const identifierMatch =
    record.identifiers_match === true
      ? "Yes"
      : record.identifiers_match === false
      ? "No"
      : "Not available";

  const note = escapeHtml(
    displayValue(record.result_note)
  );

  const date = escapeHtml(
    formatDate(record.created_at)
  );

  return `
    <!DOCTYPE html>
    <html>
      <head>
        <meta charset="utf-8" />
        <style>
          body {
            font-family: Arial, sans-serif;
            color: #26343A;
            padding: 28px;
          }
          .header {
            background: #142630;
            color: white;
            padding: 24px;
            border-radius: 12px;
          }
          .brand {
            color: #D5BD8D;
            font-size: 25px;
            font-weight: bold;
            letter-spacing: 5px;
          }
          .subtitle {
            color: #E5E5E5;
            font-size: 12px;
            margin-top: 8px;
          }
          .status {
            color: #142630;
            font-size: 18px;
            font-weight: bold;
            margin-top: 25px;
          }
          h2 {
            color: #142630;
            font-size: 15px;
            margin-top: 28px;
            border-bottom: 1px solid #E8E3D8;
            padding-bottom: 8px;
          }
          .row {
            margin: 13px 0;
            font-size: 12px;
          }
          .label {
            color: #7A8588;
            display: block;
            margin-bottom: 4px;
          }
          .value {
            font-weight: bold;
          }
          .note {
            background: #F7F5EF;
            padding: 14px;
            border-radius: 8px;
            line-height: 1.6;
            font-size: 12px;
          }
          .footer {
            margin-top: 35px;
            color: #7A8588;
            font-size: 10px;
            line-height: 1.5;
          }
        </style>
      </head>
      <body>
        <div class="header">
          <div class="brand">VERITY</div>
          <div class="subtitle">PRODUCT VERIFICATION REPORT</div>
        </div>

        <div class="status">${status}</div>

        <h2>Product information</h2>

        <div class="row">
          <span class="label">Product name</span>
          <span class="value">${product}</span>
        </div>

        <div class="row">
          <span class="label">Brand</span>
          <span class="value">${brand}</span>
        </div>

        <div class="row">
          <span class="label">Category</span>
          <span class="value">${category}</span>
        </div>

        <div class="row">
          <span class="label">Barcode</span>
          <span class="value">${barcode}</span>
        </div>

        <h2>Verification assessment</h2>

        <div class="row">
          <span class="label">Verification status</span>
          <span class="value">${status}</span>
        </div>

        <div class="row">
          <span class="label">Risk level</span>
          <span class="value">${riskLevel}</span>
        </div>

        <div class="row">
          <span class="label">Risk score</span>
          <span class="value">${riskScore}</span>
        </div>

        <div class="row">
          <span class="label">Identifiers matched</span>
          <span class="value">${identifierMatch}</span>
        </div>

        <h2>VERITY result note</h2>
        <div class="note">${note}</div>

        <h2>Record information</h2>

        <div class="row">
          <span class="label">Date recorded</span>
          <span class="value">${date}</span>
        </div>

        <div class="footer">
          This report reflects the information stored in the VERITY
          consumer verification history at the time it was generated.
          Missing information is shown as unavailable. This document
          should not be treated as a guarantee of product safety.
        </div>
      </body>
    </html>
  `;
}

export default function HistoryDetailScreen({
  record,
  onBack,
}: Props) {
  const [exporting, setExporting] = useState(false);

  const exportReport = async () => {
    if (exporting) return;

    setExporting(true);

    try {
      const html = createReportHtml(record);

      const pdf = await Print.printToFileAsync({
        html,
        base64: false,
      });

      const sharingAvailable =
        await Sharing.isAvailableAsync();

      if (!sharingAvailable) {
        Alert.alert(
          "PDF created",
          `The report was generated at: ${pdf.uri}`
        );
        return;
      }

      await Sharing.shareAsync(pdf.uri, {
        mimeType: "application/pdf",
        UTI: "com.adobe.pdf",
        dialogTitle: "Save or share VERITY report",
      });
    } catch (error) {
      Alert.alert(
        "Report export failed",
        error instanceof Error
          ? error.message
          : "The PDF report could not be generated."
      );
    } finally {
      setExporting(false);
    }
  };

  const status =
    displayValue(record.verification_status).toUpperCase();

  const identifierMatch =
    record.identifiers_match === true
      ? "Yes"
      : record.identifiers_match === false
      ? "No"
      : "Not available";

  const riskScore =
    typeof record.risk_score === "number"
      ? `${record.risk_score}/100`
      : "Not available";

  const DetailRow = ({
    label,
    value,
  }: {
    label: string;
    value: string;
  }) => (
    <View style={styles.detailRow}>
      <Text style={styles.detailLabel}>{label}</Text>
      <Text style={styles.detailValue}>{value}</Text>
    </View>
  );

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.content}
    >
      <TouchableOpacity
        style={styles.backButton}
        onPress={onBack}
        activeOpacity={0.8}
      >
        <Ionicons
          name="arrow-back"
          size={19}
          color={C.navy}
        />
        <Text style={styles.backText}>Back to scan history</Text>
      </TouchableOpacity>

      <Text style={styles.eyebrow}>
        VERITY / SAVED RECORD
      </Text>

      <Text style={styles.title}>
        Verification details
      </Text>

      <View style={styles.statusCard}>
        <Ionicons
          name="shield-checkmark-outline"
          size={30}
          color={C.gold}
        />

        <Text style={styles.statusLabel}>
          VERIFICATION STATUS
        </Text>

        <Text style={styles.statusValue}>
          {status}
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>
          Product information
        </Text>

        <DetailRow
          label="Product name"
          value={displayValue(record.product_name)}
        />

        <DetailRow
          label="Brand"
          value={displayValue(record.brand)}
        />

        <DetailRow
          label="Category"
          value={displayValue(record.category)}
        />

        <DetailRow
          label="Barcode"
          value={displayValue(record.barcode)}
        />
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>
          Verification assessment
        </Text>

        <DetailRow
          label="Risk level"
          value={displayValue(record.risk_level)}
        />

        <DetailRow
          label="Risk score"
          value={riskScore}
        />

        <DetailRow
          label="Identifiers matched"
          value={identifierMatch}
        />
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>
          VERITY result note
        </Text>

        <Text style={styles.note}>
          {displayValue(record.result_note)}
        </Text>
      </View>

      <View style={styles.card}>
        <Text style={styles.sectionTitle}>
          Record information
        </Text>

        <DetailRow
          label="Date recorded"
          value={formatDate(record.created_at)}
        />

        <DetailRow
          label="Record ID"
          value={record.id}
        />
      </View>

      <TouchableOpacity
        style={[
          styles.exportButton,
          exporting && { opacity: 0.65 },
        ]}
        onPress={exportReport}
        disabled={exporting}
        activeOpacity={0.8}
      >
        {exporting ? (
          <ActivityIndicator color={C.white} />
        ) : (
          <Ionicons
            name="document-text-outline"
            size={21}
            color={C.white}
          />
        )}

        <Text style={styles.exportText}>
          {exporting
            ? "Generating PDF..."
            : "Download / Share PDF report"}
        </Text>
      </TouchableOpacity>

      <Text style={styles.disclaimer}>
        This report contains the information saved in your VERITY
        history record. Information that was not saved is not
        included in this report.
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: C.background,
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    alignSelf: "flex-start",
    backgroundColor: C.white,
    borderRadius: 12,
    paddingHorizontal: 13,
    paddingVertical: 11,
    marginBottom: 23,
    borderWidth: 1,
    borderColor: C.line,
  },
  backText: {
    color: C.navy,
    fontSize: 12,
    fontWeight: "700",
    marginLeft: 8,
  },
  eyebrow: {
    color: C.gold,
    fontSize: 10,
    fontWeight: "800",
    letterSpacing: 1.8,
    marginBottom: 7,
  },
  title: {
    color: C.navy,
    fontSize: 25,
    fontWeight: "800",
    marginBottom: 20,
  },
  statusCard: {
    backgroundColor: C.navy,
    borderRadius: 18,
    padding: 22,
    alignItems: "center",
    marginBottom: 17,
  },
  statusLabel: {
    color: "#D6C39D",
    fontSize: 9,
    fontWeight: "800",
    letterSpacing: 1.5,
    marginTop: 12,
  },
  statusValue: {
    color: C.white,
    fontSize: 22,
    fontWeight: "800",
    marginTop: 6,
  },
  card: {
    backgroundColor: C.white,
    borderRadius: 17,
    padding: 17,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: C.line,
  },
  sectionTitle: {
    color: C.navy,
    fontSize: 14,
    fontWeight: "800",
    marginBottom: 12,
  },
  detailRow: {
    paddingVertical: 11,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
  },
  detailLabel: {
    color: C.muted,
    fontSize: 10,
    marginBottom: 5,
  },
  detailValue: {
    color: C.text,
    fontSize: 13,
    fontWeight: "700",
    lineHeight: 19,
  },
  note: {
    color: C.text,
    fontSize: 12,
    lineHeight: 20,
  },
  exportButton: {
    minHeight: 55,
    backgroundColor: C.navy,
    borderRadius: 15,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
    marginTop: 8,
  },
  exportText: {
    color: C.white,
    fontSize: 13,
    fontWeight: "800",
  },
  disclaimer: {
    color: C.muted,
    fontSize: 10,
    lineHeight: 16,
    textAlign: "center",
    marginTop: 17,
  },
});
