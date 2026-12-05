
import { initializeApp } from "firebase/app";
import { getMessaging, isSupported } from "firebase/messaging";

const firebaseConfig = {
  apiKey: "AIzaSyBSGkmByraLnTns0-r4JHtoVdZV0gzJ5uc",
  authDomain: "medicine-remender.firebaseapp.com",
  projectId: "medicine-remender",
  storageBucket: "medicine-remender.firebasestorage.app",
  messagingSenderId: "234051230435",
  appId: "1:234051230435:web:7ee3a25a243ec1c39903d6",
  measurementId: "G-KC11PLH168"
};

const app = initializeApp(firebaseConfig);

// Check whether Firebase Messaging is supported
export const messagingSupported = isSupported();

// Initialize Firebase Messaging
export const getFirebaseMessaging = async () => {
  const supported = await messagingSupported;

  if (!supported) {
    throw new Error("Firebase Messaging is not supported in this browser.");
  }

  return getMessaging(app);
};

export default app;
