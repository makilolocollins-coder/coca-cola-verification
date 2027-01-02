
import React, { useCallback, useEffect, useState } from "react";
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
import { LGAS_BY_STATE } from "./nigeria-locations";

const ZONES: Record<string, string[]> = {
    "North Central": ["Benue", "Federal Capital Territory", "Kogi", "Kwara", "Nasarawa", "Niger", "Plateau"],
  "North East": ["Adamawa", "Bauchi", "Borno", "Gombe", "Taraba", "Yobe"],
  "North West": ["Jigawa", "Kaduna", "Kano", "Katsina", "Kebbi", "Sokoto", "Zamfara"],
  "South East": ["Abia", "Anambra", "Ebonyi", "Enugu", "Imo"],
  "South South": ["Akwa Ibom", "Bayelsa", "Cross River", "Delta", "Edo", "Rivers"],
  "South West": ["Ekiti", "Lagos", "Ogun", "Ondo", "Osun", "Oyo"],
};

type Distributor = {
  id: string;
  business_name: string;
  email: string;
  phone: string;
  address: string;
  city: string;
  lga: string;
  state: string;
  geopolitical_zone: string;
  status: string;
  public_listing: boolean;
};

export default function ManufacturerDistributorsScreen({
  manufacturerId,
}: {
  manufacturerId: string;
}) {
  const { colors } = useTheme();
  const styles = createStyles(colors);

  const [items, setItems] = useState<Distributor[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [address, setAddress] = useState("");
  const [city, setCity] = useState("");
  const [lga, setLga] = useState("");
  const [zone, setZone] = useState("South South");
  const [state, setState] = useState("Delta");
  const [showForm, setShowForm] = useState(false);

  const loadDistributors = useCallback(async () => {
    setLoading(true);

    const { data, error } = await supabase
      .from("manufacturer_distributors")
      .select("id,business_name,email,phone,address,city,lga,state,geopolitical_zone,status,public_listing")
      .eq("manufacturer_id", manufacturerId)
      .order("created_at", { ascending: false });

    if (error) {
      Alert.alert("Unable to load distributors", error.message);
    } else {
      setItems((data || []) as Distributor[]);
    }

    setLoading(false);
  }, [manufacturerId]);

  useEffect(() => {
    loadDistributors();
  }, [loadDistributors]);

  const registerDistributor = async () => {
    if (
      !name.trim() ||
      !email.trim() ||
      !phone.trim() ||
      !address.trim() ||
      !city.trim() ||
      !lga.trim() ||
      !state
    ) {
      Alert.alert("Missing information", "Complete all distributor fields.");
      return;
    }

    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      Alert.alert("Invalid email", "Enter a valid email address.");
      return;
    }

    setSaving(true);

    const { error } = await supabase
      .from("manufacturer_distributors")
      .insert({
        manufacturer_id: manufacturerId,
        business_name: name.trim(),
        email: email.trim().toLowerCase(),
        phone: phone.trim(),
        address: address.trim(),
        city: city.trim(),
        lga: lga.trim(),
        state,
        geopolitical_zone: zone,
        status: "PENDING",
        public_listing: true,
      });

    setSaving(false);

    if (error) {
      Alert.alert("Registration failed", error.message);
      return;
    }

    setName("");
    setEmail("");
    setPhone("");
    setAddress("");
    setCity("");
    setLga("");
    setShowForm(false);

    Alert.alert(
      "Distributor registered",
      "The distributor is pending approval and will not appear publicly until activated."
    );

    loadDistributors();
  };

  const updateStatus = async (
    item: Distributor,
    status: string
  ) => {
    const { error } = await supabase
      .from("manufacturer_distributors")
      .update({
        status,
        updated_at: new Date().toISOString(),
      })
      .eq("id", item.id)
      .eq("manufacturer_id", manufacturerId);

    if (error) {
      Alert.alert("Update failed", error.message);
      return;
    }

    loadDistributors();
  };

  const toggleListing = async (item: Distributor) => {
    const { error } = await supabase
      .from("manufacturer_distributors")
      .update({
        public_listing: !item.public_listing,
        updated_at: new Date().toISOString(),
      })
      .eq("id", item.id)
      .eq("manufacturer_id", manufacturerId);

    if (error) {
      Alert.alert("Update failed", error.message);
      return;
    }

    loadDistributors();
  };

  const field = (
    label: string,
    value: string,
    setter: (value: string) => void,
    placeholder: string,
    keyboardType: "default" | "email-address" | "phone-pad" = "default"
  ) => (
    <>
      <Text style={styles.label}>{label}</Text>
      <TextInput
        style={styles.input}
        value={value}
        onChangeText={setter}
        placeholder={placeholder}
        placeholderTextColor={colors.muted}
        keyboardType={keyboardType}
        autoCapitalize={keyboardType === "email-address" ? "none" : "words"}
      />
    </>
  );

  return (
    <ScrollView
      contentContainerStyle={styles.container}
      keyboardShouldPersistTaps="handled"
    >
      <Text style={styles.eyebrow}>SUPPLY CHAIN NETWORK</Text>
      <Text style={styles.title}>Distributor Management</Text>
      <Text style={styles.muted}>
        Register, approve and manage your authorised distribution partners.
      </Text>

      <View style={styles.stats}>
        <View style={styles.stat}>
          <Text style={styles.number}>{items.length}</Text>
          <Text style={styles.muted}>Total</Text>
        </View>
        <View style={styles.stat}>
          <Text style={styles.number}>
            {items.filter(x => x.status === "ACTIVE").length}
          </Text>
          <Text style={styles.muted}>Active</Text>
        </View>
        <View style={styles.stat}>
          <Text style={styles.number}>
            {items.filter(x => x.status === "PENDING").length}
          </Text>
          <Text style={styles.muted}>Pending</Text>
        </View>
      </View>

      <TouchableOpacity
        style={styles.primary}
        onPress={() => setShowForm(!showForm)}
      >
        <Text style={styles.primaryText}>
          {showForm ? "Close form" : "+ Register distributor"}
        </Text>
      </TouchableOpacity>

      {showForm && (
        <View style={styles.card}>
          <Text style={styles.cardTitle}>Business information</Text>
          {field("Distributor business name", name, setName, "Business name")}
          {field("Email address", email, setEmail, "business@example.com", "email-address")}
          {field("Phone number", phone, setPhone, "+234...", "phone-pad")}
          {field("Full address", address, setAddress, "Street and building")}
          {field("City / town", city, setCity, "e.g. Warri")}
    

          <Text style={styles.label}>Geopolitical zone</Text>
          <View style={styles.chips}>
            {Object.keys(ZONES).map(z => (
              <TouchableOpacity
                key={z}
                style={[styles.chip, zone === z && styles.selected]}
                onPress={() => {
                  setZone(z);
                  setState(ZONES[z][0]);
                  setLga("");
                  
                }}
              >
                <Text style={styles.chipText}>{z}</Text>
              </TouchableOpacity>
            ))}
          </View>

          <Text style={styles.label}>State</Text>
          <View style={styles.chips}>
            {ZONES[zone].map(s => (
              <TouchableOpacity
                key={s}
                style={[styles.chip, state === s && styles.selected]}
                onPress={() => {
  setState(s);
  setLga("");
}}
              >
                <Text style={styles.chipText}>{s}</Text>
              </TouchableOpacity>
            ))}
          </View>
          <Text style={styles.label}>Local Government Area</Text>
          <View style={styles.chips}>
            {(LGAS_BY_STATE[state] || []).map(area => (
              <TouchableOpacity
                key={area}
                style={[styles.chip, lga === area && styles.selected]}
                onPress={() => setLga(area)}
              >
                <Text style={styles.chipText}>{area}</Text>
              </TouchableOpacity>
            ))}
          </View>
          
          <TouchableOpacity
            style={[styles.primary, saving && { opacity: 0.5 }]}
            onPress={registerDistributor}
            disabled={saving}
          >
            {saving
              ? <ActivityIndicator color="#FFFFFF" />
              : <Text style={styles.primaryText}>Save distributor</Text>}
          </TouchableOpacity>
        </View>
      )}

      <View style={styles.headingRow}>
        <Text style={styles.cardTitle}>Registered distributors</Text>
        <TouchableOpacity onPress={loadDistributors}>
          <Text style={styles.refresh}>Refresh</Text>
        </TouchableOpacity>
      </View>

      {loading && <ActivityIndicator color={colors.gold} />}

      {!loading && items.length === 0 && (
        <View style={styles.card}>
          <Text style={styles.muted}>No distributors registered yet.</Text>
        </View>
      )}

      {items.map(item => (
        <View key={item.id} style={styles.card}>
          <Text style={styles.cardTitle}>{item.business_name}</Text>
          <Text style={styles.status}>{item.status}</Text>
          <Text style={styles.muted}>{item.email}</Text>
          <Text style={styles.muted}>{item.phone}</Text>
          <Text style={styles.muted}>{item.address}</Text>
          <Text style={styles.muted}>
            {item.city}, {item.lga}, {item.state}
          </Text>
          <Text style={styles.muted}>
            {item.geopolitical_zone}
          </Text>
          <Text style={styles.muted}>
            Public listing: {item.public_listing ? "Visible" : "Hidden"}
          </Text>

          <View style={styles.actions}>
            {item.status !== "ACTIVE" && (
              <TouchableOpacity
                style={styles.action}
                onPress={() => updateStatus(item, "ACTIVE")}
              >
                <Text style={styles.actionText}>Approve</Text>
              </TouchableOpacity>
            )}
            {item.status === "ACTIVE" && (
              <TouchableOpacity
                style={styles.action}
                onPress={() => updateStatus(item, "SUSPENDED")}
              >
                <Text style={styles.actionText}>Suspend</Text>
              </TouchableOpacity>
            )}
            <TouchableOpacity
              style={styles.action}
              onPress={() => toggleListing(item)}
            >
              <Text style={styles.actionText}>
                {item.public_listing ? "Hide listing" : "Show listing"}
              </Text>
            </TouchableOpacity>
            {item.status === "SUSPENDED" && (
              <TouchableOpacity
                style={styles.action}
                onPress={() => updateStatus(item, "REVOKED")}
              >
                <Text style={styles.actionText}>Revoke</Text>
              </TouchableOpacity>
            )}
          </View>
        </View>
      ))}
    </ScrollView>
  );
}

