import React, { useState, useEffect, useCallback } from "react";
import { Link } from "react-router-dom";
import { apiRequest, getUserId } from "../services/api";

function Medicines() {
  const userId = getUserId();

  const emptyMedicine = {
    medicineName: "",
    dosage: "",
    medicineType: "",
    startDate: "",
    endDate: "",
    reminderTimes: [""],
  };

  const [medicine, setMedicine] = useState(emptyMedicine);
  const [medicines, setMedicines] = useState([]);
  const [editingId, setEditingId] = useState(null);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const fetchMedicines = useCallback(async () => {
    if (!userId) {
      setError("Your login session was not found. Please log in again.");
      return;
    }

    try {
      const data = await apiRequest(`/medicines/${userId}`);
      setMedicines(Array.isArray(data) ? data : []);
      setError("");
    } catch (err) {
      setError(err.message || "Unable to load medicines.");
    }
  }, [userId]);

  useEffect(() => {
    fetchMedicines();
  }, [fetchMedicines]);

  const handleChange = (e) => {
    const { name, value } = e.target;
    setMedicine((previous) => ({
      ...previous,
      [name]: value,
    }));
  };

  const handleReminderChange = (index, value) => {
    setMedicine((previous) => {
      const updatedTimes = [...previous.reminderTimes];
      updatedTimes[index] = value;
      return { ...previous, reminderTimes: updatedTimes };
    });
  };

  const addReminderTime = () => {
    setMedicine((previous) => ({
      ...previous,
      reminderTimes: [...previous.reminderTimes, ""],
    }));
  };

  const removeReminderTime = (index) => {
    if (medicine.reminderTimes.length === 1) {
      setError("At least one reminder time is required.");
      return;
    }

    setMedicine((previous) => ({
      ...previous,
      reminderTimes: previous.reminderTimes.filter((_, i) => i !== index),
    }));
    setError("");
  };

  const resetForm = () => {
    setMedicine({ ...emptyMedicine, reminderTimes: [""] });
    setEditingId(null);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setMessage("");
    setError("");

    if (!userId) {
      setError("Your login session was not found. Please log in again.");
      return;
    }

    const validTimes = medicine.reminderTimes
      .map((time) => time.trim())
      .filter(Boolean);

    if (validTimes.length === 0) {
      setError("Please enter at least one reminder time.");
      return;
    }

    if (new Set(validTimes).size !== validTimes.length) {
      setError("Reminder times must be unique.");
      return;
    }

    if (medicine.endDate < medicine.startDate) {
      setError("End date cannot be earlier than start date.");
      return;
    }

    const payload = {
      medicineName: medicine.medicineName.trim(),
      dosage: medicine.dosage.trim(),
      medicineType: medicine.medicineType,
      startDate: medicine.startDate,
      endDate: medicine.endDate,
      reminderTime: `${validTimes[0]}:00`,
      reminderTimes: validTimes.map((time) => `${time}:00`),
    };

    setLoading(true);
    try {
      let result;

      if (editingId !== null) {
        result = await apiRequest(
          `/medicines/${userId}/${editingId}`,
          {
            method: "PUT",
            body: JSON.stringify(payload),
          }
        );
      } else {
        result = await apiRequest(`/medicines/${userId}`, {
          method: "POST",
          body: JSON.stringify(payload),
        });
      }

      setMessage(
        result?.message ||
          (editingId !== null
            ? "Medicine updated successfully."
            : "Medicine added successfully.")
      );
      resetForm();
      await fetchMedicines();
    } catch (err) {
      setError(err.message || "Unable to save medicine. Please check your details.");
    } finally {
      setLoading(false);
    }
  };

  const handleEdit = (item) => {
    const times = item.reminderTimes?.length
      ? item.reminderTimes.map((time) => String(time).substring(0, 5))
      : item.reminderTime
        ? [String(item.reminderTime).substring(0, 5)]
        : [""];

    setMedicine({
      medicineName: item.medicineName || "",
      dosage: item.dosage || "",
      medicineType: item.medicineType || "",
      startDate: item.startDate || "",
      endDate: item.endDate || "",
      reminderTimes: times,
    });

    setEditingId(item.id);
    setMessage("");
    setError("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleCancelEdit = () => {
    resetForm();
    setMessage("");
    setError("");
  };

  const handleDelete = async (medicineId) => {
    if (!window.confirm("Are you sure you want to delete this medicine?")) {
      return;
    }

    setMessage("");
    setError("");
    try {
      const result = await apiRequest(
        `/medicines/${userId}/${medicineId}`,
        { method: "DELETE" }
      );
      setMessage(result?.message || "Medicine deleted successfully.");
      if (editingId === medicineId) {
        resetForm();
      }
      await fetchMedicines();
    } catch (err) {
      setError(err.message || "Unable to delete medicine.");
    }
  };

  const getReminderLabel = (time) => {
    const hour = Number(String(time).split(":")[0]);
    if (hour >= 5 && hour < 12) return "🌅 Morning";
    if (hour >= 12 && hour < 16) return "☀️ Afternoon";
    if (hour >= 16 && hour < 20) return "🌇 Evening";
    return "🌙 Night";
  };

  const formatTime = (time) => {
    if (!time) return "";
    const [hours, minutes] = String(time).substring(0, 5).split(":");
    const date = new Date();
    date.setHours(Number(hours), Number(minutes), 0, 0);
    return date.toLocaleTimeString([], {
      hour: "2-digit",
      minute: "2-digit",
      hour12: true,
    });
  };

  return (
    <div className="medicine-page">
      <header className="dashboard-header">
        <h1>Medicine Management</h1>
        <Link to="/dashboard" className="logout-button">
          Back to Dashboard
        </Link>
      </header>

      <main className="medicine-content">
        <div className="medicine-form-card">
          <h2>{editingId !== null ? "Edit Medicine" : "Add New Medicine"}</h2>
          <p>Enter your medicine details below.</p>

          {message && <p className="success-message">{message}</p>}
          {error && <p className="error-message">{error}</p>}

          <form onSubmit={handleSubmit}>
            <label>Medicine Name</label>
            <input
              type="text"
              name="medicineName"
              value={medicine.medicineName}
              onChange={handleChange}
              placeholder="Enter medicine name"
              required
            />

            <label>Dosage</label>
            <input
              type="text"
              name="dosage"
              value={medicine.dosage}
              onChange={handleChange}
              placeholder="Example: 500 mg"
              required
            />

            <label>Medicine Type</label>
            <select
              name="medicineType"
              value={medicine.medicineType}
              onChange={handleChange}
              required
            >
              <option value="">Select medicine type</option>
              <option value="Tablet">Tablet</option>
              <option value="Capsule">Capsule</option>
              <option value="Syrup">Syrup</option>
              <option value="Injection">Injection</option>
              <option value="Other">Other</option>
            </select>

            <label>Start Date</label>
            <input
              type="date"
              name="startDate"
              value={medicine.startDate}
              onChange={handleChange}
              required
            />

            <label>End Date</label>
            <input
              type="date"
              name="endDate"
              value={medicine.endDate}
              onChange={handleChange}
              min={medicine.startDate || undefined}
              required
            />

            <label>Daily Reminder Times</label>
            {medicine.reminderTimes.map((time, index) => (
              <div key={index} className="reminder-time-input">
                <input
                  type="time"
                  value={time}
                  onChange={(e) => handleReminderChange(index, e.target.value)}
                  required
                />
                {medicine.reminderTimes.length > 1 && (
                  <button
                    type="button"
                    className="cancel-button"
                    onClick={() => removeReminderTime(index)}
                  >
                    Remove
                  </button>
                )}
              </div>
            ))}

            <button
              type="button"
              className="edit-button"
              onClick={addReminderTime}
            >
              + Add Another Reminder Time
            </button>

            <button type="submit" disabled={loading}>
              {loading
                ? "Saving..."
                : editingId !== null
                  ? "Update Medicine"
                  : "Add Medicine"}
            </button>

            {editingId !== null && (
              <button
                type="button"
                className="cancel-button"
                onClick={handleCancelEdit}
              >
                Cancel Editing
              </button>
            )}
          </form>
        </div>

        <div className="medicine-list-section">
          <h2>My Medicines</h2>
          {medicines.length === 0 ? (
            <p>No medicines added yet.</p>
          ) : (
            <div className="medicine-list">
              {medicines.map((item) => (
                <div className="saved-medicine-card" key={item.id}>
                  <h3>💊 {item.medicineName}</h3>
                  <p>
                    <strong>Dosage:</strong> {item.dosage}
                  </p>
                  <p>
                    <strong>Type:</strong> {item.medicineType}
                  </p>
                  {item.frequency && (
                    <p>
                      <strong>Frequency:</strong> {item.frequency}
                    </p>
                  )}
                  {item.instructions && (
                    <p>
                      <strong>Instructions:</strong> {item.instructions}
                    </p>
                  )}
                  <p>
                    <strong>Start Date:</strong> {item.startDate}
                  </p>
                  <p>
                    <strong>End Date:</strong> {item.endDate}
                  </p>

                  <div className="medicine-reminder-list">
                    <h4>⏰ Daily Reminder Times</h4>
                    {item.reminderTimes?.length > 0 ? (
                      item.reminderTimes.map((time, index) => (
                        <p key={index}>
                          {getReminderLabel(time)}
                          : <strong>{formatTime(time)}</strong>
                        </p>
                      ))
                    ) : (
                      <p>
                        {item.reminderTime
                          ? `${getReminderLabel(item.reminderTime)}: ${formatTime(item.reminderTime)}`
                          : "No reminders configured"}
                      </p>
                    )}
                  </div>

                  <button
                    type="button"
                    className="edit-button"
                    onClick={() => handleEdit(item)}
                  >
                    Edit Medicine
                  </button>
                  <button
                    type="button"
                    className="delete-button"
                    onClick={() => handleDelete(item.id)}
                  >
                    Delete Medicine
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </main>
    </div>
  );
}

export default Medicines;
