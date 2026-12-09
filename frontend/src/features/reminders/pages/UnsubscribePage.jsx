// src/features/reminders/pages/UnsubscribePage.jsx

import { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";

import AuthLayout from "../../login/components/AuthLayout";
import {
  confirmarBaja,
  validarEnlaceBaja,
} from "../services/recordatorioService";

/**
 * Página pública de baja de recordatorios de QuickPy Cart. El token llega en
 * la URL (firmado por el backend) y no requiere sesión.
 */
export default function UnsubscribePage() {
  const [searchParams] = useSearchParams();
  const token = (searchParams.get("token") ?? "").trim();

  const [estado, setEstado] = useState(token ? "validando" : "invalido");
  const [error, setError] = useState(
    token ? "" : "El enlace no incluye un token válido."
  );

  useEffect(() => {
    if (!token) return undefined;

    let activo = true;

    validarEnlaceBaja(token)
      .then((data) => {
        if (!activo) return;
        if (data?.valido) {
          setEstado("valido");
        } else {
          setEstado("invalido");
          setError("El enlace de baja no es válido.");
        }
      })
      .catch((err) => {
        if (!activo) return;
        setEstado("invalido");
        setError(
          err?.message || "El enlace de baja no es válido o ha expirado."
        );
      });

    return () => {
      activo = false;
    };
  }, [token]);

  async function handleConfirmar() {
    if (estado === "confirmando") return;

    setError("");
    setEstado("confirmando");

    try {
      await confirmarBaja(token);
      setEstado("listo");
    } catch (err) {
      setEstado("valido");
      setError(
        err?.message ||
          "No se pudo cancelar la suscripción. Inténtalo de nuevo."
      );
    }
  }

  return (
    <AuthLayout
      noNavbar
      variant="centered"
      title="Cancelar recordatorios"
      subtitle="Confirma la baja de los correos de recordatorio de tu carrito."
      footer={
        <Link to="/" className="auth-back-link">
          <i className="fa-solid fa-arrow-left-long" aria-hidden="true" />
          Volver a la tienda
        </Link>
      }
    >
      <div className="auth-panel-body">
        {estado === "validando" && (
          <div className="auth-banner" role="status" aria-live="polite">
            <i className="fa-solid fa-spinner fa-spin" aria-hidden="true" />
            <span>Validando el enlace...</span>
          </div>
        )}

        {estado === "invalido" && (
          <div
            className="auth-banner auth-banner--error"
            role="alert"
            aria-live="assertive"
          >
            <i
              className="fa-solid fa-circle-exclamation"
              aria-hidden="true"
            />
            <span>
              {error || "El enlace de baja no es válido o ha expirado."}
            </span>
          </div>
        )}

        {(estado === "valido" || estado === "confirmando") && (
          <>
            <p
              style={{
                margin: 0,
                color: "var(--auth-text-muted)",
                fontSize: "14px",
                lineHeight: 1.5,
              }}
            >
              Si confirmas, dejaremos de enviarte recordatorios de carrito.
              Puedes volver a activarlos desde “Mis datos” cuando quieras.
            </p>

            {error && (
              <div className="auth-banner auth-banner--error" role="alert">
                <i
                  className="fa-solid fa-circle-exclamation"
                  aria-hidden="true"
                />
                <span>{error}</span>
              </div>
            )}

            <button
              type="button"
              className="auth-submit-btn"
              onClick={handleConfirmar}
              disabled={estado === "confirmando"}
            >
              {estado === "confirmando" ? (
                <>
                  <i
                    className="fa-solid fa-spinner fa-spin"
                    aria-hidden="true"
                  />
                  Cancelando...
                </>
              ) : (
                <>
                  <i className="fa-solid fa-bell-slash" aria-hidden="true" />
                  Cancelar recordatorios
                </>
              )}
            </button>
          </>
        )}

        {estado === "listo" && (
          <div
            className="auth-banner auth-banner--success"
            role="status"
            aria-live="polite"
          >
            <i className="fa-solid fa-circle-check" aria-hidden="true" />
            <span>Listo. Ya no recibirás recordatorios de tu carrito.</span>
          </div>
        )}
      </div>
    </AuthLayout>
  );
}
