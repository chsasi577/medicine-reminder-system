import React, { useState, useEffect } from "react";
import axios from "axios";
import { Link } from "react-router-dom";

const api = axios.create({
  baseURL: (import.meta.env.VITE_BACKEND_URL || "http://localhost:8080").replace(/\/+$/, "")
});

api.interceptors.request.use((config) => {
  const token = localStorage.getItem("token");
  if (!token || !localStorage.getItem("userId")) {
    throw new Error("Please log in again.");
  }
  config.headers.Authorization = `Bearer ${token}`;
  return config;
});

function Prescriptions() {
  const userId = localStorage.getItem("userId");

  const [file, setFile] = useState(null);
  const [prescriptions, setPrescriptions] = useState([]);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const [analyzingId, setAnalyzingId] = useState(null);
  const [analysisResults, setAnalysisResults] = useState({});

  const [extractingId, setExtractingId] = useState(null);
  const [medicineDrafts, setMedicineDrafts] = useState({});
  const [savingId, setSavingId] = useState(null);

  const fetchPrescriptions = async () => {
    try {
      const response = await api.get(
        `/api/prescriptions/${userId}`
      );
      setPrescriptions(response.data);
    } catch (err) {
      setError(err.response?.data?.error || err.response?.data?.message || err.message || "Unable to load prescriptions.");
    }
  };

  useEffect(() => {
    fetchPrescriptions();
  }, []);

  const handleFileChange = (e) => {
    setFile(e.target.files[0] || null);
    setMessage("");
    setError("");
  };

  // Upload prescription
  const handleUpload = async (e) => {
    e.preventDefault();

    if (!file) {
      setError("Please select a prescription file.");
      return;
    }

    const allowedTypes = [
      "application/pdf",
      "image/jpeg",
      "image/png"
    ];

    if (!allowedTypes.includes(file.type)) {
      setError("Only PDF, JPG and PNG files are allowed.");
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("File size must not exceed 5 MB.");
      return;
    }

    const formData = new FormData();
    formData.append("file", file);

    setLoading(true);
    setMessage("");
    setError("");

    try {
      await api.post(
        `/api/prescriptions/${userId}`,
        formData
      );

      setMessage("Prescription uploaded successfully!");
      setFile(null);
      e.target.reset();

      await fetchPrescriptions();
    } catch (err) {
      setError(
        err.response?.data?.error ||
        err.response?.data?.message ||
        err.message ||
        "Unable to upload prescription."
      );
    } finally {
      setLoading(false);
    }
  };

  // Analyze prescription using OCR
  const handleAnalyze = async (prescriptionId) => {
    setAnalyzingId(prescriptionId);
    setMessage("");
    setError("");

    try {
      const response = await api.post(
        `/api/prescriptions/${userId}/${prescriptionId}/analyze`
      );

      setAnalysisResults((previous) => ({
        ...previous,
        [prescriptionId]: response.data.extractedText
      }));

      setMedicineDrafts((previous) => {
        const updated = { ...previous };
        delete updated[prescriptionId];
        return updated;
      });

      setMessage("Prescription text extracted successfully!");
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.response?.data?.error ||
        "Unable to analyze prescription."
      );
    } finally {
      setAnalyzingId(null);
    }
  };

  // Extract medicine details
  const handleExtractMedicines = async (prescriptionId) => {
    const extractedText = analysisResults[prescriptionId];

    if (!extractedText) {
      setError("Please analyze the prescription first.");
      return;
    }

    setExtractingId(prescriptionId);
    setMessage("");
    setError("");

    try {
      const response = await api.post(
        `/api/prescriptions/extract-medicines`,
        { extractedText }
      );

      setMedicineDrafts((previous) => ({
        ...previous,
        [prescriptionId]: {
          ...response.data,
          medicineType: "Tablet"
        }
      }));

      setMessage("Medicine details extracted. Please review them.");
    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.response?.data?.error ||
        "Unable to extract medicine details."
      );
    } finally {
      setExtractingId(null);
    }
  };

  // Edit extracted medicine draft
  const updateDraft = (prescriptionId, field, value) => {
    setMedicineDrafts((previous) => ({
      ...previous,
      [prescriptionId]: {
        ...previous[prescriptionId],
        [field]: value
      }
    }));
  };

  // Confirm and save medicine
  const handleSaveMedicine = async (prescriptionId) => {
    const draft = medicineDrafts[prescriptionId];

    if (!draft) {
      setError("Please extract medicine details first.");
      return;
    }

    if (
      !draft.medicineName?.trim() ||
      !draft.dosage?.trim() ||
      !draft.medicineType?.trim() ||
      !draft.frequency?.trim() ||
      !draft.startDate ||
      !draft.endDate ||
      !draft.durationDays ||
      !draft.reminderTimes?.length
    ) {
      setError("Please complete all required medicine details.");
      return;
    }

    if (draft.endDate < draft.startDate) {
      setError("End date cannot be before start date.");
      return;
    }

    if (
      draft.reminderTimes.some((time) => !time) ||
      new Set(draft.reminderTimes).size !== draft.reminderTimes.length
    ) {
      setError("Please enter unique reminder times.");
      return;
    }

    const confirmed = window.confirm(
      "Have you checked the medicine details against the prescription and confirmed the reminder times?"
    );

    if (!confirmed) return;

    setSavingId(prescriptionId);
    setMessage("");
    setError("");

    try {
      const payload = {
        medicineName: draft.medicineName.trim(),
        dosage: draft.dosage.trim(),
        medicineType: draft.medicineType.trim(),
        frequency: draft.frequency.trim(),
        instructions: draft.instructions || "",
        startDate: draft.startDate,
        endDate: draft.endDate,
        reminderTimes: draft.reminderTimes
      };

      const response = await api.post(
        `/api/medicines/${userId}/from-prescription`,
        payload
      );

      setMessage(
        response.data.message ||
        "Medicine saved successfully!"
      );

      // Remove saved draft to prevent accidental resubmission.
      setMedicineDrafts((previous) => {
        const updated = { ...previous };
        delete updated[prescriptionId];
        return updated;
      });

    } catch (err) {
      setError(
        err.response?.data?.message ||
        err.response?.data?.error ||
        "Unable to save medicine. Please check the backend."
      );
    } finally {
      setSavingId(null);
    }
  };

  // Delete prescription
  const handleDelete = async (prescriptionId) => {
    const confirmDelete = window.confirm(
      "Are you sure you want to delete this prescription?"
    );

    if (!confirmDelete) return;

    setMessage("");
    setError("");

    try {
      const response = await api.delete(
        `/api/prescriptions/${userId}/${prescriptionId}`
      );

      setMessage(response.data.message);

      setAnalysisResults((previous) => {
        const updated = { ...previous };
        delete updated[prescriptionId];
        return updated;
      });

      setMedicineDrafts((previous) => {
        const updated = { ...previous };
        delete updated[prescriptionId];
        return updated;
      });

      await fetchPrescriptions();
    } catch (err) {
      setError("Unable to delete prescription.");
    }
  };

  return (
    <div className="prescription-page">

      <header className="dashboard-header">
        <h1>Prescription Management</h1>

        <Link to="/dashboard" className="logout-button">
          Back to Dashboard
        </Link>
      </header>

      <main className="prescription-content">

        <div className="prescription-form-card">

          <h2>Upload Prescription</h2>
          <p>Select your prescription image or PDF file.</p>

          {message && (
            <p className="success-message">{message}</p>
          )}

          {error && (
            <p className="error-message">{error}</p>
          )}

          <form onSubmit={handleUpload}>

            <label>Select Prescription</label>

            <input
              type="file"
              accept=".pdf,.jpg,.jpeg,.png"
              onChange={handleFileChange}
              required
            />

            {file && <p>Selected file: {file.name}</p>}

            <button type="submit" disabled={loading}>
              {loading ? "Uploading..." : "Upload Prescription"}
            </button>

          </form>

          <p className="upload-note">
            Allowed formats: PDF, JPG and PNG. Maximum size: 5 MB.
          </p>

        </div>

        <div className="prescription-list-section">

          <h2>My Prescriptions</h2>

          {prescriptions.length === 0 ? (
            <p>No prescriptions uploaded yet.</p>
          ) : (

            <div className="prescription-list">

              {prescriptions.map((item) => (

                <div className="prescription-card" key={item.id}>

                  <h3>📄 {item.fileName}</h3>

                  <p>
                    <strong>File Type:</strong>{" "}
                    {item.fileType.toUpperCase()}
                  </p>

                  <p>
                    <strong>Uploaded:</strong>{" "}
                    {new Date(item.uploadedAt).toLocaleString()}
                  </p>

                  <button
                    type="button"
                    disabled={analyzingId !== null}
                    onClick={() => handleAnalyze(item.id)}
                  >
                    {analyzingId === item.id
                      ? "Analyzing..."
                      : "Analyze Prescription"}
                  </button>

                  <button
                    type="button"
                    className="delete-button"
                    disabled={analyzingId === item.id}
                    onClick={() => handleDelete(item.id)}
                  >
                    Delete Prescription
                  </button>

                  {analysisResults[item.id] && (
                    <div className="analysis-result">

                      <h3>Extracted Prescription Text</h3>

                      <p>
                        Compare this text with your original
                        prescription. OCR can make mistakes.
                      </p>

                      <pre>{analysisResults[item.id]}</pre>

                      <button
                        type="button"
                        disabled={extractingId !== null}
                        onClick={() =>
                          handleExtractMedicines(item.id)
                        }
                      >
                        {extractingId === item.id
                          ? "Extracting..."
                          : "Extract Medicines"}
                      </button>

                    </div>
                  )}

                  {medicineDrafts[item.id] && (
                    <div className="analysis-result">

                      <h3>Review Extracted Medicine</h3>

                      <p>
                        Check every detail before saving.
                      </p>

                      <label>Medicine Name</label>
                      <input
                        value={medicineDrafts[item.id].medicineName || ""}
                        onChange={(e) =>
                          updateDraft(item.id, "medicineName", e.target.value)
                        }
                      />

                      <label>Dosage</label>
                      <input
                        value={medicineDrafts[item.id].dosage || ""}
                        onChange={(e) =>
                          updateDraft(item.id, "dosage", e.target.value)
                        }
                      />

                      <label>Medicine Type</label>
                      <input
                        value={medicineDrafts[item.id].medicineType || ""}
                        onChange={(e) =>
                          updateDraft(item.id, "medicineType", e.target.value)
                        }
                      />

                      <label>Frequency</label>
                      <input
                        value={medicineDrafts[item.id].frequency || ""}
                        onChange={(e) =>
                          updateDraft(item.id, "frequency", e.target.value)
                        }
                      />

                      <label>Duration (days)</label>
                      <input
                        type="number"
                        min="1"
                        value={medicineDrafts[item.id].durationDays || ""}
                        onChange={(e) =>
                          updateDraft(item.id, "durationDays", e.target.value)
                        }
                      />

                      <label>Instructions</label>
                      <input
                        value={medicineDrafts[item.id].instructions || ""}
                        onChange={(e) =>
                          updateDraft(item.id, "instructions", e.target.value)
                        }
                      />

                      <label>Start Date</label>
                      <input
                        type="date"
                        value={medicineDrafts[item.id].startDate || ""}
                        onChange={(e) =>
                          updateDraft(item.id, "startDate", e.target.value)
                        }
                      />

                      <label>End Date</label>
                      <input
                        type="date"
                        value={medicineDrafts[item.id].endDate || ""}
                        onChange={(e) =>
                          updateDraft(item.id, "endDate", e.target.value)
                        }
                      />

                      <h4>Reminder Times</h4>

                      {(medicineDrafts[item.id].reminderTimes || []).map(
                        (time, index) => (

                          <div key={index}>

                            <label>
                              {["Morning", "Afternoon", "Night"][index] ||
                                `Reminder ${index + 1}`}
                            </label>

                            <input
                              type="time"
                              value={time}
                              onChange={(e) => {
                                const updatedTimes = [
                                  ...medicineDrafts[item.id].reminderTimes
                                ];

                                updatedTimes[index] = e.target.value;

                                updateDraft(
                                  item.id,
                                  "reminderTimes",
                                  updatedTimes
                                );
                              }}
                            />

                          </div>
                        )
                      )}

                      <p className="upload-note">
                        Verify the details against your prescription
                        before saving.
                      </p>

                      <button
                        type="button"
                        disabled={savingId !== null}
                        onClick={() => handleSaveMedicine(item.id)}
                      >
                        {savingId === item.id
                          ? "Saving..."
                          : "Confirm and Save Medicine"}
                      </button>

                    </div>
                  )}

                </div>

              ))}

            </div>
          )}

        </div>

      </main>

    </div>
  );
}

export default Prescriptions;
