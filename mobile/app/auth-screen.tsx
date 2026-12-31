
import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Alert,
} from "react-native";

import { supabase } from "../supabase";
import { useTheme } from "../theme-context";

type LoginType = "consumer" | "manufacturer";
type AuthMode = "login" | "signup";

const MANUFACTURER_EMAILS: Record<string, string> = {
  cocacola: "coca-cola@verity.test",
  dano: "dano@verity.test",
  goldenpenny: "golden-penny@verity.test",
  indomie: "indomie@verity.test",
  peak: "peak@verity.test",
  milo: "milo@verity.test",
  fanta: "fanta@verity.test",
};

function getManufacturerEmail(brandName: string): string | null {
  const normalized = brandName
    .trim()
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");

  return MANUFACTURER_EMAILS[normalized] || null;
}

export default function AuthScreen() {
  const { colors } = useTheme();
  const styles = createStyles(colors);

  const [mode, setMode] = useState<AuthMode>("login");
  const [loginType, setLoginType] = useState<LoginType>("consumer");

  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [brandName, setBrandName] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);

  const [loading, setLoading] = useState(false);

  const forgotPassword = async () => {
    const cleanEmail = email.trim().toLowerCase();

    if (!cleanEmail) {
      Alert.alert(
        "Email required",
        "Enter your email address first."
      );
      return;
    }

    setLoading(true);

    try {
      const { error } =
        await supabase.auth.resetPasswordForEmail(cleanEmail, {
          redirectTo: "verity://reset-password",
        });

      if (error) throw error;

      Alert.alert(
        "Check your email",
        "If an account exists for this email, Supabase will send a password reset link."
      );
    } catch (error) {
      Alert.alert(
        "Password reset failed",
        error instanceof Error ? error.message : "Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const submit = async () => {
    const cleanEmail = email.trim().toLowerCase();
    const cleanBrandName = brandName.trim();

    if (!password.trim()) {
      Alert.alert(
        "Password required",
        "Enter your password to continue."
      );
      return;
    }

    if (loginType === "manufacturer" && mode === "login") {
      if (!cleanBrandName) {
        Alert.alert(
          "Brand name required",
          "Enter your registered manufacturer brand name."
        );
        return;
      }

      const manufacturerEmail =
        getManufacturerEmail(cleanBrandName);

      if (!manufacturerEmail) {
        Alert.alert(
          "Brand not recognised",
          "Enter Coca-Cola, DANO, Golden Penny, Indomie, Peak, Milo or Fanta."
        );
        return;
      }

      setLoading(true);

      try {
        const { error } =
          await supabase.auth.signInWithPassword({
            email: manufacturerEmail,
            password,
          });

        if (error) throw error;
      } catch (error) {
        Alert.alert(
          "Manufacturer login failed",
          error instanceof Error
            ? error.message
            : "Check your brand name and password."
        );
      } finally {
        setLoading(false);
      }

      return;
    }

    if (!cleanEmail) {
      Alert.alert(
        "Email required",
        "Enter your email address."
      );
      return;
    }

    if (mode === "signup" && !fullName.trim()) {
      Alert.alert(
        "Name required",
        "Enter your full name."
      );
      return;
    }

    if (password.length < 8) {
      Alert.alert(
        "Password too short",
        "Use at least 8 characters."
      );
      return;
    }

    setLoading(true);

    try {
      if (mode === "signup") {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
  emailRedirectTo: "verity://auth/callback",
  data: {
    full_name: fullName.trim(),
  },
},
        });

        if (error) throw error;

        if (data.session) {
          Alert.alert(
            "Account created",
            "Your VERITY account is ready."
          );
        } else {
          Alert.alert(
            "Check your email",
            "Your account has been created. Confirm your email before signing in."
          );

          setMode("login");
        }
      } else {
        const { error } =
          await supabase.auth.signInWithPassword({
            email: cleanEmail,
            password,
          });

        if (error) throw error;
      }
    } catch (error) {
      Alert.alert(
        "Authentication failed",
        error instanceof Error
          ? error.message
          : "Please try again."
      );
    } finally {
      setLoading(false);
    }
  };

  const selectLoginType = (type: LoginType) => {
    setLoginType(type);
    setMode("login");
    setPassword("");
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <View style={styles.content}>
        <View style={styles.logo}>
          <Text style={styles.logoMark}>V</Text>
        </View>

        <Text style={styles.brand}>VERITY</Text>

        <Text style={styles.tagline}>
          FOOD AUTHENTICATION PLATFORM
        </Text>

        <View style={styles.card}>
          <Text style={styles.heading}>
            {mode === "signup"
              ? "Create your account"
              : loginType === "manufacturer"
                ? "Manufacturer access"
                : "Welcome back"}
          </Text>

          <Text style={styles.description}>
            {mode === "signup"
              ? "Register to access the VERITY platform."
              : loginType === "manufacturer"
                ? "Sign in to your brand's VERITY management dashboard."
                : "Sign in to continue to VERITY."}
          </Text>

          {mode === "login" ? (
            <View style={styles.loginTypeRow}>
              <TouchableOpacity
                style={[
                  styles.loginTypeButton,
                  loginType === "consumer" &&
                    styles.loginTypeActive,
                ]}
                onPress={() => selectLoginType("consumer")}
                disabled={loading}
              >
                <Text
                  style={[
                    styles.loginTypeText,
                    loginType === "consumer" &&
                      styles.loginTypeTextActive,
                  ]}
                >
                  Consumer / Driver
                </Text>
              </TouchableOpacity>

              <TouchableOpacity
                style={[
                  styles.loginTypeButton,
                  loginType === "manufacturer" &&
                    styles.loginTypeActive,
                ]}
                onPress={() => selectLoginType("manufacturer")}
                disabled={loading}
              >
                <Text
                  style={[
                    styles.loginTypeText,
                    loginType === "manufacturer" &&
                      styles.loginTypeTextActive,
                  ]}
                >
                  Manufacturer
                </Text>
              </TouchableOpacity>
            </View>
          ) : null}

          {mode === "signup" ? (
            <TextInput
              style={styles.input}
              placeholder="Full name"
              placeholderTextColor={colors.placeholder}
              value={fullName}
              onChangeText={setFullName}
              autoCapitalize="words"
              editable={!loading}
            />
          ) : null}

          {loginType === "manufacturer" && mode === "login" ? (
            <TextInput
              style={styles.input}
              placeholder="Brand name (e.g. Coca-Cola)"
              placeholderTextColor={colors.placeholder}
              value={brandName}
              onChangeText={setBrandName}
              autoCapitalize="words"
              autoCorrect={false}
              editable={!loading}
            />
          ) : (
            <TextInput
              style={styles.input}
              placeholder="Email address"
              placeholderTextColor={colors.placeholder}
              value={email}
              onChangeText={setEmail}
              keyboardType="email-address"
              autoCapitalize="none"
              autoCorrect={false}
              editable={!loading}
            />
          )}

          <View style={styles.passwordContainer}>
  <TextInput
    style={styles.passwordInput}
    placeholder="Password"
    placeholderTextColor={colors.placeholder}
    value={password}
    onChangeText={setPassword}
    secureTextEntry={!showPassword}
    autoCapitalize="none"
    autoCorrect={false}
    editable={!loading}
  />

  <TouchableOpacity
    style={styles.passwordToggle}
    onPress={() => setShowPassword(!showPassword)}
    disabled={loading}
  >
    <Text style={styles.passwordToggleText}>
      {showPassword ? "HIDE" : "SHOW"}
    </Text>
  </TouchableOpacity>
</View>
          
          <TouchableOpacity
            style={[
              styles.button,
              loading && styles.buttonDisabled,
            ]}
            onPress={submit}
            disabled={loading}
            activeOpacity={0.85}
          >
            {loading ? (
              <ActivityIndicator color={colors.white} />
            ) : (
              <Text style={styles.buttonText}>
                {mode === "signup"
                  ? "CREATE ACCOUNT"
                  : "SIGN IN"}
              </Text>
            )}
          </TouchableOpacity>

          {mode === "login" && loginType === "consumer" ? (
            <TouchableOpacity
              style={styles.switchButton}
              onPress={forgotPassword}
              disabled={loading}
            >
              <Text style={styles.switchText}>
                Forgot password?
              </Text>
            </TouchableOpacity>
          ) : null}

          {loginType === "consumer" ? (
            <TouchableOpacity
              style={styles.switchButton}
              onPress={() => {
                setMode(
                  mode === "login" ? "signup" : "login"
                );
                setPassword("");
              }}
              disabled={loading}
            >
              <Text style={styles.switchText}>
                {mode === "login"
                  ? "New to VERITY? Create an account"
                  : "Already registered? Sign in"}
              </Text>
            </TouchableOpacity>
          ) : null}
        </View>

        <Text style={styles.footer}>
          Secure access for consumers, manufacturers and delivery teams.
        </Text>
      </View>
    </KeyboardAvoidingView>
  );
}

