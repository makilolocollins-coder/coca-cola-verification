
import React, { useEffect, useState } from "react";
import {
  AppState,
  ActivityIndicator,
  View,
  Text,
  StyleSheet,
  Linking,
  TouchableOpacity,
} from "react-native";

import { Stack, useRouter } from "expo-router";
import { StatusBar } from "expo-status-bar";
import { Session } from "@supabase/supabase-js";

import { supabase } from "../supabase";
import AuthScreen from "./auth-screen";
import { AuthProvider } from "../auth-context";
import { ThemeProvider, useTheme } from "../theme-context";

type ConfirmationState = "processing" | "success" | "error";

function RootLayoutContent() {
  const router = useRouter();
  const { colors, resolvedMode } = useTheme();

  const [session, setSession] = useState<Session | null>(null);
  const [checkingSession, setCheckingSession] = useState(true);
  const [recoveryPending, setRecoveryPending] = useState(false);
  const [confirmation, setConfirmation] =
    useState<ConfirmationState | null>(null);
  const [confirmationMessage, setConfirmationMessage] = useState("");

  useEffect(() => {
    let mounted = true;

    const handleRecoveryLink = async (url: string) => {
      if (!url.includes("reset-password")) return;

      try {
        const hashPart = url.split("#")[1] ?? "";
        const queryPart = url.split("?")[1]?.split("#")[0] ?? "";

        const hashParams = new URLSearchParams(hashPart);
        const queryParams = new URLSearchParams(queryPart);

        const errorDescription =
          queryParams.get("error_description") ??
          hashParams.get("error_description");

        if (errorDescription) {
          console.error("Password recovery link error:", errorDescription);
          return;
        }

        const code =
          queryParams.get("code") ??
          hashParams.get("code");

        let recoverySession: Session | null = null;

        if (code) {
          const { data, error } =
            await supabase.auth.exchangeCodeForSession(code);

          if (error) throw error;
          recoverySession = data.session;
        } else {
          const accessToken =
            hashParams.get("access_token") ??
            queryParams.get("access_token");

          const refreshToken =
            hashParams.get("refresh_token") ??
            queryParams.get("refresh_token");

          if (!accessToken || !refreshToken) {
            throw new Error(
              "The recovery link is incomplete or has expired. Request a new password reset email."
            );
          }

          const { data, error } =
            await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken,
            });

          if (error) throw error;
          recoverySession = data.session;
        }

        if (!recoverySession) {
          throw new Error(
            "Supabase did not establish a recovery session. Request a new reset email."
          );
        }

        if (mounted) {
          setSession(recoverySession);
          setRecoveryPending(true);
        }
      } catch (error) {
        console.error(
          "Password recovery link processing failed:",
          error instanceof Error ? error.message : error
        );
      }
    };

  const isConfirmationLink = (url: string) => {
  const normalizedUrl = url.toLowerCase();

  const hasAuthParameters =
    /[?&#](code|token_hash|access_token|refresh_token|error|error_description)=/i.test(
      url
    );

  return (
    normalizedUrl.includes("auth/callback") ||
    (normalizedUrl.startsWith("verity:") && hasAuthParameters)
  );
};
    const handleConfirmationLink = async (url: string) => {
      if (!isConfirmationLink(url)) return;

      if (mounted) {
        setConfirmation("processing");
        setConfirmationMessage(
          "Please wait while we securely verify your email address."
        );
      }

      try {
        const hashPart = url.split("#")[1] ?? "";
        const queryPart = url.split("?")[1]?.split("#")[0] ?? "";

        const hashParams = new URLSearchParams(hashPart);
        const queryParams = new URLSearchParams(queryPart);

        const errorDescription =
          queryParams.get("error_description") ??
          hashParams.get("error_description") ??
          queryParams.get("error") ??
          hashParams.get("error");

        if (errorDescription) {
          throw new Error(
            decodeURIComponent(errorDescription.replace(/\+/g, " "))
          );
        }

        const code =
          queryParams.get("code") ??
          hashParams.get("code");

        const tokenHash =
          queryParams.get("token_hash") ??
          hashParams.get("token_hash");

        const type =
          queryParams.get("type") ??
          hashParams.get("type") ??
          "signup";

        let confirmedSession: Session | null = null;

        if (code) {
          const { data, error } =
            await supabase.auth.exchangeCodeForSession(code);

          if (error) throw error;
          confirmedSession = data.session;
        } else if (tokenHash) {
          const { data, error } = await supabase.auth.verifyOtp({
            token_hash: tokenHash,
            type: type as "signup",
          });

          if (error) throw error;
          confirmedSession = data.session;
        } else {
          const accessToken =
            hashParams.get("access_token") ??
            queryParams.get("access_token");

          const refreshToken =
            hashParams.get("refresh_token") ??
            queryParams.get("refresh_token");

          if (!accessToken || !refreshToken) {
            throw new Error(
              "This confirmation link is incomplete or has expired. Please request a new confirmation email."
            );
          }

          const { data, error } =
            await supabase.auth.setSession({
              access_token: accessToken,
              refresh_token: refreshToken,
            });

          if (error) throw error;
          confirmedSession = data.session;
        }

        if (!confirmedSession) {
          throw new Error(
            "Your email was opened, but VERITY could not establish your session. Please sign in."
          );
        }

        if (mounted) {
          setSession(confirmedSession);
          setConfirmationMessage(
            "Your email address has been successfully verified. Your VERITY account is ready."
          );
          setConfirmation("success");
        }
      } catch (error) {
        console.error(
          "VERITY email confirmation failed:",
          error instanceof Error ? error.message : error
        );

        if (mounted) {
          setConfirmationMessage(
            error instanceof Error
              ? error.message
              : "We could not verify this email link. Please request a new confirmation email."
          );
          setConfirmation("error");
        }
      }
    };


  const handleIncomingLink = (url: string) => {
  if (url.includes("reset-password")) {
    void handleRecoveryLink(url);
  } else if (isConfirmationLink(url)) {
    void handleConfirmationLink(url);
  }
};

    const linkingSubscription = Linking.addEventListener(
      "url",
      ({ url }) => handleIncomingLink(url)
    );

    Linking.getInitialURL()
      .then((url) => {
        if (url) handleIncomingLink(url);
      })
      .catch((error) => {
        console.error("Initial link error:", error);
      });

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange(
      (_event, currentSession) => {
        if (mounted) {
          setSession(currentSession);
          setCheckingSession(false);
        }
      }
    );

    supabase.auth
      .getSession()
      .then(({ data, error }) => {
        if (error) {
          console.error("Session check failed:", error.message);
        }

        if (mounted) {
          setSession(data.session);
        }
      })
      .catch((error) => {
        console.error("Session restoration failed:", error);

        if (mounted) {
          setSession(null);
        }
      })
      .finally(() => {
        if (mounted) setCheckingSession(false);
      });

    if (AppState.currentState === "active") {
      supabase.auth.startAutoRefresh();
    }

    const appStateSubscription = AppState.addEventListener(
      "change",
      (state) => {
        if (state === "active") {
          supabase.auth.startAutoRefresh();
        } else {
          supabase.auth.stopAutoRefresh();
        }
      }
    );

    return () => {
      mounted = false;
      linkingSubscription.remove();
      subscription.unsubscribe();
      appStateSubscription.remove();
      supabase.auth.stopAutoRefresh();
    };
  }, []);

  useEffect(() => {
    if (session && recoveryPending) {
      router.replace("/reset-password");
      setRecoveryPending(false);
    }
  }, [session, recoveryPending, router]);

  if (confirmation) {
    const isSuccess = confirmation === "success";
    const isProcessing = confirmation === "processing";

    return (
      <View style={[styles.confirmationScreen, { backgroundColor: colors.bg }]}>
        <StatusBar
          style={resolvedMode === "dark" ? "light" : "dark"}
        />

        <View style={styles.confirmationContent}>
          <View style={[styles.logo, { backgroundColor: colors.navy }]}>
            <Text style={[styles.logoText, { color: colors.goldLight }]}>
              V
            </Text>
          </View>

          <Text style={[styles.brand, { color: colors.text }]}>
            VERITY
          </Text>

          <Text style={[styles.tagline, { color: colors.muted }]}>
            FOOD AUTHENTICATION PLATFORM
          </Text>

          <View
            style={[
              styles.confirmationCard,
              {
                backgroundColor: colors.card,
                borderColor: colors.border,
              },
            ]}
          >
            <View
              style={[
                styles.confirmationIcon,
                {
                  backgroundColor: isSuccess
                    ? "#E7F5EE"
                    : isProcessing
                      ? colors.surface
                      : "#FCECEC",
                },
              ]}
            >
              {isProcessing ? (
                <ActivityIndicator size="large" color={colors.gold} />
              ) : (
                <Text
                  style={[
                    styles.confirmationIconText,
                    { color: isSuccess ? "#18794E" : "#B42318" },
                  ]}
                >
                  {isSuccess ? "✓" : "!"}
                </Text>
              )}
            </View>

            <Text style={[styles.confirmationTitle, { color: colors.text }]}>
              {isProcessing
                ? "Confirming your email"
                : isSuccess
                  ? "Email confirmed"
                  : "Confirmation unsuccessful"}
            </Text>

            <Text
              style={[
                styles.confirmationDescription,
                { color: colors.muted },
              ]}
            >
              {confirmationMessage}
            </Text>

            {!isProcessing && (
              <TouchableOpacity
                style={[
                  styles.confirmationButton,
                  { backgroundColor: colors.navy },
                ]}
                activeOpacity={0.85}
                onPress={() => {
                  setConfirmation(null);
                  if (isSuccess && session) {
                    router.replace("/");
                  }
                }}
              >
                <Text
                  style={[
                    styles.confirmationButtonText,
                    { color: colors.white },
                  ]}
                >
                  {isSuccess ? "CONTINUE TO VERITY" : "BACK TO SIGN IN"}
                </Text>
              </TouchableOpacity>
            )}

            <Text
              style={[
                styles.confirmationFootnote,
                { color: colors.muted },
              ]}
            >
              {isSuccess
                ? "Your account is protected by VERITY secure authentication."
                : "For your security, only use a confirmation link sent directly to your email address."}
            </Text>
          </View>
        </View>
      </View>
    );
  }

  if (checkingSession) {
    return (
      <View
        style={[
          styles.loading,
          { backgroundColor: colors.bg },
        ]}
      >
        <StatusBar
          style={resolvedMode === "dark" ? "light" : "dark"}
        />
        <ActivityIndicator size="large" color={colors.gold} />
        <Text style={[styles.loadingText, { color: colors.text }]}>
          Loading VERITY...
        </Text>
      </View>
    );
  }

  if (!session) {
    return (
      <>
        <StatusBar
          style={resolvedMode === "dark" ? "light" : "dark"}
        />
        <AuthScreen />
      </>
    );
  }

  return (
    <AuthProvider session={session}>
      <StatusBar
        style={resolvedMode === "dark" ? "light" : "dark"}
      />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: {
            backgroundColor: colors.bg,
          },
        }}
      />
    </AuthProvider>
  );
}

