
import React from "react";
import {
  Image,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

import type {
  ConsumerReport,
} from "../../types/manufacturer-reports";
import CorrectiveActionForm from "./CorrectiveActionForm";
type ReportStatus =
  | "acknowledged"
  | "investigating"
  | "action_required"
  | "resolved"
  | "escalated";

type ReportCardProps = {
  report: ConsumerReport;
  colors: any;
  displayValue: (value: string | null | undefined) => string;
  getOutcomeLabel: (value: string) => string;
  formatDate: (value: string) => string;

  reportNote: string;
  investigationFindings: string;
  investigationOutcome: string;

  updating: boolean;
  savingInvestigation: boolean;
  correctiveActionTitle: string;
  correctiveActionDescription: string;
  correctiveActionDueDate: string;
  correctiveActionConsumerVisible: boolean;
  savingCorrectiveAction: boolean;

  onChangeCorrectiveActionTitle: (value: string) => void;
  onChangeCorrectiveActionDescription: (value: string) => void;
  onChangeCorrectiveActionDueDate: (value: string) => void;
  onToggleCorrectiveActionVisibility: () => void;
  onSaveCorrectiveAction: () => void;
  
  onChangeReportNote: (value: string) => void;
  onChangeInvestigationFindings: (value: string) => void;
  onChangeInvestigationOutcome: (value: string) => void;

  onSaveInvestigation: () => void;
  onUpdateStatus: (status: ReportStatus) => void;
};

export default function ReportCard({
  report,
  colors,
  displayValue,
  getOutcomeLabel,
  formatDate,
  reportNote,
  investigationFindings,
  investigationOutcome,
  updating,
  savingInvestigation,
    correctiveActionTitle,
  correctiveActionDescription,
  correctiveActionDueDate,
  correctiveActionConsumerVisible,
  savingCorrectiveAction,
  onChangeCorrectiveActionTitle,
  onChangeCorrectiveActionDescription,
  onChangeCorrectiveActionDueDate,
  onToggleCorrectiveActionVisibility,
  onSaveCorrectiveAction,
  onChangeReportNote,
  onChangeInvestigationFindings,
  onChangeInvestigationOutcome,
  onSaveInvestigation,
  onUpdateStatus,
}: ReportCardProps) {
    const styles = StyleSheet.create({
    reportCard: {
      backgroundColor: colors.card,
      borderRadius: 16,
      borderWidth: 1,
      borderColor: colors.border,
      padding: 16,
      marginTop: 12,
    },
    vehicleName: {
      color: colors.text,
      fontSize: 15,
      fontWeight: "800",
      marginBottom: 7,
    },
    reportStatus: {
      color: colors.gold,
      fontSize: 11,
      fontWeight: "800",
      marginBottom: 8,
    },
    detailLabel: {
      color: colors.gold,
      fontSize: 11,
      fontWeight: "800",
      marginTop: 11,
      marginBottom: 3,
    },
    detailValue: {
      color: colors.text,
      fontSize: 13,
      lineHeight: 19,
    },
    reportImage: {
      width: "100%",
      height: 200,
      borderRadius: 12,
      marginTop: 8,
      backgroundColor: colors.surface,
    },
    photoUnavailable: {
      width: "100%",
      height: 150,
      backgroundColor: colors.surface,
      alignItems: "center",
      justifyContent: "center",
      padding: 15,
    },
    photoUnavailableText: {
      color: colors.muted,
      fontSize: 13,
      textAlign: "center",
    },
    muted: {
      color: colors.muted,
      fontSize: 13,
      lineHeight: 20,
    },
    recordDate: {
      color: colors.gold,
      fontSize: 11,
      marginTop: 12,
    },
    reportHistorySection: {
      marginTop: 14,
      padding: 12,
      borderRadius: 12,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    investigationRecord: {
      marginTop: 10,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    correctiveActionHistory: {
      marginTop: 14,
      padding: 12,
      borderRadius: 12,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
    },
    correctiveActionRecord: {
      marginTop: 10,
      paddingTop: 10,
      borderTopWidth: 1,
      borderTopColor: colors.border,
    },
    input: {
      minHeight: 49,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      paddingHorizontal: 13,
      color: colors.text,
      backgroundColor: colors.input,
    },
    reportActionButton: {
      minHeight: 42,
      borderWidth: 1,
      borderColor: colors.gold,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
      paddingHorizontal: 12,
      paddingVertical: 9,
    },
    reportActionText: {
      color: colors.text,
      fontSize: 11,
      fontWeight: "800",
    },
    reportActions: {
      marginTop: 12,
      gap: 9,
    },
  });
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
      {!["resolved", "closed", "escalated"].includes(report.status) && (
        <CorrectiveActionForm
          colors={colors}
          title={correctiveActionTitle}
          description={correctiveActionDescription}
          dueDate={correctiveActionDueDate}
          consumerVisible={correctiveActionConsumerVisible}
          saving={savingCorrectiveAction}
          onChangeTitle={onChangeCorrectiveActionTitle}
          onChangeDescription={onChangeCorrectiveActionDescription}
          onChangeDueDate={onChangeCorrectiveActionDueDate}
          onToggleConsumerVisible={onToggleCorrectiveActionVisibility}
          onSave={onSaveCorrectiveAction}
        />
      )}
      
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