const createStyles = (
  colors: ReturnType<typeof useTheme>["colors"]
) => StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: colors.background,
    justifyContent: "center",
  },

  content: {
    paddingHorizontal: 25,
    alignItems: "center",
  },

  logo: {
    width: 66,
    height: 66,
    borderRadius: 20,
    backgroundColor: colors.navy,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 13,
  },

  logoMark: {
    color: colors.goldLight,
    fontSize: 37,
    fontWeight: "700",
    fontFamily: "Georgia",
  },

  brand: {
    color: colors.text,
    fontSize: 27,
    fontWeight: "800",
    letterSpacing: 4,
  },

  tagline: {
    color: colors.muted,
    fontSize: 9,
    letterSpacing: 2,
    marginTop: 5,
    marginBottom: 32,
  },

  card: {
    width: "100%",
    backgroundColor: colors.card,
    borderRadius: 20,
    padding: 22,
    borderWidth: 1,
    borderColor: colors.border,
  },

  heading: {
    color: colors.text,
    fontSize: 24,
    fontWeight: "700",
    fontFamily: "Georgia",
  },

  description: {
    color: colors.muted,
    fontSize: 12,
    lineHeight: 19,
    marginTop: 7,
    marginBottom: 22,
  },

  loginTypeRow: {
    flexDirection: "row",
    backgroundColor: colors.background,
    borderRadius: 11,
    padding: 4,
    marginBottom: 17,
  },

  loginTypeButton: {
    flex: 1,
    minHeight: 42,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 5,
  },

  loginTypeActive: {
    backgroundColor: colors.navy,
  },

  loginTypeText: {
    color: colors.muted,
    fontSize: 11,
    fontWeight: "700",
    textAlign: "center",
  },

  loginTypeTextActive: {
    color: colors.white,
  },

  input: {
    height: 53,
    borderWidth: 1,
    borderColor: colors.border,
    borderRadius: 11,
    paddingHorizontal: 14,
    color: colors.text,
    fontSize: 13,
    marginBottom: 13,
    backgroundColor: colors.input,
  },
  passwordContainer: {
  height: 53,
  flexDirection: "row",
  alignItems: "center",
  borderWidth: 1,
  borderColor: colors.border,
  borderRadius: 11,
  marginBottom: 13,
  backgroundColor: colors.input,
  paddingRight: 14,
},

passwordInput: {
  flex: 1,
  height: 51,
  paddingHorizontal: 14,
  color: colors.text,
  fontSize: 13,
},

passwordToggle: {
  padding: 8,
},

passwordToggleText: {
  color: colors.goldText,
  fontSize: 10,
  fontWeight: "800",
  letterSpacing: 0.8,
},

  button: {
    height: 53,
    backgroundColor: colors.navy,
    borderRadius: 11,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 7,
  },

  buttonDisabled: {
    opacity: 0.55,
  },

  buttonText: {
    color: colors.white,
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1.3,
  },

  switchButton: {
    alignItems: "center",
    paddingTop: 21,
    paddingBottom: 5,
  },

  switchText: {
    color: colors.goldText,
    fontSize: 12,
    fontWeight: "600",
    textAlign: "center",
  },

  footer: {
    color: colors.muted,
    fontSize: 10,
    lineHeight: 17,
    textAlign: "center",
    marginTop: 25,
    paddingHorizontal: 15,
  },
});
