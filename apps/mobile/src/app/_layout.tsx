import { useEffect } from "react";
import { Stack } from "expo-router";
import * as SplashScreen from "expo-splash-screen";
import { StatusBar } from "expo-status-bar";
import { GestureHandlerRootView } from "react-native-gesture-handler";
import { SafeAreaProvider } from "react-native-safe-area-context";

import { AuthProvider, useAuth } from "@/lib/auth";
import { I18nProvider } from "@/lib/i18n";
import { MonthProvider } from "@/lib/month";
import { QueryProvider } from "@/lib/query";
import { ThemeProvider, useTheme } from "@/lib/theme-context";

void SplashScreen.preventAutoHideAsync();

export default function RootLayout() {
  return (
    <GestureHandlerRootView style={styles.root}>
      <SafeAreaProvider>
        <QueryProvider>
          <I18nProvider>
            <AuthProvider>
              <MonthProvider>
                <ThemeProvider>
                  <RootNavigator />
                </ThemeProvider>
              </MonthProvider>
            </AuthProvider>
          </I18nProvider>
        </QueryProvider>
      </SafeAreaProvider>
    </GestureHandlerRootView>
  );
}

function RootNavigator() {
  const { loading } = useAuth();
  const { colors, isDark } = useTheme();

  // Keep the native splash up until we know whether there's a session, then
  // the (app)/sign-in guards can route without a flash.
  useEffect(() => {
    if (!loading) void SplashScreen.hideAsync();
  }, [loading]);

  if (loading) return null;

  return (
    <>
      <StatusBar style={isDark ? "light" : "dark"} />
      <Stack
        screenOptions={{
          headerShown: false,
          contentStyle: { backgroundColor: colors.background },
        }}
      >
        <Stack.Screen name="(app)" />
        <Stack.Screen name="sign-in" />
        <Stack.Screen name="sign-up" />
        <Stack.Screen name="forgot-password" />
        <Stack.Screen name="update-password" />
        <Stack.Screen name="onboarding" />
        <Stack.Screen name="settings" />
        <Stack.Screen name="credit-cards" />
        <Stack.Screen name="budgets" />
        <Stack.Screen name="installments" />
        <Stack.Screen name="installment-detail" />
        <Stack.Screen name="fund-contributions" />
        <Stack.Screen name="investment-movements" />
        <Stack.Screen name="notifications" />
        <Stack.Screen name="changelog" />
        <Stack.Screen name="search" />
        <Stack.Screen name="learn" />
        <Stack.Screen name="new-transaction" options={{ presentation: "modal" }} />
        <Stack.Screen name="new-fund" options={{ presentation: "modal" }} />
        <Stack.Screen name="fund-contribution" options={{ presentation: "modal" }} />
        <Stack.Screen name="new-investment" options={{ presentation: "modal" }} />
        <Stack.Screen name="investment-contribution" options={{ presentation: "modal" }} />
        <Stack.Screen name="new-category" options={{ presentation: "modal" }} />
        <Stack.Screen name="new-installment" options={{ presentation: "modal" }} />
        <Stack.Screen name="new-budget" options={{ presentation: "modal" }} />
        <Stack.Screen name="new-credit-card" options={{ presentation: "modal" }} />
        <Stack.Screen name="new-wishlist-item" options={{ presentation: "modal" }} />
        <Stack.Screen name="change-password" options={{ presentation: "modal" }} />
        <Stack.Screen name="edit-profile" options={{ presentation: "modal" }} />
      </Stack>
    </>
  );
}

const styles = { root: { flex: 1 } } as const;
