
import React from "react";
import {
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";

type CorrectiveActionFormProps = {
  colors: any;
  title: string;
  description: string;
  dueDate: string;
  consumerVisible: boolean;
  saving: boolean;
  onChangeTitle: (value: string) => void;
  onChangeDescription: (value: string) => void;
  onChangeDueDate: (value: string) => void;
  onToggleConsumerVisible: () => void;
  onSave: () => void;
};

export default function CorrectiveActionForm({
  colors,
  title,
  description,
  dueDate,
  consumerVisible,
  saving,
  onChangeTitle,
  onChangeDescription,
  onChangeDueDate,
  onToggleConsumerVisible,
  onSave,
}: CorrectiveActionFormProps) {
  const styles = StyleSheet.create({
    container: {
      marginTop: 14,
      padding: 12,
      borderRadius: 12,
      backgroundColor: colors.surface,
      borderWidth: 1,
      borderColor: colors.border,
      gap: 10,
    },
    heading: {
      color: colors.gold,
      fontSize: 12,
      fontWeight: "800",
    },
    input: {
      minHeight: 46,
      borderWidth: 1,
      borderColor: colors.border,
      borderRadius: 10,
      paddingHorizontal: 12,
      paddingVertical: 10,
      color: colors.text,
      backgroundColor: colors.input,
    },
    multiline: {
      minHeight: 85,
      textAlignVertical: "top",
    },
    visibility: {
      color: colors.text,
      fontSize: 12,
      paddingVertical: 8,
    },
    button: {
      minHeight: 42,
      borderWidth: 1,
      borderColor: colors.gold,
      borderRadius: 10,
      alignItems: "center",
      justifyContent: "center",
      padding: 10,
    },
    buttonText: {
      color: colors.text,
      fontSize: 11,
      fontWeight: "800",
    },
  });

  return (
    <View style={styles.container}>
      <Text style={styles.heading}>CREATE CORRECTIVE ACTION</Text>

      <TextInput
        style={styles.input}
        value={title}
        onChangeText={onChangeTitle}
        placeholder="Action title"
        placeholderTextColor={colors.muted}
        maxLength={150}
        editable={!saving}
      />

      <TextInput
        style={[styles.input, styles.multiline]}
        value={description}
        onChangeText={onChangeDescription}
        placeholder="Describe the corrective action and steps required..."
        placeholderTextColor={colors.muted}
        multiline
        maxLength={2000}
        editable={!saving}
      />

      <TextInput
        style={styles.input}
        value={dueDate}
        onChangeText={onChangeDueDate}
        placeholder="Due date: YYYY-MM-DD (optional)"
        placeholderTextColor={colors.muted}
        maxLength={10}
        editable={!saving}
      />

      <TouchableOpacity
        onPress={onToggleConsumerVisible}
        disabled={saving}
      >
        <Text style={styles.visibility}>
          {consumerVisible ? "☑" : "□"} Visible to consumer
        </Text>
      </TouchableOpacity>

      <TouchableOpacity
        style={styles.button}
        onPress={onSave}
        disabled={saving}
      >
        <Text style={styles.buttonText}>
          {saving ? "Saving corrective action..." : "Save corrective action"}
        </Text>
      </TouchableOpacity>
    </View>
  );
}
