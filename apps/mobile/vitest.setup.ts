import { afterEach, vi } from "vitest";
import { cleanup } from "@testing-library/react";
import { createElement } from "react";

afterEach(() => cleanup());

// --- Native-only / Expo modules stubbed so components render under react-native-web ---

vi.mock("@react-native-async-storage/async-storage", () => ({
  default: {
    getItem: vi.fn(async () => null),
    setItem: vi.fn(async () => undefined),
    removeItem: vi.fn(async () => undefined),
  },
}));

vi.mock("react-native-safe-area-context", () => ({
  SafeAreaView: ({ children }: { children?: unknown }) => children,
  SafeAreaProvider: ({ children }: { children?: unknown }) => children,
  useSafeAreaInsets: () => ({ top: 0, right: 0, bottom: 0, left: 0 }),
}));

vi.mock("@expo/vector-icons", () => ({
  // Exposes the icon name/color so tests can assert which icon variant rendered.
  Ionicons: ({ name, color }: { name?: string; color?: string }) =>
    createElement("span", { "data-testid": `icon-${name}`, "data-icon-color": color }),
}));

vi.mock("expo-constants", () => ({
  default: { expoConfig: { version: "1.0.0" } },
}));

vi.mock("expo-linking", () => ({
  createURL: (path: string) => `arcula://${path}`,
  useLinkingURL: () => null,
  parse: () => ({ path: null, queryParams: {} }),
}));

// expo-secure-store is native-only; the session adapter is unit-tested with an
// in-memory override of this stub.
vi.mock("expo-secure-store", () => ({
  AFTER_FIRST_UNLOCK: "AFTER_FIRST_UNLOCK",
  getItemAsync: vi.fn(async () => null),
  setItemAsync: vi.fn(async () => undefined),
  deleteItemAsync: vi.fn(async () => undefined),
}));

vi.mock("expo-image-picker", () => ({
  launchImageLibraryAsync: vi.fn(async () => ({ canceled: true, assets: null })),
  launchCameraAsync: vi.fn(async () => ({ canceled: true, assets: null })),
  requestCameraPermissionsAsync: vi.fn(async () => ({ granted: true, status: "granted" })),
  requestMediaLibraryPermissionsAsync: vi.fn(async () => ({ granted: true, status: "granted" })),
  MediaTypeOptions: { Images: "Images" },
}));

// react-native-svg renders nothing under happy-dom; passthrough so charts mount.
vi.mock("react-native-svg", () => {
  const passthrough = ({ children }: { children?: unknown }) => children ?? null;
  const empty = () => null;
  return {
    default: passthrough,
    Svg: passthrough,
    G: passthrough,
    Circle: empty,
    Path: empty,
    Rect: empty,
    Line: empty,
    Text: empty,
    Defs: passthrough,
    LinearGradient: passthrough,
    RadialGradient: passthrough,
    Stop: empty,
    Polygon: empty,
    Polyline: empty,
    Ellipse: empty,
  };
});

vi.mock("expo-router", () => ({
  router: { push: vi.fn(), replace: vi.fn(), back: vi.fn(), navigate: vi.fn(), dismiss: vi.fn() },
  Redirect: () => null,
  Link: ({ children }: { children?: unknown }) => children,
  useLocalSearchParams: () => ({}),
  useFocusEffect: () => undefined,
  Stack: Object.assign(() => null, { Screen: () => null }),
  Tabs: Object.assign(() => null, { Screen: () => null }),
}));

// Default: an authenticated session so screens render their content. Tests that
// exercise sign-in / sign-out override this per file.
vi.mock("@/lib/auth", () => ({
  AuthProvider: ({ children }: { children?: unknown }) => children,
  useAuth: () => ({
    session: { user: { email: "test@example.com" } },
    loading: false,
    recovering: false,
    recoveryError: null,
    signIn: vi.fn(async () => ({ error: null })),
    signUp: vi.fn(async () => ({ error: null })),
    resetPassword: vi.fn(async () => ({ error: null })),
    updatePassword: vi.fn(async () => ({ error: null })),
    signOut: vi.fn(async () => undefined),
  }),
}));
