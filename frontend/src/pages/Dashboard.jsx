import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest, getUserId } from "../services/api";

import {
  registerForPushNotifications,
  listenForForegroundMessages
} from "../notificationService";

function Dashboard() {
  const userId = getUserId();

  const [reminders, setReminders] = useState([]);
  const [historyReminders, setHistoryReminders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [activeAlarm, setActiveAlarm] = useState(null);
  const [soundEnabled, setSoundEnabled] = useState(
    () => localStorage.getItem(`websiteAlarmEnabled-user-${userId}`) !== "false"
  );
  const [pushRegistering, setPushRegistering] = useState(false);
  const [pushEnabled, setPushEnabled] = useState(
    () => localStorage.getItem(`pushEnabled-user-${userId}`) === "true"
  );
  const [notificationPermission, setNotificationPermission] = useState(
    () => ("Notification" in window ? Notification.permission : "unsupported")
  );

  const foregroundListener = useRef(null);
  const audioContextRef = useRef(null);
  const soundTimerRef = useRef(null);
  const activeAlarmIdRef = useRef(null);
  const soundEnabledRef = useRef(
    localStorage.getItem(`websiteAlarmEnabled-user-${userId}`) !== "false"
  );

  // Fetch both today's reminders and older reminder history.
  // This lets a patient respond to a reminder even after 1 or 2 days.
  const loadReminders = useCallback(async () => {
    if (!userId) {
      setError("Your login session was not found. Please log in again.");
      setReminders([]);
      setHistoryReminders([]);
      setLoading(false);
      return;
    }

    try {
      // apiRequest attaches the logged-in user's JWT Authorization header.
      const [todayData, historyData] = await Promise.all([
        apiRequest(`/reminders/${userId}`),
        apiRequest(`/reminders/${userId}/history`)
      ]);

      setReminders(Array.isArray(todayData) ? todayData : []);
      setHistoryReminders(Array.isArray(historyData) ? historyData : []);
      setError("");
    } catch (err) {
      setError(err.message || "Could not load reminders.");
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    loadReminders();
    const refreshInterval = setInterval(loadReminders, 5000);
    return () => clearInterval(refreshInterval);
  }, [loadReminders]);

  // Create a repeating browser alarm while any overdue PENDING reminder exists.
  // Browsers may require the patient to press "Enable website sound" once
  // because automatic audio playback can be blocked by browser autoplay rules.
  const playBrowserBeep = useCallback(() => {
    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) return;

    let context = audioContextRef.current;
    if (!context) {
      context = new AudioContextClass();
      audioContextRef.current = context;
    }

    if (context.state === "suspended") {
      context.resume().catch(() => {});
    }

    const playTone = (frequency, startAt, duration) => {
      const oscillator = context.createOscillator();
      const gain = context.createGain();
      oscillator.type = "sine";
      oscillator.frequency.value = frequency;
      gain.gain.setValueAtTime(0.0001, startAt);
      gain.gain.exponentialRampToValueAtTime(0.18, startAt + 0.025);
      gain.gain.setValueAtTime(0.18, startAt + duration - 0.04);
      gain.gain.exponentialRampToValueAtTime(0.0001, startAt + duration);
      oscillator.connect(gain);
      gain.connect(context.destination);
      oscillator.start(startAt);
      oscillator.stop(startAt + duration);
    };

    const startAt = context.currentTime + 0.02;
    playTone(880, startAt, 0.22);
    playTone(660, startAt + 0.30, 0.22);
  }, []);

  const stopBrowserSound = useCallback(() => {
    if (soundTimerRef.current) {
      clearInterval(soundTimerRef.current);
      soundTimerRef.current = null;
    }
    const context = audioContextRef.current;
    if (context && context.state !== "closed") {
      context.suspend().catch(() => {});
    }
  }, []);

  const toggleWebsiteSound = async () => {
    if (soundEnabledRef.current) {
      soundEnabledRef.current = false;
      localStorage.setItem(`websiteAlarmEnabled-user-${userId}`, "false");
      setSoundEnabled(false);
      stopBrowserSound();
      setMessage("Website alarm sound turned off.");
      setError("");
      return;
    }

    const AudioContextClass = window.AudioContext || window.webkitAudioContext;
    if (!AudioContextClass) {
      setError("This browser does not support website alarm audio.");
      return;
    }

    try {
      let context = audioContextRef.current;
      if (!context) {
        context = new AudioContextClass();
        audioContextRef.current = context;
      }
      await context.resume();
      soundEnabledRef.current = true;
      localStorage.setItem(`websiteAlarmEnabled-user-${userId}`, "true");
      setSoundEnabled(true);
      playBrowserBeep();
      setMessage("Website alarm sound turned on.");
      setError("");
    } catch (err) {
      setError("Please allow sound for this website in your browser.");
    }
  };

  // Stop the browser alarm when no overdue pending reminder remains.
  const allReminders = [...historyReminders, ...reminders].filter(
    (item, index, array) =>
      item && item.id != null &&
      array.findIndex((other) => other && other.id === item.id) === index
  );

  const overduePending = allReminders.filter((reminder) => {
    if (reminder.status !== "PENDING") return false;

    const dateText = reminder.reminderDate;
    const timeText = reminder.reminderTime;
    if (!dateText || !timeText) return false;

    const dueAt = new Date(`${dateText}T${timeText}`);
    if (Number.isNaN(dueAt.getTime()) || dueAt > new Date()) return false;

    if (reminder.snoozedUntil) {
      const snoozeUntil = new Date(reminder.snoozedUntil);
      if (!Number.isNaN(snoozeUntil.getTime()) && snoozeUntil > new Date()) {
        return false;
      }
    }
    return true;
  });

  useEffect(() => {
    if (overduePending.length > 0) {
      const oldestFirst = [...overduePending].sort((a, b) => {
        const aTime = new Date(`${a.reminderDate}T${a.reminderTime}`).getTime();
        const bTime = new Date(`${b.reminderDate}T${b.reminderTime}`).getTime();
        return aTime - bTime;
      });

      const nextAlarm = oldestFirst[0];
      setActiveAlarm(nextAlarm);
      activeAlarmIdRef.current = nextAlarm.id;

      if (soundEnabledRef.current) {
        if (!soundTimerRef.current) {
          playBrowserBeep();
          soundTimerRef.current = setInterval(playBrowserBeep, 1800);
        }
      }
    } else {
      setActiveAlarm(null);
      activeAlarmIdRef.current = null;
      stopBrowserSound();
    }
  }, [overduePending.map((item) => `${item.id}:${item.status}:${item.snoozedUntil}`).join("|"), soundEnabled, playBrowserBeep, stopBrowserSound]);

  // Remember the patient's sound preference across refreshes. Browsers still
  // require a fresh user gesture after a page reload before audio can resume,
  // so the first click/tap/key press resumes it without showing the setup prompt again.
  useEffect(() => {
    if (!soundEnabledRef.current) return;

    const resumeSavedSound = async () => {
      const AudioContextClass = window.AudioContext || window.webkitAudioContext;
      if (!AudioContextClass) return;

      try {
        let context = audioContextRef.current;
        if (!context) {
          context = new AudioContextClass();
          audioContextRef.current = context;
        }
        await context.resume();

        if (overduePending.length > 0 && !soundTimerRef.current) {
          playBrowserBeep();
          soundTimerRef.current = setInterval(playBrowserBeep, 1800);
        }

        window.removeEventListener("pointerdown", resumeSavedSound);
        window.removeEventListener("keydown", resumeSavedSound);
      } catch (err) {
        console.warn("Website alarm audio could not resume:", err);
      }
    };

    window.addEventListener("pointerdown", resumeSavedSound);
    window.addEventListener("keydown", resumeSavedSound);

    return () => {
      window.removeEventListener("pointerdown", resumeSavedSound);
      window.removeEventListener("keydown", resumeSavedSound);
    };
  }, [overduePending.length, playBrowserBeep]);

  // Firebase foreground notifications remain available.
  useEffect(() => {
    let mounted = true;

    const setupForegroundListener = async () => {
      if (
        !pushEnabled ||
        !("Notification" in window) ||
        Notification.permission !== "granted"
      ) return;

      try {
        const unsubscribe = await listenForForegroundMessages((payload) => {
          const title = payload.notification?.title || "Medicine Reminder";
          const body =
            payload.notification?.body ||
            "Your scheduled medicine reminder is due.";

          if (Notification.permission === "granted") {
            new Notification(title, { body, icon: "/favicon.ico" });
          }
        });

        if (mounted) foregroundListener.current = unsubscribe;
        else unsubscribe();
      } catch (err) {
        console.error("Foreground listener error:", err);
      }
    };

    setupForegroundListener();

    return () => {
      mounted = false;
      if (foregroundListener.current) {
        foregroundListener.current();
        foregroundListener.current = null;
      }
    };
  }, [pushEnabled]);

  useEffect(() => {
    return () => {
      if (soundTimerRef.current) clearInterval(soundTimerRef.current);
      if (audioContextRef.current && audioContextRef.current.state !== "closed") {
        audioContextRef.current.close().catch(() => {});
      }
    };
  }, []);

  const updateStatus = async (reminderId, status) => {
    setMessage("");
    setError("");

    try {
      if (!userId) {
        throw new Error("Your login session was not found. Please log in again.");
      }

      await apiRequest(`/reminders/${userId}/${reminderId}/status`, {
        method: "PUT",
        body: JSON.stringify({ status })
      });

      setMessage(
        status === "TAKEN"
          ? "Reminder marked as Taken (patient-reported)."
          : "Reminder marked as Missed."
      );
      await loadReminders();
    } catch (err) {
      setError(err.message);
    }
  };

  const snoozeReminder = async (reminderId, minutes) => {
    setMessage("");
    setError("");

    try {
      if (!userId) {
        throw new Error("Your login session was not found. Please log in again.");
      }

      await apiRequest(`/reminders/${userId}/${reminderId}/snooze`, {
        method: "PUT",
        body: JSON.stringify({ minutes })
      });

      setMessage(`Reminder snoozed for ${minutes} minutes.`);
      await loadReminders();
    } catch (err) {
      setError(err.message);
    }
  };

  const enablePushNotifications = async () => {
    setMessage("");
    setError("");
    setPushRegistering(true);

    try {
      const result = await registerForPushNotifications(userId);
      localStorage.setItem(`pushEnabled-user-${userId}`, "true");
      setPushEnabled(true);
      setNotificationPermission("granted");
      setMessage(`${result.platform} device registered successfully!`);
    } catch (err) {
      setError(err.message || "Could not register this device.");
    } finally {
      setPushRegistering(false);
    }
  };

  const formatTime = (value) => {
    if (!value) return "Time unavailable";
    const parsed = new Date(`2000-01-01T${value}`);
    return Number.isNaN(parsed.getTime())
      ? value
      : parsed.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" });
  };

  return (
    <div className="dashboard-container">
      <header className="dashboard-header">
        <h1>Smart Medicine Reminder</h1>
        <Link to="/login" className="logout-button">Logout</Link>
      </header>

      <main className="dashboard-content">
        <h2>Welcome to Your Dashboard!</h2>
        <p>Manage your medicines and stay on track with your daily health routine.</p>

        <div className="dashboard-cards">
          <Link to="/medicines" className="dashboard-card">
            <h3>💊 My Medicines</h3>
            <p>Add and manage your medicines.</p>
          </Link>
          <a
            href="#medicine-reminders"
            className="dashboard-card dashboard-navigation-card"
            aria-label="Go to medicine reminders"
          >
            <h3>⏰ Medicine Reminders</h3>
            <p>Review due and overdue reminders and update their status.</p>
            <span className="dashboard-card-link">View reminders <span aria-hidden="true">→</span></span>
          </a>
          <Link to="/prescriptions" className="dashboard-card">
            <h3>📄 Prescriptions</h3>
            <p>Upload and view your prescriptions.</p>
          </Link>
          <Link to="/reminder-history" className="dashboard-card">
            <h3>📋 Reminder History</h3>
            <p>View previous reminders and their statuses.</p>
          </Link>
        </div>

        <section className="reminders-section" id="medicine-reminders">
          <h2>Medicine Reminders — Due and Overdue</h2>

          <div className="push-notification-section alarm-preference-row">
            <div>
              <h3>🔊 Website Alarm Sound</h3>
              <p>{soundEnabled ? "Sound is enabled" : "Sound is turned off"}</p>
            </div>
            <button type="button" onClick={toggleWebsiteSound}>
              {soundEnabled ? "Turn Sound Off" : "Turn Sound On"}
            </button>
          </div>

          <div className="push-notification-section alarm-preference-row">
            <div>
              <h3>🔔 Windows Medicine Alarm</h3>
              <p>Windows notification alarm</p>
            </div>
            <span className="status-taken">Enabled</span>
          </div>

          {activeAlarm && (
            <div className="dashboard-card reminder-card">
              <h3>🚨 Unresolved Medicine Reminder</h3>
              <p><strong>{activeAlarm.medicineName || "Medicine"}</strong></p>
              <p>Dosage: {activeAlarm.dosage || "Not specified"}</p>
              <p>
                Scheduled: {activeAlarm.reminderDate} at {formatTime(activeAlarm.reminderTime)}
              </p>
              <p>Status: <strong>{activeAlarm.status}</strong></p>
              <div className="reminder-actions">
                <button type="button" onClick={() => updateStatus(activeAlarm.id, "TAKEN")}>
                  ✓ Taken
                </button>
                <button type="button" onClick={() => updateStatus(activeAlarm.id, "MISSED")}>
                  ✗ Missed
                </button>
                <button type="button" onClick={() => snoozeReminder(activeAlarm.id, 5)}>
                  Snooze 5 Minutes
                </button>
              </div>
            </div>
          )}

          {notificationPermission === "denied" && (
            <p className="error-message">
              Browser notifications are blocked. Allow them in browser settings if you want push notifications.
            </p>
          )}
          {loading && <p>Loading reminders...</p>}
          {error && <p className="error-message">{error}</p>}
          {message && <p className="success-message">{message}</p>}

          <h3>All Unresolved Reminders</h3>
          {overduePending.length === 0 && !loading && (
            <p>No overdue pending reminders. You're up to date!</p>
          )}

          {overduePending.map((reminder) => (
            <div className="dashboard-card reminder-card" key={reminder.id}>
              <h3>{reminder.medicineName || "Medicine"}</h3>
              <p>Dosage: {reminder.dosage || "Not specified"}</p>
              <p>Scheduled: {reminder.reminderDate} at {formatTime(reminder.reminderTime)}</p>
              <p>Status: <strong>{reminder.status}</strong></p>
              <div className="reminder-actions">
                <button type="button" onClick={() => updateStatus(reminder.id, "TAKEN")}>
                  Mark as Taken
                </button>
                <button type="button" onClick={() => updateStatus(reminder.id, "MISSED")}>
                  Mark as Missed
                </button>
                <button type="button" onClick={() => snoozeReminder(reminder.id, 5)}>
                  Snooze 5 Minutes
                </button>
              </div>
            </div>
          ))}
        </section>

        <section className="reminders-section">
          <h2>Reminder History — Taken, Missed and Pending</h2>
          <p>
            Dismissing a Windows notification only closes the notification.
            It does not record a dose as Taken or Missed. Use the buttons above
            to record your response.
          </p>

          {allReminders.length === 0 && !loading ? (
            <p>No reminder records are available yet.</p>
          ) : (
            [...allReminders]
              .sort((a, b) => {
                const aTime = new Date(`${a.reminderDate}T${a.reminderTime}`).getTime();
                const bTime = new Date(`${b.reminderDate}T${b.reminderTime}`).getTime();
                return bTime - aTime;
              })
              .map((reminder) => (
                <div className="dashboard-card reminder-card" key={`history-${reminder.id}`}>
                  <h3>{reminder.medicineName || "Medicine"}</h3>
                  <p>Dosage: {reminder.dosage || "Not specified"}</p>
                  <p>
                    Scheduled: {reminder.reminderDate} at {formatTime(reminder.reminderTime)}
                  </p>
                  <p>
                    Status: <strong>{reminder.status || "UNKNOWN"}</strong>
                  </p>
                  {reminder.status === "PENDING" && (
                    <div className="reminder-actions">
                      <button
                        type="button"
                        onClick={() => updateStatus(reminder.id, "TAKEN")}
                      >
                        Mark as Taken
                      </button>
                      <button
                        type="button"
                        onClick={() => updateStatus(reminder.id, "MISSED")}
                      >
                        Mark as Missed
                      </button>
                    </div>
                  )}
                </div>
              ))
          )}
        </section>

        <section className="push-notification-section">
          <h3>Device Notifications</h3>
          <p>Register this device to receive medicine reminders through Firebase.</p>
          <button
            type="button"
            onClick={enablePushNotifications}
            disabled={pushRegistering || pushEnabled}
          >
            {pushRegistering
              ? "Registering Device..."
              : pushEnabled
              ? "✓ Device Registered"
              : "Enable Push Notifications"}
          </button>
          {pushEnabled && (
            <p className="success-message">This device is registered for push notifications.</p>
          )}
        </section>
      </main>
    </div>
  );
}

export default Dashboard;
