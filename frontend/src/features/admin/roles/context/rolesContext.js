import { createContext, useContext } from "react";

export const RolesContext = createContext(null);

export function useRolesContext() {
  const context = useContext(RolesContext);

  if (!context) {
    throw new Error(
      "useRolesContext debe usarse dentro de <RolesProvider>"
    );
  }

  return context;
}
