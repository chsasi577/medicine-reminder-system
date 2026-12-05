
importScripts(
  "https://www.gstatic.com/firebasejs/11.0.0/firebase-app-compat.js"
);

importScripts(
  "https://www.gstatic.com/firebasejs/11.0.0/firebase-messaging-compat.js"
);

firebase.initializeApp({
  apiKey: "AIzaSyBSGkmByraLnTns0-r4JHtoVdZV0gzJ5uc",
  authDomain: "medicine-remender.firebaseapp.com",
  projectId: "medicine-remender",
  storageBucket: "medicine-remender.firebasestorage.app",
  messagingSenderId: "234051230435",
  appId: "1:234051230435:web:7ee3a25a243ec1c39903d6",
  measurementId: "G-KC11PLH168"
});

const messaging = firebase.messaging();

messaging.onBackgroundMessage((payload) => {
  console.log(
    "[firebase-messaging-sw.js] Background message:",
    payload
  );

  const notificationTitle =
    payload.notification?.title || "Medicine Reminder";

  const notificationOptions = {
    body:
      payload.notification?.body ||
      "It is time for your scheduled medicine reminder.",
    icon: "/favicon.ico",
    badge: "/favicon.ico",
    tag: payload.data?.reminderId || "medicine-reminder",
    renotify: true,
    vibrate: [200, 100, 200],
    data: payload.data || {}
  };

  return self.registration.showNotification(
    notificationTitle,
    notificationOptions
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();

  event.waitUntil(
    clients.openWindow("/dashboard")
  );
});
