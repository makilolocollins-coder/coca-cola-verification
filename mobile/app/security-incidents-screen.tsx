
import React, { useCallback, useEffect, useMemo, useState } from "react";
import {
  ActivityIndicator,
  Alert,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { supabase } from "../supabase";
import { useTheme } from "../theme-context";

type IncidentStatus =
  | "open"
  | "investigating"
  | "resolved"
  | "dismissed";

type Incident = {
  id: string;
  serial_number: string;
  product_id: string | null;
  attempt_count: number;
  first_seen_at: string;
  last_seen_at: string;
  status: IncidentStatus;
  reviewed_at: string | null;
  resolution_note: string | null;
  product: {
    brand: string;
    product_name: string;
    packaging: string | null;
    barcode: string | null;
  } | null;
};

type Filter = "all" | IncidentStatus;

const FILTERS: { label: string; value: Filter }[] = [
  { label: "All", value: "all" },
  { label: "Open", value: "open" },
  { label: "Investigating", value: "investigating" },
  { label: "Resolved", value: "resolved" },
  { label: "Dismissed", value: "dismissed" },
];

function formatDate(value: string | null) {
  if (!value) return "Not available";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Not available"
    : date.toLocaleString();
}

function statusLabel(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

export default function SecurityIncidentsScreen() {
  const { colors } = useTheme();
  const styles = createStyles(colors);

  const [incidents, setIncidents] = useState<Incident[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [filter, setFilter] = useState<Filter>("all");
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [busyId, setBusyId] = useState<string | null>(null);

  const loadIncidents = useCallback(async (refresh = false) => {
    if (refresh) {
      setRefreshing(true);
    } else {
      setLoading(true);
    }

    try {
      const { data, error } = await supabase
        .from("scratch_off_incidents")
        .select(
          "id,serial_number,product_id,attempt_count,first_seen_at,last_seen_at,status,reviewed_at,resolution_note,product:verity_product_catalog!scratch_off_incidents_product_id_fkey(brand,product_name,packaging,barcode)"
        )
        .order("last_seen_at", { ascending: false })
        .limit(100);

      if (error) throw error;

      setIncidents((data || []) as unknown as Incident[]);
    } catch (error) {
      Alert.alert(
        "Incidents unavailable",
        error instanceof Error
          ? error.message
          : "Unable to load security incidents."
      );
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, []);

  useEffect(() => {
    void loadIncidents();
  }, [loadIncidents]);

  const counts = useMemo(
    () => ({
      total: incidents.length,
      open: incidents.filter((item) => item.status === "open").length,
      investigating: incidents.filter(
        (item) => item.status === "investigating"
      ).length,
      resolved: incidents.filter(
        (item) => item.status === "resolved"
      ).length,
    }),
    [incidents]
  );

  const visibleIncidents = useMemo(
    () =>
      filter === "all"
        ? incidents
        : incidents.filter((item) => item.status === filter),
    [filter, incidents]
  );

  const updateIncident = async (
    incident: Incident,
    nextStatus: IncidentStatus
  ) => {
    if (busyId) return;

    setBusyId(incident.id);

    try {
      const { error } = await supabase.rpc(
        "update_scratch_off_incident",
        {
          p_incident_id: incident.id,
          p_status: nextStatus,
          p_resolution_note:
            notes[incident.id] ?? incident.resolution_note ?? "",
        }
      );

      if (error) throw error;

      await loadIncidents(true);

      Alert.alert(
        "Incident updated",
        `Incident marked as ${nextStatus}.`
      );
    } catch (error) {
      Alert.alert(
        "Update failed",
        error instanceof Error
          ? error.message
          : "Unable to update this incident."
      );
    } finally {
      setBusyId(null);
    }
  };

  return (
    <ScrollView
      style={styles.container}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.eyebrow}>VERITY / BRAND PROTECTION</Text>
      <Text style={styles.title}>Security incident centre</Text>
      <Text style={styles.description}>
        Review repeated scratch-off PIN redemptions associated with
        your products. An incident is a reason to investigate, not
        proof that a customer is responsible for counterfeiting.
      </Text>

      <View style={styles.statsGrid}>
        <View style={styles.statCard}>
          <Text style={styles.statNumber}>{counts.total}</Text>
          <Text style={styles.statLabel}>Total incidents</Text>
        </View>

        <View style={styles.statCard}>
          <Text style={styles.statNumber}>{counts.open}</Text>
          <Text style={styles.statLabel}>Open</Text>
        </View>

        <View style={styles.statCard}>
          <Text style={styles.statNumber}>{counts.investigating}</Text>
          <Text style={styles.statLabel}>Investigating</Text>
        </View>

        <View style={styles.statCard}>
          <Text style={styles.statNumber}>{counts.resolved}</Text>
          <Text style={styles.statLabel}>Resolved</Text>
        </View>
      </View>

      <TouchableOpacity
        style={styles.refreshButton}
        onPress={() => void loadIncidents(true)}
        disabled={refreshing || loading}
      >
        {refreshing ? (
          <ActivityIndicator color={colors.gold} />
        ) : (
          <Text style={styles.refreshText}>Refresh incidents</Text>
        )}
      </TouchableOpacity>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filters}
      >
        {FILTERS.map((item) => (
          <TouchableOpacity
            key={item.value}
            style={[
              styles.filterButton,
              filter === item.value && styles.activeFilter,
            ]}
            onPress={() => setFilter(item.value)}
          >
            <Text
              style={[
                styles.filterText,
                filter === item.value && styles.activeFilterText,
              ]}
            >
              {item.label}
            </Text>
          </TouchableOpacity>
        ))}
      </ScrollView>

      {loading ? (
        <ActivityIndicator
          size="large"
          color={colors.gold}
          style={{ marginTop: 30 }}
        />
      ) : visibleIncidents.length === 0 ? (
        <View style={styles.empty}>
          <Text style={styles.emptyTitle}>No incidents found</Text>
          <Text style={styles.description}>
            Incidents for this manufacturer will appear here when
            repeated scratch-off PIN redemption is detected.
          </Text>
        </View>
      ) : (
        visibleIncidents.map((incident) => (
          <View key={incident.id} style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.productName}>
                {incident.product?.product_name || "Product unavailable"}
              </Text>
              <Text style={styles.status}>
                {statusLabel(incident.status)}
              </Text>
            </View>

            <Text style={styles.meta}>
              {incident.product?.brand || "Brand unavailable"}
              {incident.product?.packaging
                ? ` • ${incident.product.packaging}`
                : ""}
            </Text>

            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Bottle serial</Text>
              <Text style={styles.detailValue}>
                {incident.serial_number}
              </Text>
            </View>

            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>PIN redemption attempts</Text>
              <Text style={styles.detailValue}>
                {incident.attempt_count}
              </Text>
            </View>

            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>First detected</Text>
              <Text style={styles.detailValue}>
                {formatDate(incident.first_seen_at)}
              </Text>
            </View>

            <View style={styles.detailRow}>
              <Text style={styles.detailLabel}>Most recent attempt</Text>
              <Text style={styles.detailValue}>
                {formatDate(incident.last_seen_at)}
              </Text>
            </View>

            <Text style={styles.noteLabel}>Investigation notes</Text>
            <TextInput
              value={
                notes[incident.id] ??
                incident.resolution_note ??
                ""
              }
              onChangeText={(value) =>
                setNotes((current) => ({
                  ...current,
                  [incident.id]: value,
                }))
              }
              placeholder="Record findings or investigation actions..."
              placeholderTextColor={colors.muted}
              multiline
              textAlignVertical="top"
              style={styles.noteInput}
              maxLength={2000}
            />

            {incident.reviewed_at ? (
              <Text style={styles.meta}>
                Last reviewed: {formatDate(incident.reviewed_at)}
              </Text>
            ) : null}

            <View style={styles.actions}>
              {(
                ["investigating", "resolved", "dismissed", "open"] as IncidentStatus[]
              )
                .filter((status) => status !== incident.status)
                .map((status) => (
                  <TouchableOpacity
                    key={status}
                    style={styles.actionButton}
                    disabled={busyId === incident.id}
                    onPress={() => void updateIncident(incident, status)}
                  >
                    {busyId === incident.id ? (
                      <ActivityIndicator color={colors.gold} />
                    ) : (
                      <Text style={styles.actionText}>
                        {status === "open"
                          ? "Reopen"
                          : statusLabel(status)}
                      </Text>
                    )}
                  </TouchableOpacity>
                ))}
            </View>
          </View>
        ))
      )}
    </ScrollView>
  );
}

function createStyles(colors: any) {
  return StyleSheet.create({
    container: {
      flex: 1,
    },
    content: {
      paddingBottom: 30,
    },
    eyebrow: {
      color: colors.gold,
      fontSize: 10,
      fontWeight: "800",
      letterSpacing: 1.4,
      marginTop: 12,
    },
    title: {
      color: colors.text,
      fontSize: 23,
      fontWeight: "900",
      marginTop: 8,
    },
    description: {
      color: colors.muted,
      fontSize: 13,
      lineHeight: 20,
      marginTop: 9,
      marginBottom: 12,
    },
    statsGrid: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 9,
      marginTop: 10,
    },
    statCard: {
      width: "48%",
      flexGrow: 1,
      backgroundColor: colors.card,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: 13,
      padding: 13,
    },
    statNumber: {
      color: colors.text,
      fontSize: 22,
      fontWeight: "900",
    },
    statLabel: {
      color: colors.muted,
      fontSize: 11,
      marginTop: 4,
    },
    refreshButton: {
      borderWidth: 1,
      borderColor: colors.gold,
      borderRadius: 10,
      padding: 12,
      alignItems: "center",
      marginTop: 14,
    },
    refreshText: {
      color: colors.gold,
      fontSize: 12,
      fontWeight: "800",
    },
    filters: {
      gap: 8,
      paddingVertical: 14,
    },
    filterButton: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 20,
      paddingVertical: 8,
      paddingHorizontal: 13,
    },
    activeFilter: {
      backgroundColor: colors.navy,
      borderColor: colors.gold,
    },
    filterText: {
      color: colors.muted,
      fontSize: 11,
      fontWeight: "700",
    },
    activeFilterText: {
      color: colors.white,
    },
    empty: {
      backgroundColor: colors.card,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: 14,
      padding: 17,
      marginTop: 12,
    },
    emptyTitle: {
      color: colors.text,
      fontSize: 15,
      fontWeight: "800",
    },
    card: {
      backgroundColor: colors.card,
      borderColor: colors.border,
      borderWidth: 1,
      borderRadius: 15,
      padding: 15,
      marginTop: 12,
    },
    cardHeader: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "flex-start",
      gap: 10,
    },
    productName: {
      color: colors.text,
      fontSize: 15,
      fontWeight: "800",
      flex: 1,
    },
    status: {
      color: colors.gold,
      fontSize: 10,
      fontWeight: "900",
      textTransform: "uppercase",
    },
    meta: {
      color: colors.muted,
      fontSize: 11,
      marginTop: 6,
    },
    detailRow: {
      borderTopWidth: 1,
      borderTopColor: colors.border,
      paddingVertical: 9,
      marginTop: 7,
    },
    detailLabel: {
      color: colors.muted,
      fontSize: 10,
    },
    detailValue: {
      color: colors.text,
      fontSize: 12,
      fontWeight: "700",
      marginTop: 4,
    },
    noteLabel: {
      color: colors.text,
      fontSize: 12,
      fontWeight: "800",
      marginTop: 12,
      marginBottom: 7,
    },
    noteInput: {
      minHeight: 85,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      padding: 11,
      color: colors.text,
      fontSize: 12,
    },
    actions: {
      flexDirection: "row",
      flexWrap: "wrap",
      gap: 8,
      marginTop: 12,
    },
    actionButton: {
      borderWidth: 1,
      borderColor: colors.gold,
      borderRadius: 9,
      paddingVertical: 9,
      paddingHorizontal: 11,
    },
    actionText: {
      color: colors.gold,
      fontSize: 10,
      fontWeight: "800",
    },
  });
}
