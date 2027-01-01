
import React, { useEffect, useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  Image,
  ActivityIndicator,
  Alert,
  StyleSheet,
} from "react-native";
import { Ionicons } from "@expo/vector-icons";
import * as ImagePicker from "expo-image-picker";

import { C } from "./components";
import { supabase } from "../supabase";
import {
  submitConsumerProductReport,
  getConsumerProductReports,
  type ConsumerProductReport,
} from "../consumer-data";

const REPORT_TYPES = [
  {
    label: "Suspected counterfeit product",
    value: "counterfeit_suspected",
  },
  {
    label: "Damaged or tampered packaging",
    value: "damaged_packaging",
  },
  {
    label: "Expired product",
    value: "expired_product",
  },
  {
    label: "Incorrect product information",
    value: "incorrect_label",
  },
  {
    label: "Previously redeemed scratch-off PIN",
    value: "other",
  },
  {
    label: "Unusual smell, taste or appearance",
    value: "other",
  },
  {
    label: "Suspected contamination",
    value: "other",
  },
  {
    label: "Other product safety concern",
    value: "other",
  },
];

type ReportScreenProps = {
  onSubmitted: () => void;
  initialBarcode?: string;
  initialQrToken?: string;
  initialProductName?: string;
  initialBrand?: string;
};