function createStyles(colors: any) {
  return StyleSheet.create({
    container: { padding: 20, paddingBottom: 45 },
    eyebrow: { color: colors.gold, fontSize: 10, fontWeight: "800", marginBottom: 8 },
    title: { color: colors.text, fontSize: 25, fontWeight: "800", marginBottom: 8 },
    muted: { color: colors.muted, fontSize: 12, lineHeight: 19, marginTop: 4 },
    stats: { flexDirection: "row", gap: 9, marginTop: 18 },
    stat: { flex: 1, backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 12, padding: 12 },
    number: { color: colors.text, fontSize: 22, fontWeight: "800" },
    card: { backgroundColor: colors.card, borderWidth: 1, borderColor: colors.border, borderRadius: 15, padding: 15, marginTop: 14 },
    cardTitle: { color: colors.text, fontSize: 15, fontWeight: "800" },
    label: { color: colors.text, fontSize: 12, fontWeight: "700", marginTop: 14, marginBottom: 6 },
    input: { minHeight: 46, borderWidth: 1, borderColor: colors.border, borderRadius: 10, paddingHorizontal: 11, color: colors.text, backgroundColor: colors.input },
    chips: { flexDirection: "row", flexWrap: "wrap", gap: 7 },
    chip: { borderWidth: 1, borderColor: colors.border, borderRadius: 20, padding: 9 },
    selected: { borderColor: colors.gold, backgroundColor: colors.surface },
    chipText: { color: colors.text, fontSize: 11 },
    primary: { backgroundColor: colors.navy, minHeight: 47, borderRadius: 11, alignItems: "center", justifyContent: "center", padding: 12, marginTop: 16 },
    primaryText: { color: "#FFFFFF", fontWeight: "800", fontSize: 13 },
    headingRow: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", marginTop: 25 },
    refresh: { color: colors.gold, fontWeight: "700" },
    status: { color: colors.gold, fontWeight: "800", fontSize: 11, marginTop: 7 },
    actions: { flexDirection: "row", flexWrap: "wrap", gap: 8, marginTop: 13 },
    action: { borderWidth: 1, borderColor: colors.border, borderRadius: 9, padding: 9 },
    actionText: { color: colors.text, fontSize: 11, fontWeight: "700" },
  });
}
