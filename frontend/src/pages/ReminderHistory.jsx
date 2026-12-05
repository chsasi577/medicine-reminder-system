import React, { useCallback, useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { apiRequest, getUserId } from "../services/api";

function ReminderHistory() {
  const userId = getUserId();

  const [history, setHistory] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const fetchHistory = useCallback(async () => {
    if (!userId) {
      setError("Your login session was not found. Please log in again.");
      setHistory([]);
      setLoading(false);
      return;
    }

    try {
      setLoading(true);
      setError("");

      // apiRequest automatically adds the JWT Authorization header.
      const data = await apiRequest(`/reminders/${userId}/history`);
      setHistory(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.message || "Unable to load reminder history.");
    } finally {
      setLoading(false);
    }
  }, [userId]);

  useEffect(() => {
    fetchHistory();
  }, [fetchHistory]);

  const formatTime = (time) => {
    if (!time) return "-";

    const timeText = String(time).substring(0, 5);
    const [hours, minutes] = timeText.split(":");
    const date = new Date();
    date.setHours(Number(hours), Number(minutes), 0, 0);

    return Number.isNaN(date.getTime())
      ? timeText
      : date.toLocaleTimeString([], {
          hour: "2-digit",
          minute: "2-digit"
        });
  };

  const formatDate = (date) => {
    if (!date) return "-";
    const parsed = new Date(`${date}T00:00:00`);
    return Number.isNaN(parsed.getTime())
      ? date
      : parsed.toLocaleDateString();
  };

  const sortedHistory = [...history].sort((a, b) => {
    const aDate = new Date(`${a.reminderDate || "1970-01-01"}T${a.reminderTime || "00:00:00"}`);
    const bDate = new Date(`${b.reminderDate || "1970-01-01"}T${b.reminderTime || "00:00:00"}`);
    return bDate - aDate;
  });

  return (
    <div className="dashboard-container">
      <header className="dashboard-header">
        <h1>Reminder History</h1>

        <Link to="/dashboard" className="logout-button">
          Back to Dashboard
        </Link>
      </header>

      <main className="dashboard-content">
        <h2>Your Medicine Reminder History</h2>
        <p>View your previous and upcoming medicine reminders.</p>

        <button type="button" onClick={fetchHistory} disabled={loading}>
          {loading ? "Refreshing..." : "Refresh History"}
        </button>

        {loading && <p>Loading reminder history...</p>}
        {error && <p className="error-message">{error}</p>}

        {!loading && !error && history.length === 0 && (
          <p>No reminder history available yet.</p>
        )}

        {!loading && !error && sortedHistory.length > 0 && (
          <div className="history-table-container">
            <table className="history-table">
              <thead>
                <tr>
                  <th>Medicine</th>
                  <th>Dosage</th>
                  <th>Date</th>
                  <th>Time</th>
                  <th>Status</th>
                </tr>
              </thead>

              <tbody>
                {sortedHistory.map((item) => {
                  const status = String(item.status || "UNKNOWN").toUpperCase();

                  return (
                    <tr key={item.id}>
                      <td>{item.medicineName || "-"}</td>
                      <td>{item.dosage || "-"}</td>
                      <td>{formatDate(item.reminderDate)}</td>
                      <td>{formatTime(item.reminderTime)}</td>
                      <td>
                        <span className={`status-${status.toLowerCase()}`}>
                          {status}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </main>
    </div>
  );
}

export default ReminderHistory;
