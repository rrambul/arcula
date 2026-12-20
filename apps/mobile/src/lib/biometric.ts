import AsyncStorage from "@react-native-async-storage/async-storage";
import * as LocalAuthentication from "expo-local-authentication";

const PREF_KEY = "arcula.biometricEnabled";

/** True when the device has biometric hardware and the user has enrolled. */
export async function isBiometricAvailable(): Promise<boolean> {
  const [hasHardware, enrolled] = await Promise.all([
    LocalAuthentication.hasHardwareAsync(),
    LocalAuthentication.isEnrolledAsync(),
  ]);
  return hasHardware && enrolled;
}

/** Prompts for biometric (with device-passcode fallback). Returns whether it succeeded. */
export async function authenticate(): Promise<boolean> {
  const result = await LocalAuthentication.authenticateAsync({
    promptMessage: "Unlock Arcula",
    fallbackLabel: "Use passcode",
  });
  return result.success;
}

export async function getBiometricEnabled(): Promise<boolean> {
  return (await AsyncStorage.getItem(PREF_KEY)) === "true";
}

export async function setBiometricEnabled(value: boolean): Promise<void> {
  await AsyncStorage.setItem(PREF_KEY, value ? "true" : "false");
}
