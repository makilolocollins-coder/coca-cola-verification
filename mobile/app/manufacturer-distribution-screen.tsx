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

type Batch = {
  id: string;
  batch_number: string;
  unit_count: number;
  status: string;
};

type Distributor = {
  id: string;
  business_name: string;
  city: string;
  state: string;
};

type Allocation = {
  id: string;
  batch_id: string;
  distributor_id: string;
  quantity_allocated: number;
  status: string;
  allocated_at: string;
  dispatch_reference: string | null;
  dispatched_at: string | null;
  delivered_at: string | null;
  received_at: string | null;
};

export default function ManufacturerDistributionScreen({
  manufacturerId,
  createdBy,
}: {
  manufacturerId: string;
  createdBy: string;
}) {
  const { colors } = useTheme();
  const styles = createStyles(colors);

  const [batches, setBatches] = useState<Batch[]>([]);
  const [distributors, setDistributors] = useState<Distributor[]>([]);
  const [allocations, setAllocations] = useState<Allocation[]>([]);

  const [selectedBatchId, setSelectedBatchId] = useState("");
  const [selectedDistributorId, setSelectedDistributorId] = useState("");
  const [quantity, setQuantity] = useState("1");
  const [dispatchReference, setDispatchReference] = useState("");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);

  const selectedBatch = batches.find(
    item => item.id === selectedBatchId
  );

  const selectedDistributor = distributors.find(
    item => item.id === selectedDistributorId
  );

  const allocatedQuantity = useMemo(() => {
    if (!selectedBatchId) return 0;

    return allocations
      .filter(
        item =>
          item.batch_id === selectedBatchId &&
          item.status !== "CANCELLED"
      )
      .reduce(
        (total, item) => total + item.quantity_allocated,
        0
      );
  }, [allocations, selectedBatchId]);

  const availableQuantity =
    (selectedBatch?.unit_count || 0) - allocatedQuantity;

  const loadData = useCallback(async () => {
    setLoading(true);

    try {
      const [batchResult, distributorResult, allocationResult] =
        await Promise.all([
          supabase
            .from("manufacturer_product_batches")
            .select("id,batch_number,unit_count,status")
            .eq("manufacturer_id", manufacturerId)
            .in("status", ["CREDENTIALS_ACTIVATED", "CLOSED"])
            .order("created_at", { ascending: false }),

          supabase
            .from("manufacturer_distributors")
            .select("id,business_name,city,state")
            .eq("manufacturer_id", manufacturerId)
            .eq("status", "ACTIVE")
            .order("business_name"),

          supabase
            .from("batch_distributor_allocations")
            .select(
              "id,batch_id,distributor_id,quantity_allocated,status,allocated_at,dispatch_reference,dispatched_at,delivered_at,received_at"
            )
            .eq("manufacturer_id", manufacturerId)
            .order("allocated_at", { ascending: false }),
        ]);

      if (batchResult.error) throw batchResult.error;
      if (distributorResult.error) throw distributorResult.error;
      if (allocationResult.error) throw allocationResult.error;

      setBatches((batchResult.data || []) as Batch[]);
      setDistributors((distributorResult.data || []) as Distributor[]);
      setAllocations((allocationResult.data || []) as Allocation[]);
    } catch (error) {
      Alert.alert(
        "Distribution records unavailable",
        error instanceof Error
          ? error.message
          : "Unable to load distribution records."
      );
    } finally {
      setLoading(false);
    }
  }, [manufacturerId]);

  useEffect(() => {
    void loadData();
  }, [loadData]);

  const recordEvent = async (
    allocationId: string,
    eventType: string,
    eventQuantity: number,
    reference: string | null
  ) => {
    const { error } = await supabase
      .from("distribution_events")
      .insert({
        manufacturer_id: manufacturerId,
        allocation_id: allocationId,
        event_type: eventType,
        quantity: eventQuantity,
        reference,
        created_by: createdBy,
      });

    if (error) {
      Alert.alert(
        "Activity log warning",
        "The allocation was saved, but its activity event could not be recorded: " +
          error.message
      );
    }
  };

  const createAllocation = async () => {
    if (saving) return;

    if (!selectedBatch || !selectedDistributor) {
      Alert.alert(
        "Selection required",
        "Select a production batch and an approved distributor."
      );
      return;
    }

    const allocationQuantity = Number(quantity.trim());

    if (
      !Number.isInteger(allocationQuantity) ||
      allocationQuantity < 1
    ) {
      Alert.alert(
        "Invalid quantity",
        "Enter a whole number greater than zero."
      );
      return;
    }

    if (allocationQuantity > availableQuantity) {
      Alert.alert(
        "Insufficient batch quantity",
        `Only ${availableQuantity} units remain available in this batch.`
      );
      return;
    }

    const existing = allocations.find(
      item =>
        item.batch_id === selectedBatchId &&
        item.distributor_id === selectedDistributorId
    );

    if (existing) {
      Alert.alert(
        "Existing allocation",
        "This distributor already has an allocation record for this batch. A duplicate cannot be created."
      );
      return;
    }

    setSaving(true);

    try {
      const { data, error } = await supabase
        .from("batch_distributor_allocations")
        .insert({
          manufacturer_id: manufacturerId,
          batch_id: selectedBatchId,
          distributor_id: selectedDistributorId,
          quantity_allocated: allocationQuantity,
          status: "ALLOCATED",
          created_by: createdBy,
        })
        .select("id")
        .single();

      if (error) throw error;

      await recordEvent(
        data.id,
        "ALLOCATED",
        allocationQuantity,
        null
      );

      setQuantity("1");
      setSelectedDistributorId("");

      await loadData();

      Alert.alert(
        "Batch allocated",
        `${allocationQuantity} units from batch ${selectedBatch.batch_number} have been allocated to ${selectedDistributor.business_name}.`
      );
    } catch (error) {
      Alert.alert(
        "Allocation failed",
        error instanceof Error
          ? error.message
          : "Unable to allocate this batch."
      );
    } finally {
      setSaving(false);
    }
  };

  const advanceAllocation = async (item: Allocation) => {
    if (saving) return;

    const nextStatus: Record<string, string> = {
      ALLOCATED: "DISPATCHED",
      DISPATCHED: "DELIVERED",
      DELIVERED: "RECEIVED",
    };

    const next = nextStatus[item.status];

    if (!next) return;

    if (item.status === "ALLOCATED" && !dispatchReference.trim()) {
      Alert.alert(
        "Dispatch reference required",
        "Enter a dispatch or delivery reference before dispatching this allocation."
      );
      return;
    }

    const now = new Date().toISOString();

    const update: Record<string, any> = {
      status: next,
      updated_at: now,
    };

    if (next === "DISPATCHED") {
      update.dispatched_at = now;
      update.dispatch_reference = dispatchReference.trim();
    }

    if (next === "DELIVERED") {
      update.delivered_at = now;
    }

    if (next === "RECEIVED") {
      update.received_at = now;
    }

    setSaving(true);

    try {
      const { error } = await supabase
        .from("batch_distributor_allocations")
        .update(update)
        .eq("id", item.id)
        .eq("manufacturer_id", manufacturerId);

      if (error) throw error;

      await recordEvent(
        item.id,
        next,
        item.quantity_allocated,
        item.dispatch_reference
      );

      setDispatchReference("");

      await loadData();

      Alert.alert(
        "Distribution updated",
        `Allocation status changed to ${next}.`
      );
    } catch (error) {
      Alert.alert(
        "Status update failed",
        error instanceof Error
          ? error.message
          : "Unable to update this allocation."
      );
    } finally {
      setSaving(false);
    }
  };

  const getNextAction = (status: string) => {
    const actions: Record<string, string> = {
      ALLOCATED: "Mark as dispatched",
      DISPATCHED: "Mark as delivered",
      DELIVERED: "Confirm received",
    };

    return actions[status] || "";
  };

  const getBatchName = (batchId: string) =>
    batches.find(item => item.id === batchId)?.batch_number ||
    "Batch record";

  const getDistributorName = (distributorId: string) =>
    distributors.find(item => item.id === distributorId)?.business_name ||
    "Distributor record";

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.eyebrow}>SUPPLY CHAIN</Text>

      <Text style={styles.title}>Batch Distribution</Text>

      <Text style={styles.muted}>
        Allocate completed production batches to approved distributors
        and track their delivery status.
      </Text>

      <View style={styles.stats}>
        <View style={styles.stat}>
          <Text style={styles.number}>{batches.length}</Text>
          <Text style={styles.muted}>Eligible batches</Text>
        </View>

        <View style={styles.stat}>
          <Text style={styles.number}>{distributors.length}</Text>
          <Text style={styles.muted}>Approved distributors</Text>
        </View>

        <View style={styles.stat}>
          <Text style={styles.number}>{allocations.length}</Text>
          <Text style={styles.muted}>Allocations</Text>
        </View>
      </View>

      <View style={styles.card}>
        <Text style={styles.cardTitle}>Create batch allocation</Text>

        <Text style={styles.label}>Select production batch</Text>

        {batches.length === 0 ? (
          <Text style={styles.muted}>
            No eligible batches. A batch must have activated credentials
            or be closed before distribution.
          </Text>
        ) : (
          batches.map(batch => (
            <TouchableOpacity
              key={batch.id}
              style={[
                styles.choice,
                selectedBatchId === batch.id && styles.selected,
              ]}
              onPress={() => {
                setSelectedBatchId(batch.id);
                setSelectedDistributorId("");
              }}
            >
              <Text style={styles.choiceTitle}>
                {batch.batch_number}
              </Text>
              <Text style={styles.muted}>
                {batch.unit_count} units · {batch.status}
              </Text>
            </TouchableOpacity>
          ))
        )}

        {selectedBatch ? (
          <View style={styles.availableBox}>
            <Text style={styles.availableNumber}>
              {availableQuantity}
            </Text>
            <Text style={styles.muted}>
              Units available for allocation
            </Text>
          </View>
        ) : null}

        <Text style={styles.label}>Select approved distributor</Text>

        {distributors.length === 0 ? (
          <Text style={styles.muted}>
            No approved distributors are available. Approve a distributor
            in Distributor Management first.
          </Text>
        ) : (
          distributors.map(distributor => (
            <TouchableOpacity
              key={distributor.id}
              style={[
                styles.choice,
                selectedDistributorId === distributor.id &&
                  styles.selected,
              ]}
              onPress={() =>
                setSelectedDistributorId(distributor.id)
              }
            >
              <Text style={styles.choiceTitle}>
                {distributor.business_name}
              </Text>
              <Text style={styles.muted}>
                {distributor.city}, {distributor.state}
              </Text>
            </TouchableOpacity>
          ))
        )}

        <Text style={styles.label}>Quantity to allocate</Text>

        <TextInput
          style={styles.input}
          value={quantity}
          onChangeText={setQuantity}
          keyboardType="number-pad"
          placeholder="Enter number of units"
          placeholderTextColor={colors.muted}
        />

        <TouchableOpacity
          style={styles.primary}
          onPress={createAllocation}
          disabled={saving || loading}
        >
          {saving ? (
            <ActivityIndicator color="#FFFFFF" />
          ) : (
            <Text style={styles.primaryText}>Allocate batch</Text>
          )}
        </TouchableOpacity>
      </View>

      <View style={styles.headingRow}>
        <Text style={styles.cardTitle}>Distribution records</Text>

        <TouchableOpacity onPress={loadData}>
          <Text style={styles.refresh}>Refresh</Text>
        </TouchableOpacity>
      </View>

      {loading ? (
        <ActivityIndicator color={colors.gold} />
      ) : allocations.length === 0 ? (
        <View style={styles.card}>
          <Text style={styles.muted}>
            No batch allocations have been created yet.
          </Text>
        </View>
      ) : (
        allocations.map(item => (
          <View key={item.id} style={styles.card}>
            <Text style={styles.cardTitle}>
              {getBatchName(item.batch_id)}
            </Text>

            <Text style={styles.status}>{item.status}</Text>

            <Text style={styles.muted}>
              Distributor: {getDistributorName(item.distributor_id)}
            </Text>

            <Text style={styles.muted}>
              Quantity: {item.quantity_allocated} units
            </Text>

            {item.dispatch_reference ? (
              <Text style={styles.muted}>
                Dispatch reference: {item.dispatch_reference}
              </Text>
            ) : null}

            <Text style={styles.muted}>
              Allocated: {new Date(item.allocated_at).toLocaleDateString()}
            </Text>

            {item.status === "ALLOCATED" ? (
              <>
                <Text style={styles.label}>Dispatch reference</Text>
                <TextInput
                  style={styles.input}
                  value={dispatchReference}
                  onChangeText={setDispatchReference}
                  placeholder="Enter dispatch reference"
                  placeholderTextColor={colors.muted}
                />
              </>
            ) : null}

            {getNextAction(item.status) ? (
              <TouchableOpacity
                style={styles.action}
                onPress={() => advanceAllocation(item)}
                disabled={saving}
              >
                <Text style={styles.primaryText}>
                  {getNextAction(item.status)}
                </Text>
              </TouchableOpacity>
            ) : (
              <Text style={styles.completed}>
                Distribution completed
              </Text>
            )}
          </View>
        ))
      )}
    </ScrollView>
  );
}

