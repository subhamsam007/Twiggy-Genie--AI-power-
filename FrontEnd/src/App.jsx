import { AuthProvider } from "./features/auth/auth.context.jsx";
import AppRoutes from "./routes/app.routes.jsx";

export default function App() {
  return (
    <AuthProvider>
      <AppRoutes />
    </AuthProvider>
  );
}
