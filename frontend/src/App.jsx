
import Prescriptions from "./pages/Prescriptions";
import ReminderHistory from "./pages/ReminderHistory";

import {
  BrowserRouter,
  Routes,
  Route,
  Navigate
} from "react-router-dom";

import Register from "./pages/Register";
import Login from "./pages/Login";
import Dashboard from "./pages/Dashboard";
import Medicines from "./pages/Medicines";

function App() {
  return (
    <BrowserRouter>
      <Routes>

        <Route
          path="/"
          element={<Navigate to="/register" />}
        />

        <Route
          path="/register"
          element={<Register />}
        />

        <Route
          path="/login"
          element={<Login />}
        />

        <Route
          path="/dashboard"
          element={<Dashboard />}
        />

        <Route
          path="/medicines"
          element={<Medicines />}
        />

        <Route
          path="/prescriptions"
          element={<Prescriptions />}
        />

        <Route
          path="/reminder-history"
          element={<ReminderHistory />}
        />

        <Route
          path="*"
          element={<Navigate to="/register" />}
        />

      </Routes>
    </BrowserRouter>
  );
}

export default App;
