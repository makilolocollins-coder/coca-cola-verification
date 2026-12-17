
import React, {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  ReactNode,
} from "react";
import {
  useColorScheme,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";

export type ThemeMode = "light" | "dark" | "system";

const THEME_STORAGE_KEY = "@verity_theme_mode";

const themes = {
  dark: {
    mode: "dark" as const,
    bg: "#070D12",
    background: "#070D12",
    card: "#111B23",
    surface: "#14232D",
    elevated: "#1B2A34",
    text: "#F4F7F8",
    textSecondary: "#C0CBD1",
    muted: "#A5B2BA",
    line: "#30414B",
    border: "#30414B",
    gold: "#D6B477",
    goldLight: "#F0D9A8",
    goldText: "#E8CA91",
    navy: "#080F15",
    navy2: "#14232D",
    white: "#FFFFFF",
    blue: "#75C8F0",
    amber: "#F0BD55",
    grey: "#B7C1C7",
    red: "#E17D72",
    input: "#101A22",
    placeholder: "#A5B2BA",
    tabBar: "#080F15",
    shadow: "#000000",
  },
  light: {
    mode: "light" as const,
    bg: "#F5F3ED",
    background: "#F5F3ED",
    card: "#FFFFFF",
    surface: "#ECE9E0",
    elevated: "#FFFFFF",
    text: "#10202A",
    textSecondary: "#344650",
    muted: "#586A73",
    line: "#D8D9D3",
    border: "#D8D9D3",
    gold: "#98743A",
    goldLight: "#B18A4B",
    goldText: "#80602D",
    navy: "#10202A",
    navy2: "#E8E4D9",
    white: "#FFFFFF",
    blue: "#176B99",
    amber: "#986000",
    grey: "#59666D",
    red: "#A83F35",
    input: "#FFFFFF",
    placeholder: "#68777E",
    tabBar: "#FFFFFF",
    shadow: "#68777E",
  },
};

type ThemeColors = (typeof themes)[keyof typeof themes];

type ThemeContextValue = {
  mode: ThemeMode;
  resolvedMode: "light" | "dark";
  colors: ThemeColors;
  setMode: (mode: ThemeMode) => Promise<void>;
  ready: boolean;
};

const ThemeContext =
  createContext<ThemeContextValue | undefined>(undefined);

export function ThemeProvider({
  children,
}: {
  children: ReactNode;
}) {
  const systemScheme = useColorScheme();

  const [mode, setModeState] =
    useState<ThemeMode>("dark");

  const [ready, setReady] = useState(false);

  useEffect(() => {
    let mounted = true;

    const loadTheme = async () => {
      try {
        const saved = await AsyncStorage.getItem(
          THEME_STORAGE_KEY
        );

        if (
          mounted &&
          (saved === "light" ||
            saved === "dark" ||
            saved === "system")
        ) {
          setModeState(saved);
        }
      } catch (error) {
        console.error(
          "VERITY theme preference loading failed:",
          error
        );
      } finally {
        if (mounted) setReady(true);
      }
    };

    void loadTheme();

    return () => {
      mounted = false;
    };
  }, []);

  const setMode = useCallback(
    async (nextMode: ThemeMode) => {
      setModeState(nextMode);

      try {
        await AsyncStorage.setItem(
          THEME_STORAGE_KEY,
          nextMode
        );
      } catch (error) {
        console.error(
          "VERITY theme preference saving failed:",
          error
        );
        throw error;
      }
    },
    []
  );

  const resolvedMode =
    mode === "system"
      ? systemScheme === "light"
        ? "light"
        : "dark"
      : mode;

  const colors = themes[resolvedMode];

  const value = useMemo(
    () => ({
      mode,
      resolvedMode,
      colors,
      setMode,
      ready,
    }),
    [mode, resolvedMode, colors, setMode, ready]
  );

  return (
    <ThemeContext.Provider value={value}>
      {children}
    </ThemeContext.Provider>
  );
}

export function useTheme() {
  const context = useContext(ThemeContext);

  if (!context) {
    throw new Error(
      "useTheme must be used inside ThemeProvider."
    );
  }

  return context;
}
