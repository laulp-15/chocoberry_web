// src/features/admin/orders/utils/orderReprogram.js
import { addDaysISO, todayISO } from "../../../../shared/components/DatePicker";

export const REPROGRAM_WINDOW_MS = 2 * 24 * 60 * 60 * 1000;

const MS_DIA = 24 * 60 * 60 * 1000;

/** Convierte `YYYY-MM-DD` a Date local a medianoche; null si no es válida. */
function parseFechaLocal(iso) {
  const texto = String(iso ?? "").slice(0, 10);
  const [anio, mes, dia] = texto.split("-").map(Number);
  if (!anio || !mes || !dia) return null;

  const fecha = new Date(anio, mes - 1, dia);
  return Number.isNaN(fecha.getTime()) ? null : fecha;
}

function formatearFechaLocal(fecha) {
  const anio = fecha.getFullYear();
  const mes = String(fecha.getMonth() + 1).padStart(2, "0");
  const dia = String(fecha.getDate()).padStart(2, "0");
  return `${anio}-${mes}-${dia}`;
}

function sumarDiasLocal(iso, dias) {
  const fecha = parseFechaLocal(iso);
  if (!fecha) return null;
  fecha.setDate(fecha.getDate() + dias);
  return formatearFechaLocal(fecha);
}

function etiquetaFecha(iso, hoy) {
  if (iso === addDaysISO(1)) return "Mañana";
  if (iso === addDaysISO(2)) return "Pasado mañana";

  const destino = parseFechaLocal(iso);
  const base = parseFechaLocal(hoy);
  const dias = Math.round((destino - base) / MS_DIA);
  return dias > 0 ? `En ${dias} días` : "Nueva entrega";
}

/**
 * Fechas permitidas: un día y dos días después de la fecha de entrega original,
 * siempre que sigan siendo futuras. Si no queda ninguna, devuelve [].
 */
export function getReprogramDateOptions(fechaEntrega) {
  const hoy = todayISO();
  const original = String(fechaEntrega ?? "").slice(0, 10);
  if (!parseFechaLocal(original)) return [];

  return [1, 2]
    .map((dias) => sumarDiasLocal(original, dias))
    .filter((iso) => iso && iso > hoy)
    .map((iso) => ({ value: iso, label: etiquetaFecha(iso, hoy) }));
}

/** Un pedido cancelado se puede reprogramar dentro de las 48 horas. */
export function canReprogramOrder(order) {
  if (!order || order.estado !== "cancelado" || !order.fechaCancelacion) {
    return false;
  }

  const cancelacion = new Date(order.fechaCancelacion);
  if (Number.isNaN(cancelacion.getTime())) return false;

  return Date.now() - cancelacion.getTime() <= REPROGRAM_WINDOW_MS;
}
