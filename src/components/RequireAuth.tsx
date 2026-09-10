import {type ReactNode} from "react";

export default function RequireAuth({ children }: { children: ReactNode }) {
  // const { user, status } = useSession();
  // useEffect(() => { authService.bootstrap(); }, []);
  //
  // if (status === "loading") return <div className="loading-shell">Loading...</div>;
  // if (!user) return <Navigate to="/login" replace />;
  return <>{children}</>;
}
