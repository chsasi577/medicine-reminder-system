
import { useState } from "react";
import axios from "axios";
import { Link, useNavigate } from "react-router-dom";

const BACKEND_URL = (
  import.meta.env.VITE_BACKEND_URL || "http://localhost:8080"
).replace(/\/+$/, "");

function Login() {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    email: "",
    password: ""
  });

  const [message, setMessage] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  const handleChange = (e) => {
    setFormData({
      ...formData,
      [e.target.name]: e.target.value
    });
  };

  const handleSubmit = async (e) => {
    e.preventDefault();

    setMessage("");
    setError("");
    setLoading(true);

    try {
      const response = await axios.post(
        `${BACKEND_URL}/api/auth/login`,
        {
          email: formData.email.trim(),
          password: formData.password
        },
        {
          headers: {
            "Content-Type": "application/json"
          },
          timeout: 10000
        }
      );

      const data = response.data;

      if (!data.token || data.userId == null) {
        throw new Error(
          "Login response is missing the JWT token or user ID."
        );
      }

      localStorage.setItem("token", data.token);
      localStorage.setItem("userId", String(data.userId));
      localStorage.setItem("userName", data.name || "");
      localStorage.setItem(
        "userEmail",
        data.email || formData.email
      );

      setMessage(data.message || "Login successful!");

      navigate("/dashboard");

    } catch (err) {

      if (err.response?.status === 404) {
        setError(
          "Login API not found. Check the backend URL."
        );
      } else if (!err.response && err.request) {
        setError(
          "Cannot connect to the backend. Make sure Spring Boot is running on port 8080."
        );
      } else {
        setError(
          err.response?.data?.error ||
          err.response?.data?.message ||
          err.message ||
          "Login failed. Please try again."
        );
      }

    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="auth-container">
      <div className="auth-card">

        <div className="auth-header">
          <h1>💊 MediCare</h1>
          <h2>Welcome Back!</h2>
          <p>
            Sign in to manage your medicines and health reminders.
          </p>
        </div>

        <form onSubmit={handleSubmit}>

          <label>Email Address</label>
          <input
            type="email"
            name="email"
            placeholder="Enter your email"
            value={formData.email}
            onChange={handleChange}
            required
          />

          <label>Password</label>
          <input
            type="password"
            name="password"
            placeholder="Enter your password"
            value={formData.password}
            onChange={handleChange}
            required
          />

          {error && (
            <p className="error-message">{error}</p>
          )}

          {message && (
            <p className="success-message">{message}</p>
          )}

          <button type="submit" disabled={loading}>
            {loading ? "Logging in..." : "Login"}
          </button>

        </form>

        <p className="auth-footer">
          Don't have an account?{" "}
          <Link to="/register">Register</Link>
        </p>

      </div>
    </div>
  );
}

export default Login;
