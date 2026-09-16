import { useEffect } from "react";
import { Navigate, Outlet } from "react-router-dom";
import { bootstrap, useAuth } from "../services/authService.ts";

export default function RequireAuth() {
  const { user, status } = useAuth();

  useEffect(() => {
    if (status === "loading") bootstrap();
  }, [status]);

  if (status === "loading") return <div className="loading-shell">Loading...</div>;
  if (status !== "authenticated" || !user) return <Navigate to="/login" replace />;

  return <Outlet />;
}
