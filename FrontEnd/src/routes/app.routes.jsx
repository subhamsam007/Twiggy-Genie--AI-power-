import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import Protected from "../features/auth/components/Protected.jsx";
import Login from "../features/auth/pages/login.jsx";
import Register from "../features/auth/pages/register.jsx";
import { PublicGroupOrderPage } from "../features/bonus/GroupOrderPage.jsx";
import Home from "../features/home/pages/Home.jsx";

export default function AppRoutes() {
  return (
    <BrowserRouter>
      <Routes>
        <Route path="/login" element={<Login />} />
        <Route path="/register" element={<Register />} />
        <Route path="/group/:code" element={<PublicGroupOrderPage />} />
        <Route
          path="/"
          element={
            <Protected>
              <Home />
            </Protected>
          }
        />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
