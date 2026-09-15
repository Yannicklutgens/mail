import { type ReactNode, useEffect } from "react";
import { Navigate } from "react-router-dom";
import { bootstrap, useAuth } from "../services/authService.ts";

export default function RequireAuth({ children }: { children: ReactNode }) {
  const { user, status } = useAuth();

  useEffect(() => {
    if (status === "loading") bootstrap();
  }, [status]);

  if (status === "loading") return <div className="loading-shell">Loading...</div>;
  if (status !== "authenticated" || !user) return <Navigate to="/login" replace />;

  return <>{children}</>;
}