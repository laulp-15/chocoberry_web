// src/features/admin/orders/utils/orderDisplay.js
// Helpers de presentación compartidos entre OrderDetailContent (Pedidos)
// y SaleReceipt (Ventas) — misma data, distintas vistas.
import { MUNICIPIOS } from "../../../cart/data/Shipping";
import { imageUrl } from "../../../../shared/utils/imageUrl";

export function formatDisplayDate(iso) {
  if (!iso) return "—";
  const [y, m, d] = String(iso).slice(0, 10).split("-");
  return `${d}/${m}/${y}`;
}

function parseDateTime(valor) {
  if (valor instanceof Date) return valor;

  const texto = String(valor).trim();
  if (!texto) return null;

  // ISO con zona (…Z o ±hh:mm): es un instante, se deja que Intl lo convierta.
  if (/[zZ]$|[+-]\d{2}:?\d{2}$/.test(texto)) {
    const fecha = new Date(texto);
    return Number.isNaN(fecha.getTime()) ? null : fecha;
  }

  // Fecha/hora sin zona (formato MySQL): se interpreta como hora local.
  const coincidencia = texto.match(
    /^(\d{4})-(\d{2})-(\d{2})(?:[ T](\d{2}):(\d{2})(?::(\d{2}))?)?/
  );
  if (coincidencia) {
    return new Date(
      Number(coincidencia[1]),
      Number(coincidencia[2]) - 1,
      Number(coincidencia[3]),
      Number(coincidencia[4] ?? 0),
      Number(coincidencia[5] ?? 0),
      Number(coincidencia[6] ?? 0)
    );
  }

  const fecha = new Date(texto);
  return Number.isNaN(fecha.getTime()) ? null : fecha;
}

/** Fecha y hora en Colombia (America/Bogota): "dd/mm/yyyy hh:mm". */
export function formatDisplayDateTime(valor) {
  const fecha = parseDateTime(valor);
  if (!fecha) return "—";

  const partes = Object.fromEntries(
    new Intl.DateTimeFormat("es-CO", {
      timeZone: "America/Bogota",
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit",
      hourCycle: "h23",
    })
      .formatToParts(fecha)
      .map((parte) => [parte.type, parte.value])
  );

  return `${partes.day}/${partes.month}/${partes.year} ${partes.hour}:${partes.minute}`;
}

/** Fecha larga en español: "29 de octubre de 2026". */
export function formatLongDate(iso) {
  if (!iso) return "—";
  const [y, m, d] = String(iso).slice(0, 10).split("-").map(Number);
  return new Intl.DateTimeFormat("es-CO", {
    day: "numeric",
    month: "long",
    year: "numeric",
  }).format(new Date(y, m - 1, d));
}

export function getMunicipioLabel(municipio) {
  return MUNICIPIOS.find((m) => m.value === municipio)?.label ?? "—";
}

/** Iniciales del nombre (máx. 2 palabras) para avatares. */
export function getInitials(name) {
  if (!name) return "—";
  return name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((w) => w[0])
    .join("")
    .toUpperCase();
}

/**
 * Devuelve una URL utilizable en <img>, ya sea que `comprobante` sea un
 * File (subido en esta sesión) o una URL/string (ya guardado en backend).
 */
export function getProofUrl(comprobante) {
  if (!comprobante) return null;
  if (typeof comprobante === "string") return imageUrl(comprobante);
  return URL.createObjectURL(comprobante);
}

/** Indica si un comprobante (File o string) es un PDF. */
export function isPdfProof(comprobante) {
  if (!comprobante) return false;
  if (typeof comprobante === "string") {
    return (
      comprobante.startsWith("data:application/pdf") || /\.pdf($|\?)/i.test(comprobante)
    );
  }
  return comprobante.type === "application/pdf";
}