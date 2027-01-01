
export type ReportInvestigation = {
  id: string;
  report_id: string;
  investigator_id: string | null;
  findings: string | null;
  outcome: string | null;
  created_at: string;
  updated_at: string;
};

export type ReportCorrectiveAction = {
  id: string;
  report_id: string;
  action_title: string;
  action_description: string | null;
  due_at: string | null;
  completed_at: string | null;
  completion_evidence: string | null;
  is_consumer_visible: boolean;
  created_at: string;
  updated_at: string;
};

export type ConsumerReport = {
  id: string;
  report_reference: string;
  manufacturer_id: string | null;
  product_id: string | null;
  batch_id: string | null;
  serial_number: string | null;
  barcode: string | null;
  product_name: string | null;
  brand: string | null;
  report_type: string;
  report_subtype: string | null;
  description: string;
  photo_path: string | null;
  status: string;
  priority: string;
  created_at: string;
  reviewed_by: string | null;
  reviewed_at: string | null;
  resolution_note: string | null;
  photo_url: string | null;
  investigation_history: ReportInvestigation[];
  corrective_actions: ReportCorrectiveAction[];
};
