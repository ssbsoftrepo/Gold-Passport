import { Platform } from "react-native";
import Constants, { ExecutionEnvironment } from "expo-constants";
import { api } from "./api";

/**
 * Safely load expo-notifications. The module's ExpoTopicSubscriptionModule native code
 * is unavailable in Expo Go (only in development/production builds), so a top-level or
 * dynamic import crashes. A synchronous require() inside try/catch is the only way Metro
 * lets us swallow the native-module-not-found error.
 */
function getNotifications(): typeof import("expo-notifications") | null {
  try {
    // eslint-disable-next-line @typescript-eslint/no-require-imports
    return require("expo-notifications");
  } catch {
    return null;
  }
}

/** True when running inside Expo Go rather than a custom development/production build. */
const isExpoGo =
  Constants.executionEnvironment === ExecutionEnvironment.StoreClient ||
  Constants.appOwnership === "expo";

/**
 * Registers the native push token (FCM on Android, APNs on iOS) with the backend, which
 * delivers through Amazon SNS in AWS. Best-effort: in Expo Go or without permission it is skipped.
 */
export async function registerForPush(): Promise<void> {
  if (isExpoGo) return; // native push tokens are not available in Expo Go
  try {
    const Notifications = getNotifications();
    if (!Notifications) return;
    const { status } = await Notifications.requestPermissionsAsync();
    if (status !== "granted") return;
    const token = await Notifications.getDevicePushTokenAsync();
    if (typeof token.data !== "string") return;
    await api.POST("/api/v1/devices", {
      body: { token: token.data, platform: Platform.OS === "ios" ? "IOS" : "ANDROID" },
    });
  } catch {
    // Push is optional: the in-app inbox always has every notification.
  }
}
