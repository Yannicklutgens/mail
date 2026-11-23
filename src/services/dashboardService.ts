import {api} from "../api/client.ts";
import type {Dashboard} from "../models/dashboard.model.ts";

export async function getDashboard() {
  const res = await api.get("/admin/dashboard")
  if(res.status === 200) {
    const dashboard: Dashboard = await res.json()
    return dashboard
  } else {
    return null
  }
}
