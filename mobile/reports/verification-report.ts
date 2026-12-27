
import * as Print from "expo-print";
import * as Sharing from "expo-sharing";
import { Alert } from "react-native";
import type { ConsumerHistoryRecord } from "../consumer-data";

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
  return Number.isNaN(date.getTime())
    ? "Date unavailable"
    : date.toLocaleString();
}

function createVerificationReportHtml(
  record: ConsumerHistoryRecord
): string {
  const status = escapeHtml(
    displayValue(record.verification_status).toUpperCase()
  );
  const product = escapeHtml(displayValue(record.product_name));
  const brand = escapeHtml(displayValue(record.brand));
  const category = escapeHtml(displayValue(record.category));
  const barcode = escapeHtml(displayValue(record.barcode));
  const riskLevel = escapeHtml(displayValue(record.risk_level));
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
  const note = escapeHtml(displayValue(record.result_note));
  const date = escapeHtml(formatDate(record.created_at));
  const recordId = escapeHtml(displayValue(record.id));
    const location = escapeHtml(displayValue(record.location_label));
  const gpsAccuracy =
    typeof record.gps_accuracy === "number"
      ? `${Math.round(record.gps_accuracy)} metres`
      : "Not available";
  const latitude =
    typeof record.latitude === "number"
      ? record.latitude.toFixed(6)
      : "Not available";
  const longitude =
    typeof record.longitude === "number"
      ? record.longitude.toFixed(6)
      : "Not available";
  const capturedAt = escapeHtml(
    record.captured_at
      ? formatDate(record.captured_at)
      : "Not available"
  );

  return `<!DOCTYPE html>
<html>
<head>
<meta charset="utf-8" />
<meta name="viewport" content="width=device-width, initial-scale=1" />
<style>
  @page { size: A4; margin: 18mm 16mm; }
  * { box-sizing: border-box; }
  body {
    font-family: Arial, Helvetica, sans-serif;
    color: #26343A;
    margin: 0;
    font-size: 11px;
    line-height: 1.5;
    -webkit-print-color-adjust: exact;
    print-color-adjust: exact;
  }
  .header {
    background: #142630;
    color: #FFFFFF;
    padding: 25px 28px;
    border-bottom: 5px solid #B69A68;
  }
  .brand {
    color: #D5BD8D;
    font-size: 27px;
    font-weight: 800;
    letter-spacing: 5px;
  }
  .subtitle {
    color: #E3E8E8;
    font-size: 10px;
    letter-spacing: 1.7px;
    margin-top: 7px;
  }
  .report-meta {
    color: #E3E8E8;
    font-size: 9px;
    margin-top: 15px;
    overflow-wrap: anywhere;
  }
  .status-panel {
    background: #EEE8D9;
    border-left: 4px solid #B69A68;
    padding: 15px 18px;
    margin: 22px 0 24px;
    page-break-inside: avoid;
  }
  .eyebrow {
    color: #75613D;
    font-size: 8px;
    font-weight: bold;
    letter-spacing: 1.5px;
  }
  .status {
    color: #142630;
    font-size: 21px;
    font-weight: 800;
    margin-top: 4px;
    overflow-wrap: anywhere;
  }
  .section-title {
    color: #142630;
    font-size: 12px;
    font-weight: 800;
    letter-spacing: .5px;
    border-bottom: 1px solid #D8D0C1;
    padding-bottom: 7px;
    margin: 22px 0 10px;
    page-break-after: avoid;
  }
  .details {
    width: 100%;
    border-collapse: collapse;
  }
  .details tr { page-break-inside: avoid; }
  .details td {
    padding: 9px 8px;
    border-bottom: 1px solid #EEEAE2;
    vertical-align: top;
  }
  .details td:first-child {
    color: #7A8588;
    width: 38%;
  }
  .details td:last-child {
    color: #26343A;
    font-weight: bold;
    overflow-wrap: anywhere;
  }
  .assessment {
    width: 100%;
    border-collapse: separate;
    border-spacing: 8px 0;
    margin: 4px -8px 10px;
  }
  .assessment td {
    background: #F7F5EF;
    padding: 12px;
    width: 50%;
    vertical-align: top;
  }
  .assessment-label {
    color: #7A8588;
    font-size: 9px;
  }
  .assessment-value {
    color: #142630;
    font-size: 14px;
    font-weight: bold;
    margin-top: 3px;
  }
  .note {
    background: #F7F5EF;
    border: 1px solid #E8E3D8;
    padding: 14px 16px;
    border-radius: 4px;
    line-height: 1.7;
    overflow-wrap: anywhere;
    page-break-inside: avoid;
  }
  .footer {
    border-top: 3px solid #142630;
    margin-top: 30px;
    padding-top: 12px;
    color: #6F7A7D;
    font-size: 9px;
    line-height: 1.6;
    page-break-inside: avoid;
  }
  .footer-brand {
    color: #142630;
    font-weight: 800;
    letter-spacing: 2px;
    margin-bottom: 4px;
  }
</style>
</head>
<body>
  <header class="header">
    <div class="brand">VERITY</div>
    <div class="subtitle">PRODUCT VERIFICATION REPORT</div>
    <div class="report-meta">REPORT REFERENCE: ${recordId}</div>
  </header>

  <section class="status-panel">
    <div class="eyebrow">VERIFICATION RESULT</div>
    <div class="status">${status}</div>
  </section>

  <h2 class="section-title">01 &nbsp; PRODUCT INFORMATION</h2>
  <table class="details">
    <tr><td>Product name</td><td>${product}</td></tr>
    <tr><td>Brand</td><td>${brand}</td></tr>
    <tr><td>Category</td><td>${category}</td></tr>
    <tr><td>Barcode</td><td>${barcode}</td></tr>
  </table>

  <h2 class="section-title">02 &nbsp; VERIFICATION ASSESSMENT</h2>
  <table class="assessment">
    <tr>
      <td>
        <div class="assessment-label">RISK LEVEL</div>
        <div class="assessment-value">${riskLevel}</div>
      </td>
      <td>
        <div class="assessment-label">RISK SCORE</div>
        <div class="assessment-value">${riskScore}</div>
      </td>
    </tr>
  </table>
  <table class="details">
    <tr><td>Identifiers matched</td><td>${identifierMatch}</td></tr>
    <tr><td>Verification status</td><td>${status}</td></tr>
  </table>

  <h2 class="section-title">03 &nbsp; VERITY ASSESSMENT NOTE</h2>
  <div class="note">${note}</div>
  <h2 class="section-title">04 &nbsp; SCAN LOCATION AND EVIDENCE</h2>
  <table class="details">
    <tr><td>Recorded location</td><td>${location}</td></tr>
    <tr><td>GPS accuracy</td><td>${escapeHtml(gpsAccuracy)}</td></tr>
    <tr><td>Latitude</td><td>${escapeHtml(latitude)}</td></tr>
    <tr><td>Longitude</td><td>${escapeHtml(longitude)}</td></tr>
    <tr><td>Evidence captured</td><td>${capturedAt}</td></tr>
  </table>
  
  <h2 class="section-title">04 &nbsp; RECORD DETAILS</h2>
  <table class="details">
    <tr><td>Date recorded</td><td>${date}</td></tr>
    <tr><td>Record reference</td><td>${recordId}</td></tr>
  </table>

  <footer class="footer">
    <div class="footer-brand">VERITY</div>
    This report reflects the information stored in the VERITY consumer
    verification history at the time it was generated. Missing information
    is shown as unavailable. This document is not a guarantee of product
    safety and is not a substitute for regulatory inspection.
    <div style="margin-top:8px">Generated electronically by VERITY.</div>
  </footer>
</body>
</html>`;
}

export async function shareVerificationReport(
  record: ConsumerHistoryRecord
): Promise<void> {
  const html = createVerificationReportHtml(record);
  const pdf = await Print.printToFileAsync({
    html,
    base64: false,
  });

  const sharingAvailable = await Sharing.isAvailableAsync();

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
}