function createStyles(colors: any) {
  return StyleSheet.create({
    container: {
      padding: 20,
      paddingBottom: 45,
    },
    eyebrow: {
      color: colors.gold,
      fontSize: 10,
      fontWeight: "800",
      marginBottom: 8,
    },
    title: {
      color: colors.text,
      fontSize: 25,
      fontWeight: "800",
      marginBottom: 8,
    },
    muted: {
      color: colors.muted,
      fontSize: 12,
      lineHeight: 19,
      marginTop: 4,
    },
    stats: {
      flexDirection: "row",
      gap: 8,
      marginTop: 18,
    },
    stat: {
      flex: 1,
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 12,
      padding: 11,
    },
    number: {
      color: colors.text,
      fontSize: 21,
      fontWeight: "800",
    },
    card: {
      backgroundColor: colors.card,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 15,
      padding: 15,
      marginTop: 14,
    },
    cardTitle: {
      color: colors.text,
      fontSize: 15,
      fontWeight: "800",
    },
    label: {
      color: colors.text,
      fontSize: 12,
      fontWeight: "700",
      marginTop: 15,
      marginBottom: 6,
    },
    choice: {
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 11,
      padding: 12,
      marginTop: 8,
    },
    selected: {
      borderColor: colors.gold,
      backgroundColor: colors.surface,
    },
    choiceTitle: {
      color: colors.text,
      fontSize: 13,
      fontWeight: "700",
    },
    availableBox: {
      backgroundColor: colors.surface,
      borderRadius: 12,
      padding: 14,
      marginTop: 14,
    },
    availableNumber: {
      color: colors.gold,
      fontSize: 27,
      fontWeight: "900",
    },
    input: {
      minHeight: 46,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      paddingHorizontal: 11,
      color: colors.text,
      backgroundColor: colors.input,
    },
    primary: {
      backgroundColor: colors.navy,
      minHeight: 48,
      borderRadius: 11,
      alignItems: "center",
      justifyContent: "center",
      padding: 12,
      marginTop: 18,
    },
    primaryText: {
      color: "#FFFFFF",
      fontWeight: "800",
      fontSize: 12,
    },
    headingRow: {
      flexDirection: "row",
      justifyContent: "space-between",
      alignItems: "center",
      marginTop: 25,
    },
    refresh: {
      color: colors.gold,
      fontWeight: "700",
    },
    status: {
      color: colors.gold,
      fontWeight: "800",
      fontSize: 11,
      marginTop: 7,
    },
    action: {
      backgroundColor: colors.navy,
      minHeight: 43,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
      padding: 10,
      marginTop: 15,
    },
    completed: {
      color: colors.gold,
      fontSize: 12,
      fontWeight: "800",
      marginTop: 14,
    },
  });
}
