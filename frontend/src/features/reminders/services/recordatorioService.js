// src/features/reminders/services/recordatorioService.js
// Enlaces públicos de baja de recordatorios de QuickPy Cart. El token viaja
// en la URL (lo firma el backend); no requiere sesión.

import { api } from "../../../shared/api/client";

/** GET /recordatorios/baja?token=... -> { valido: true } o error 400. */
export async function validarEnlaceBaja(token) {
  return api.get(
    `/recordatorios/baja?token=${encodeURIComponent(String(token ?? "").trim())}`,
    { auth: false }
  );
}

/** POST /recordatorios/baja -> { bajaConfirmada: true } o error 400. */
export async function confirmarBaja(token) {
  return api.post(
    "/recordatorios/baja",
    { token: String(token ?? "").trim() },
    { auth: false }
  );
}