export default function RootLayout() {
  return (
    <ThemeProvider>
      <RootLayoutContent />
    </ThemeProvider>
  );
}

const styles = StyleSheet.create({
  loading: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
  },
  loadingText: {
    fontSize: 13,
    marginTop: 14,
    fontWeight: "600",
  },
  confirmationScreen: {
    flex: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
  },
  confirmationContent: {
    width: "100%",
    maxWidth: 440,
    alignSelf: "center",
    alignItems: "center",
  },
  logo: {
    width: 66,
    height: 66,
    borderRadius: 20,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 13,
  },
  logoText: {
    fontSize: 37,
    fontWeight: "700",
    fontFamily: "Georgia",
  },
  brand: {
    fontSize: 27,
    fontWeight: "800",
    letterSpacing: 4,
  },
  tagline: {
    fontSize: 9,
    letterSpacing: 2,
    marginTop: 5,
    marginBottom: 30,
    textAlign: "center",
  },
  confirmationCard: {
    width: "100%",
    borderRadius: 20,
    padding: 24,
    borderWidth: 1,
    alignItems: "center",
  },
  confirmationIcon: {
    width: 76,
    height: 76,
    borderRadius: 38,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  confirmationIconText: {
    fontSize: 42,
    fontWeight: "800",
  },
  confirmationTitle: {
    fontSize: 22,
    fontWeight: "800",
    textAlign: "center",
  },
  confirmationDescription: {
    fontSize: 13,
    lineHeight: 21,
    textAlign: "center",
    marginTop: 10,
  },
  confirmationButton: {
    width: "100%",
    minHeight: 52,
    borderRadius: 12,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 24,
  },
  confirmationButtonText: {
    fontSize: 12,
    fontWeight: "800",
    letterSpacing: 1,
  },
  confirmationFootnote: {
    fontSize: 10,
    lineHeight: 16,
    textAlign: "center",
    marginTop: 18,
  },
});
