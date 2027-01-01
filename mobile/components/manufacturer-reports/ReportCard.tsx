
import React from "react";
import {
  Image,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import type {
  ConsumerReport,
} from "../../types/manufacturer-reports";

type ReportStatus =
  | "acknowledged"
  | "investigating"
  | "action_required"
  | "resolved"
  | "escalated";

type ReportCardProps = {
  report: ConsumerReport;
  styles: any;
  colors: {
    muted: string;
  };
  displayValue: (value: string | null | undefined) => string;
  getOutcomeLabel: (value: string) => string;
  formatDate: (value: string) => string;

  reportNote: string;
  investigationFindings: string;
  investigationOutcome: string;

  updating: boolean;
  savingInvestigation: boolean;

  onChangeReportNote: (value: string) => void;
  onChangeInvestigationFindings: (value: string) => void;
  onChangeInvestigationOutcome: (value: string) => void;

  onSaveInvestigation: () => void;
  onUpdateStatus: (status: ReportStatus) => void;
};

export default function ReportCard({
  report,
  styles,
  colors,
  displayValue,
  getOutcomeLabel,
  formatDate,
  reportNote,
  investigationFindings,
  investigationOutcome,
  updating,
  savingInvestigation,
  onChangeReportNote,
  onChangeInvestigationFindings,
  onChangeInvestigationOutcome,
  onSaveInvestigation,
  onUpdateStatus,
}: ReportCardProps) {
  return (
    <View style={styles.reportCard}>
      <Text style={styles.vehicleName}>
        {getOutcomeLabel(report.report_type)}
      </Text>

      <Text style={styles.reportStatus}>
        {getOutcomeLabel(report.status)}
      </Text>

      <Text style={styles.detailLabel}>Product</Text>
      <Text style={styles.detailValue}>
        {displayValue(report.product_name)}
      </Text>

      <Text style={styles.detailLabel}>Barcode</Text>
      <Text style={styles.detailValue}>
        {displayValue(report.barcode)}
      </Text>

      <Text style={styles.detailLabel}>
        Consumer description
      </Text>
      <Text style={styles.detailValue}>
        {report.description}
      </Text>

      {report.photo_path ? (
        <>
          <Text style={styles.detailLabel}>
            Attached photograph
          </Text>

          {report.photo_url ? (
            <Image
              source={{ uri: report.photo_url }}
              style={styles.reportImage}
              resizeMode="cover"
            />
          ) : (
            <View style={styles.photoUnavailable}>
              <Text style={styles.photoUnavailableText}>
                Report photograph could not be loaded
              </Text>
            </View>
          )}
        </>
      ) : (
        <Text style={styles.muted}>
          No photograph attached to this report.
        </Text>
      )}

      <Text style={styles.recordDate}>
        Submitted: {formatDate(report.created_at)}
      </Text>

      {report.resolution_note ? (
        <>
          <Text style={styles.detailLabel}>
            Previous review explanation
          </Text>
          <Text style={styles.detailValue}>
            {report.resolution_note}
          </Text>
        </>
      ) : null}

      {report.reviewed_at ? (
        <Text style={styles.recordDate}>
          Last reviewed: {formatDate(report.reviewed_at)}
        </Text>
      ) : null}

      <View style={styles.reportHistorySection}>
        <Text style={styles.detailLabel}>
          INVESTIGATION HISTORY ({report.investigation_history.length})
        </Text>

        {report.investigation_history.length === 0 ? (
          <Text style={styles.muted}>
            No investigation records have been saved yet.
          </Text>
        ) : (
          report.investigation_history.map((record, index) => (
            <View key={record.id} style={styles.investigationRecord}>
              <Text style={styles.recordDate}>
                Record {report.investigation_history.length - index}
                {" • "}
                {formatDate(record.created_at)}
              </Text>

              <Text style={styles.detailLabel}>Findings</Text>
              <Text style={styles.detailValue}>
                {displayValue(record.findings)}
              </Text>

              <Text style={styles.detailLabel}>Outcome</Text>
              <Text style={styles.detailValue}>
                {displayValue(record.outcome)}
              </Text>
            </View>
          ))
        )}
      </View>

      <View style={styles.correctiveActionHistory}>
        <Text style={styles.detailLabel}>
          CORRECTIVE ACTIONS ({report.corrective_actions.length})
        </Text>

        {report.corrective_actions.length === 0 ? (
          <Text style={styles.muted}>
            No corrective actions have been recorded.
          </Text>
        ) : (
          report.corrective_actions.map((action) => (
            <View key={action.id} style={styles.correctiveActionRecord}>
              <Text style={styles.detailValue}>
                {action.action_title}
              </Text>

              {action.action_description ? (
                <Text style={styles.detailValue}>
                  {action.action_description}
                </Text>
              ) : null}

              <Text style={styles.recordDate}>
                {action.completed_at
                  ? `Completed: ${formatDate(action.completed_at)}`
                  : action.due_at
                    ? `Due: ${formatDate(action.due_at)}`
                    : "In progress"}
              </Text>

              {action.completion_evidence ? (
                <Text style={styles.detailValue}>
                  Evidence: {action.completion_evidence}
                </Text>
              ) : null}

              {action.is_consumer_visible ? (
                <Text style={styles.recordDate}>
                  Visible to consumer
                </Text>
              ) : null}
            </View>
          ))
        )}
      </View>

      <Text style={styles.detailLabel}>
        Manufacturer response
      </Text>

      <TextInput
        style={styles.input}
        value={reportNote}
        onChangeText={onChangeReportNote}
        placeholder="Explain your findings or action taken..."
        placeholderTextColor={colors.muted}
        multiline
        maxLength={2000}
        editable={!updating}
      />

      {["acknowledged", "investigating", "action_required"].includes(
        report.status
      ) && (
        <>
          <Text style={styles.detailLabel}>
            Investigation findings
          </Text>

          <TextInput
            style={styles.input}
            value={investigationFindings}
            onChangeText={onChangeInvestigationFindings}
            placeholder="Describe checks performed, evidence examined and findings..."
            placeholderTextColor={colors.muted}
            multiline
            maxLength={4000}
            editable={!savingInvestigation}
          />

          <Text style={styles.detailLabel}>
            Investigation outcome
          </Text>

          <TextInput
            style={styles.input}
            value={investigationOutcome}
            onChangeText={onChangeInvestigationOutcome}
            placeholder="State what the investigation established..."
            placeholderTextColor={colors.muted}
            multiline
            maxLength={2000}
            editable={!savingInvestigation}
          />

          <TouchableOpacity
            style={styles.reportActionButton}
            onPress={onSaveInvestigation}
            disabled={savingInvestigation}
          >
            <Text style={styles.reportActionText}>
              {savingInvestigation
                ? "Saving investigation..."
                : "Save investigation record"}
            </Text>
          </TouchableOpacity>
        </>
      )}

      <View style={styles.reportActions}>
        {(report.status === "submitted" ||
          report.status === "routed") && (
          <TouchableOpacity
            style={styles.reportActionButton}
            onPress={() => onUpdateStatus("acknowledged")}
            disabled={updating}
          >
            <Text style={styles.reportActionText}>
              Acknowledge report
            </Text>
          </TouchableOpacity>
        )}

        {["acknowledged", "investigating", "action_required"].includes(
          report.status
        ) && (
          <TouchableOpacity
            style={styles.reportActionButton}
            onPress={() => onUpdateStatus("investigating")}
            disabled={updating}
          >
            <Text style={styles.reportActionText}>
              Start / continue investigation
            </Text>
          </TouchableOpacity>
        )}

        {report.status === "investigating" && (
          <>
            <TouchableOpacity
              style={styles.reportActionButton}
              onPress={() => onUpdateStatus("action_required")}
              disabled={updating}
            >
              <Text style={styles.reportActionText}>
                Action required
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.reportActionButton}
              onPress={() => onUpdateStatus("resolved")}
              disabled={updating}
            >
              <Text style={styles.reportActionText}>
                Resolve report
              </Text>
            </TouchableOpacity>
          </>
        )}

        {!["resolved", "closed", "escalated"].includes(report.status) && (
          <TouchableOpacity
            style={styles.reportActionButton}
            onPress={() => onUpdateStatus("escalated")}
            disabled={updating}
          >
            <Text style={styles.reportActionText}>
              Escalate to VERITY
            </Text>
          </TouchableOpacity>
        )}
      </View>
    </View>
  );
}
