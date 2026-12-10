// src/features/admin/roles/context/RolesContext.jsx

import { RolesContext } from "./rolesContext";
import useRoles from "../hooks/useRoles";

export function RolesProvider({ children }) {
  const value = useRoles();

  return (
    <RolesContext.Provider value={value}>
      {children}
    </RolesContext.Provider>
  );
}
