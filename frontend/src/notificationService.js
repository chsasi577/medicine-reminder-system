
import {
  getToken,
  onMessage
} from "firebase/messaging";

import {
  getFirebaseMessaging
} from "./firebase";

const VAPID_KEY = import.meta.env.VITE_FIREBASE_VAPID_KEY;

const BACKEND_URL = `${import.meta.env.VITE_BACKEND_URL}`;

// Detect device platform
const getDevicePlatform = () => {
  const userAgent = navigator.userAgent || "";

  if (/Android/i.test(userAgent)) {
    return "ANDROID";
  }

  return "WINDOWS";
};

// Register device and save token in backend
export const registerForPushNotifications = async (userId) => {
  try {
    if (!userId) {
      throw new Error("Patient ID is required.");
    }

    if (!("Notification" in window)) {
      throw new Error("Notifications are not supported.");
    }

    if (!("serviceWorker" in navigator)) {
      throw new Error("Service Workers are not supported.");
    }

    if (!VAPID_KEY) {
      throw new Error("Firebase VAPID key is missing.");
    }

    // Request permission
    const permission = await Notification.requestPermission();

    if (permission !== "granted") {
      throw new Error("Please allow browser notifications.");
    }

    // Register Service Worker
    const registration = await navigator.serviceWorker.register(
      "/firebase-messaging-sw.js"
    );

    await navigator.serviceWorker.ready;

    // Get Firebase Messaging
    const messaging = await getFirebaseMessaging();

    // Generate Firebase device token
    const token = await getToken(messaging, {
      vapidKey: VAPID_KEY,
      serviceWorkerRegistration: registration
    });

    if (!token) {
      throw new Error("Could not generate device token.");
    }

    // Identify platform
    const platform = getDevicePlatform();

    // Save token in Spring Boot backend
    const response = await fetch(
      `${BACKEND_URL}/api/device-tokens/${userId}`,
      {
        method: "POST",
        headers: {
          "Content-Type": "application/json"
        },
        body: JSON.stringify({
          token: token,
          platform: platform
        })
      }
    );

    const data = await response.json();

    if (!response.ok) {
      throw new Error(
        data.error || data.message || "Device registration failed."
      );
    }

    console.log("Device registered successfully.");

    return {
      success: true,
      platform: platform,
      message: data.message
    };

  } catch (error) {
    console.error("Push registration error:", error);
    throw error;
  }
};

// Receive notifications while website is open
export const listenForForegroundMessages = async (callback) => {
  const messaging = await getFirebaseMessaging();

  return onMessage(messaging, (payload) => {
    console.log("Foreground notification received:", payload);
    callback(payload);
  });
};
