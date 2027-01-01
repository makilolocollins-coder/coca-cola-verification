
import { supabase } from "../supabase";
import {
  ReportCorrectiveAction,
  ReportInvestigation,
} from "../types/manufacturer-reports";

export async function fetchReportInvestigations(
  reportIds: string[]
): Promise<ReportInvestigation[]> {
  if (reportIds.length === 0) return [];

  const { data, error } = await supabase
    .from("report_investigations")
    .select(
      "id, report_id, investigator_id, findings, outcome, created_at, updated_at"
    )
    .in("report_id", reportIds)
    .order("created_at", { ascending: false });

  if (error) throw error;

  return (data || []) as ReportInvestigation[];
}

export async function fetchReportCorrectiveActions(
  reportIds: string[]
): Promise<ReportCorrectiveAction[]> {
  if (reportIds.length === 0) return [];

  const { data, error } = await supabase
    .from("report_corrective_actions")
    .select(
      "id, report_id, action_title, action_description, due_at, completed_at, completion_evidence, is_consumer_visible, created_at, updated_at"
    )
    .in("report_id", reportIds)
    .order("created_at", { ascending: false });

  if (error) throw error;

  return (data || []) as ReportCorrectiveAction[];
}

export async function createReportInvestigation(params: {
  reportId: string;
  manufacturerId: string;
  investigatorId: string;
  findings: string;
  outcome: string;
}): Promise<void> {
  const { error } = await supabase
    .from("report_investigations")
    .insert({
      report_id: params.reportId,
      manufacturer_id: params.manufacturerId,
      investigator_id: params.investigatorId,
      findings: params.findings,
      outcome: params.outcome,
    });

  if (error) throw error;
}

export async function createReportCorrectiveAction(params: {
  reportId: string;
  manufacturerId: string;
  title: string;
  description: string | null;
  dueAt: string | null;
  isConsumerVisible: boolean;
}): Promise<void> {
  const { error } = await supabase
    .from("report_corrective_actions")
    .insert({
      report_id: params.reportId,
      manufacturer_id: params.manufacturerId,
      action_title: params.title,
      action_description: params.description,
      due_at: params.dueAt,
      is_consumer_visible: params.isConsumerVisible,
    });

  if (error) throw error;
}

export async function updateManufacturerReportStatus(params: {
  reportId: string;
  status:
    | "acknowledged"
    | "investigating"
    | "action_required"
    | "resolved"
    | "escalated";
  note: string | null;
}): Promise<void> {
  const { error } = await supabase.rpc(
    "manufacturer_update_consumer_report",
    {
      p_report_id: params.reportId,
      p_status: params.status,
      p_note: params.note,
    }
  );

  if (error) throw error;
}