export default function ReportScreen({
  onSubmitted,
  initialBarcode = "",
  initialQrToken = "",
  initialProductName = "",
  initialBrand = "",
}: ReportScreenProps) {
  const [productName, setProductName] = useState(initialProductName);
  const [brand, setBrand] = useState(initialBrand);
  const [barcode, setBarcode] = useState(initialBarcode);
  
  const [productName, setProductName] = useState("");
  const [brand, setBrand] = useState("");
  const [barcode, setBarcode] = useState("");
  const [reportType, setReportType] = useState("");
  const [selectedReportCategory, setSelectedReportCategory] = useState("");
  const [description, setDescription] = useState("");
  const [photoUri, setPhotoUri] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [myReports, setMyReports] = useState<ConsumerProductReport[]>([]);
  const [reportsLoading, setReportsLoading] = useState(true);
  const [reportsError, setReportsError] = useState("");

  const loadMyReports = async () => {
    try {
      setReportsError("");
      const reports = await getConsumerProductReports();
      setMyReports(reports);
    } catch (error) {
      setReportsError(
        error instanceof Error
          ? error.message
          : "Unable to load your reports."
      );
    } finally {
      setReportsLoading(false);
    }
  };

  useEffect(() => {
    void loadMyReports();
  }, []);

  const choosePhoto = async () => {
    try {
      const permission =
        await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          "Permission required",
          "Allow VERITY to access your photos so you can attach product evidence."
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        quality: 0.7,
      });

      if (!result.canceled && result.assets?.length) {
        setPhotoUri(result.assets[0].uri);
      }
    } catch {
      Alert.alert("Photo unavailable", "Could not select that photograph.");
    }
  };

  const uploadPhoto = async (): Promise<string | null> => {
    if (!photoUri) return null;

    const {
      data: { user },
      error: userError,
    } = await supabase.auth.getUser();

    if (userError || !user) {
      throw new Error("Please sign in before uploading evidence.");
    }

    const filePath = `${user.id}/reports/${Date.now()}.jpg`;
    const response = await fetch(photoUri);
    const blob = await response.blob();

    const { error } = await supabase.storage
      .from("verity-scan-photos")
      .upload(filePath, blob, {
        contentType: "image/jpeg",
        upsert: false,
      });

    if (error) {
      throw new Error(`Evidence upload failed: ${error.message}`);
    }

    return filePath;
  };

  const handleSubmit = async () => {
    if (!reportType) {
      Alert.alert("Report category required", "Please select the issue you want to report.");
      return;
    }

    if (description.trim().length < 10) {
      Alert.alert(
        "More information needed",
        "Please describe the issue using at least 10 characters."
      );
      return;
    }

    if (submitting) return;

    setSubmitting(true);

    try {
      const photoPath = await uploadPhoto();

            
      await submitConsumerProductReport({
        productName: productName.trim() || null,
        brand: brand.trim() || null,
        barcode: barcode.trim() || null,
        qrToken: initialQrToken || null,
        reportType,
        reportSubtype: selectedReportCategory,
        description: description.trim(),
        photoPath,
      });

      onSubmitted();
      await loadMyReports();

      Alert.alert(
        "Report submitted",
        "Thank you. Your product report has been saved to VERITY.",
        [
          {
            text: "Done",
            onPress: () => {
              setProductName("");
              setBrand("");
              setBarcode("");
              setReportType("");
              setSelectedReportCategory("");
              setDescription("");
              setPhotoUri(null);
            },
          },
        ]
      );
    } catch (error) {
      Alert.alert(
        "Submission failed",
        error instanceof Error
          ? error.message
          : "Your report could not be submitted. Please try again."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <ScrollView
      style={styles.page}
      contentContainerStyle={styles.content}
      keyboardShouldPersistTaps="handled"
      showsVerticalScrollIndicator={false}
    >
      <View style={styles.introCard}>
        <View style={styles.introIcon}>
          <Ionicons name="shield-checkmark-outline" size={28} color={C.gold} />
        </View>

        <Text style={styles.introTitle}>
          Help protect consumers.
        </Text>

        <Text style={styles.introText}>
          Report suspected counterfeit products, damaged packaging,
          expired goods or other product safety concerns. Your report
          will be linked to your VERITY account.
        </Text>
      </View>

      <Text style={styles.sectionTitle}>PRODUCT INFORMATION</Text>

      <View style={styles.field}>
        <Text style={styles.label}>Product name</Text>
        <TextInput
          style={styles.input}
          value={productName}
          onChangeText={setProductName}
          placeholder="e.g. bottled water"
          placeholderTextColor={C.muted}
          maxLength={120}
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Brand</Text>
        <TextInput
          style={styles.input}
          value={brand}
          onChangeText={setBrand}
          placeholder="e.g. brand name"
          placeholderTextColor={C.muted}
          maxLength={100}
        />
      </View>

      <View style={styles.field}>
        <Text style={styles.label}>Barcode (optional)</Text>
        <TextInput
          style={styles.input}
          value={barcode}
          onChangeText={setBarcode}
          placeholder="Enter the product barcode"
          placeholderTextColor={C.muted}
          keyboardType="number-pad"
          maxLength={80}
        />
      </View>

      <Text style={styles.sectionTitle}>WHAT IS THE ISSUE?</Text>

      <View style={styles.categoryList}>
  {REPORT_TYPES.map((item) => {
    const selected = selectedReportCategory === item.label;

    return (
      <TouchableOpacity
        key={item.label}
        activeOpacity={0.8}
        style={[
          styles.categoryOption,
          selected && styles.categorySelected,
        ]}
        onPress={() => {
          setReportType(item.value);
          setSelectedReportCategory(item.label);
        }}
      >
        <Ionicons
          name={selected ? "radio-button-on" : "radio-button-off"}
          size={20}
          color={selected ? C.gold : C.muted}
        />

        <Text
          style={[
            styles.categoryText,
            selected && styles.categoryTextSelected,
          ]}
        >
          {item.label}
        </Text>
      </TouchableOpacity>
    );
  })}
</View>
    

      <View style={styles.field}>
        <Text style={styles.label}>Describe what happened</Text>
        <TextInput
          style={[styles.input, styles.descriptionInput]}
          value={description}
          onChangeText={setDescription}
          placeholder="Tell us what you noticed, where you purchased the product, and any other useful details."
          placeholderTextColor={C.muted}
          multiline
          textAlignVertical="top"
          maxLength={2000}
        />
        <Text style={styles.characterCount}>
          {description.length}/2000 characters
        </Text>
      </View>

      <Text style={styles.sectionTitle}>PHOTO EVIDENCE</Text>

      <View style={styles.photoCard}>
        {photoUri ? (
          <Image
            source={{ uri: photoUri }}
            style={styles.photoPreview}
            resizeMode="cover"
          />
        ) : (
          <View style={styles.photoPlaceholder}>
            <Ionicons name="camera-outline" size={34} color={C.gold} />
            <Text style={styles.photoPlaceholderText}>
              Attach a photograph of the product or packaging.
            </Text>
          </View>
        )}

        <TouchableOpacity
          style={styles.photoButton}
          onPress={choosePhoto}
          disabled={submitting}
        >
          <Ionicons name="image-outline" size={19} color={C.navy} />
          <Text style={styles.photoButtonText}>
            {photoUri ? "Change photograph" : "Choose photograph"}
          </Text>
        </TouchableOpacity>

        {photoUri ? (
          <TouchableOpacity
            style={styles.removePhoto}
            onPress={() => setPhotoUri(null)}
            disabled={submitting}
          >
            <Text style={styles.removePhotoText}>Remove photograph</Text>
          </TouchableOpacity>
        ) : null}
      </View>

      <View style={styles.notice}>
        <Ionicons name="information-circle-outline" size={20} color={C.gold} />
        <Text style={styles.noticeText}>
          Submit truthful information. A report is a consumer allegation
          for review, not a confirmed finding that a product is counterfeit
          or unsafe.
        </Text>
      </View>

      <TouchableOpacity
        style={[
          styles.submitButton,
          submitting && styles.submitDisabled,
        ]}
        onPress={handleSubmit}
        disabled={submitting}
        activeOpacity={0.85}
      >
        {submitting ? (
          <ActivityIndicator color={C.white} />
        ) : (
          <>
            <Ionicons name="send-outline" size={19} color={C.white} />
            <Text style={styles.submitText}>Submit product report</Text>
          </>
        )}
      </TouchableOpacity>
      
      <View style={styles.myReportsSection}>
        <Text style={styles.sectionTitle}>MY REPORTS</Text>

        {reportsLoading ? (
          <ActivityIndicator color={C.gold} />
        ) : reportsError ? (
          <Text style={styles.reportEmptyText}>{reportsError}</Text>
        ) : myReports.length === 0 ? (
          <Text style={styles.reportEmptyText}>
            You have not submitted any product reports yet.
          </Text>
        ) : (
          myReports.map((report) => (
            <View key={report.id} style={styles.reportCard}>
              <View style={styles.reportCardTop}>
                <Text style={styles.reportProduct}>
                  {report.product_name || report.brand || "Product report"}
                </Text>

                <Text style={styles.reportStatus}>
  {String(report.status || "submitted")
    .replace(/_/g, " ")
    .toUpperCase()}
</Text>
</View>

<Text style={styles.reportCategory}>
  {report.report_subtype || report.report_type.replace(/_/g, " ")}
</Text>

<Text style={styles.reportDescription} numberOfLines={3}>
  {report.description}
</Text>

<Text style={styles.reportDate}>
  Submitted: {new Date(report.created_at).toLocaleDateString()}
</Text>

<View style={styles.reportTracking}>
  <Text style={styles.trackingHeading}>
    REPORT TRACKING
  </Text>

  <View style={styles.trackingRow}>
    <View style={styles.trackingDot} />
    <Text style={styles.trackingText}>
      Report submitted
    </Text>
  </View>

  <View style={styles.trackingRow}>
    <View
      style={[
        styles.trackingDot,
        report.reviewed_at && styles.trackingDotActive,
      ]}
    />
    <Text style={styles.trackingText}>
      {report.reviewed_at
        ? `Reviewed: ${new Date(report.reviewed_at).toLocaleDateString()}`
        : "Awaiting manufacturer review"}
    </Text>
  </View>

  {report.status === "under_review" ? (
    <Text style={styles.trackingMessage}>
      Your report is currently being investigated.
    </Text>
  ) : null}

  {report.status === "resolved" ? (
    <Text style={styles.trackingMessage}>
      The manufacturer has marked this report as resolved.
    </Text>
  ) : null}

  {report.status === "dismissed" ? (
    <Text style={styles.trackingMessage}>
      The manufacturer has dismissed this report.
    </Text>
  ) : null}

  {report.resolution_note ? (
    <>
      <Text style={styles.trackingHeading}>
        MANUFACTURER'S RESPONSE
      </Text>
      <Text style={styles.resolutionNote}>
        {report.resolution_note}
      </Text>
    </>
  ) : null}
</View>
            </View>
          ))
        )}
      </View>


      <Text style={styles.footer}>
        VERITY · CONSUMER PROTECTION
      </Text>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  page: {
    flex: 1,
    backgroundColor: C.bg,
  },
  content: {
    padding: 20,
    paddingBottom: 40,
  },
  introCard: {
    backgroundColor: C.navy,
    borderRadius: 20,
    padding: 20,
    marginBottom: 25,
  },
  introIcon: {
    width: 48,
    height: 48,
    borderRadius: 15,
    backgroundColor: "#263842",
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
  },
  introTitle: {
    color: C.white,
    fontSize: 21,
    fontWeight: "800",
  },
  introText: {
    color: "#D0D5D5",
    fontSize: 12,
    lineHeight: 19,
    marginTop: 9,
  },
  sectionTitle: {
    color: C.navy,
    fontSize: 11,
    fontWeight: "800",
    letterSpacing: 1.2,
    marginBottom: 13,
    marginTop: 8,
  },
  field: {
    marginBottom: 16,
  },
  label: {
    color: C.navy,
    fontSize: 12,
    fontWeight: "700",
    marginBottom: 8,
  },
  input: {
    minHeight: 50,
    borderRadius: 13,
    borderWidth: 1,
    borderColor: C.line,
    backgroundColor: C.white,
    paddingHorizontal: 14,
    paddingVertical: 12,
    color: C.navy,
    fontSize: 13,
  },
  descriptionInput: {
    minHeight: 135,
    paddingTop: 13,
  },
  characterCount: {
    color: C.muted,
    fontSize: 10,
    textAlign: "right",
    marginTop: 6,
  },
  categoryList: {
    backgroundColor: C.white,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: C.line,
    paddingHorizontal: 13,
    marginBottom: 20,
  },
  categoryOption: {
    minHeight: 49,
    flexDirection: "row",
    alignItems: "center",
    gap: 11,
    borderBottomWidth: 1,
    borderBottomColor: C.line,
  },
  categorySelected: {
    backgroundColor: "#F8F5EE",
  },
  categoryText: {
    flex: 1,
    color: C.ink,
    fontSize: 12,
  },
  categoryTextSelected: {
    color: C.navy,
    fontWeight: "800",
  },
  photoCard: {
    backgroundColor: C.white,
    borderRadius: 17,
    borderWidth: 1,
    borderColor: C.line,
    padding: 14,
    marginBottom: 17,
  },
  photoPlaceholder: {
    minHeight: 125,
    alignItems: "center",
    justifyContent: "center",
    padding: 15,
    backgroundColor: C.bg,
    borderRadius: 13,
  },
  photoPlaceholderText: {
    color: C.muted,
    fontSize: 11,
    textAlign: "center",
    lineHeight: 17,
    marginTop: 9,
  },
  photoPreview: {
    width: "100%",
    height: 190,
    borderRadius: 13,
  },
  photoButton: {
    minHeight: 47,
    backgroundColor: "#F4EFE4",
    borderRadius: 12,
    marginTop: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 9,
  },
  photoButtonText: {
    color: C.navy,
    fontSize: 12,
    fontWeight: "800",
  },
  removePhoto: {
    alignItems: "center",
    padding: 10,
  },
  removePhotoText: {
    color: C.muted,
    fontSize: 11,
    fontWeight: "700",
  },
  notice: {
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    padding: 14,
    backgroundColor: "#F0EEE7",
    borderRadius: 13,
    marginBottom: 18,
  },
  noticeText: {
    flex: 1,
    color: C.muted,
    fontSize: 10,
    lineHeight: 16,
  },
  submitButton: {
    minHeight: 54,
    borderRadius: 15,
    backgroundColor: C.navy,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  submitDisabled: {
    opacity: 0.65,
  },
  submitText: {
    color: C.white,
    fontSize: 13,
    fontWeight: "800",
  },
  footer: {
    color: C.muted,
    fontSize: 9,
    letterSpacing: 1.4,
    textAlign: "center",
    marginTop: 24,
  },
    myReportsSection: {
    marginTop: 28,
  },
  reportCard: {
    backgroundColor: C.white,
    borderRadius: 15,
    borderWidth: 1,
    borderColor: C.line,
    padding: 15,
    marginBottom: 12,
  },
  reportCardTop: {
    flexDirection: "row",
    alignItems: "flex-start",
    justifyContent: "space-between",
    gap: 10,
  },
  reportProduct: {
    flex: 1,
    color: C.navy,
    fontSize: 13,
    fontWeight: "800",
  },
  reportStatus: {
    color: C.gold,
    fontSize: 9,
    fontWeight: "800",
  },
  reportCategory: {
    color: C.muted,
    fontSize: 10,
    textTransform: "capitalize",
    marginTop: 8,
  },
  reportDescription: {
    color: C.ink,
    fontSize: 11,
    lineHeight: 17,
    marginTop: 8,
  },
  reportDate: {
    color: C.muted,
    fontSize: 10,
    marginTop: 10,
  },
  reportTracking: {
  marginTop: 14,
  padding: 12,
  backgroundColor: "#F7F5EF",
  borderRadius: 11,
  borderWidth: 1,
  borderColor: C.line,
},

trackingHeading: {
  color: C.navy,
  fontSize: 9,
  fontWeight: "800",
  letterSpacing: 1,
  marginBottom: 10,
},

trackingRow: {
  flexDirection: "row",
  alignItems: "center",
  marginBottom: 9,
},

trackingDot: {
  width: 8,
  height: 8,
  borderRadius: 4,
  backgroundColor: C.muted,
  marginRight: 9,
},

trackingDotActive: {
  backgroundColor: C.gold,
},

trackingText: {
  color: C.ink,
  fontSize: 11,
},

trackingMessage: {
  color: C.navy,
  fontSize: 11,
  lineHeight: 17,
  marginTop: 5,
  marginBottom: 8,
},

resolutionNote: {
  color: C.ink,
  fontSize: 11,
  lineHeight: 18,
},
  reportEmptyText: {
    color: C.muted,
    fontSize: 12,
    lineHeight: 19,
    padding: 15,
    backgroundColor: C.white,
    borderRadius: 13,
  },
});
