import {getRoleHome, useAuth} from "../services/authService.ts";
import {Navigate, Outlet} from "react-router-dom";
import type {Role} from "../models/user.model.ts";

export default function RequireRole({role}: {role: Role}) {
  const { user } = useAuth()

  if(user!.role !== role) return <Navigate to={getRoleHome(user!.role)} />
  return <Outlet />
}