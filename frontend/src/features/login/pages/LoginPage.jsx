// src/features/login/pages/LoginPage.jsx

import { useEffect, useState } from "react";

import {
  Link,
  useLocation,
  useNavigate,
} from "react-router-dom";

import AuthLayout from "../components/AuthLayout";
import AuthInput from "../components/AuthInput";
// import GoogleButton from "../components/GoogleButton"; // Oculto temporalmente (SSO no conectado). Descomentar para reactivar.
import MoltenMetal from "../components/MoltenMetal";
import {
  canEnterPanel,
  firstAllowedAdminPath,
  isAllowedAdminPath,
} from "../../../shared/permissions/panelPermissions";

import { useAuth } from "../hooks/useAuth";

import {
  validateEmail,
  validateLoginPassword,
} from "../utils/validators";

export default function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [form, setForm] = useState({
    email: "",
    password: "",
    remember: false,
  });

  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [loading, setLoading] = useState(false);
  const [lockSeconds, setLockSeconds] = useState(0);

  useEffect(() => {
    if (lockSeconds <= 0) {
      return undefined;
    }

    const timer = setTimeout(() => {
      setLockSeconds((current) =>
        current <= 1 ? 0 : current - 1
      );
    }, 1000);

    return () => clearTimeout(timer);
  }, [lockSeconds]);

  function updateField(field, value) {
    setForm((current) => ({
      ...current,
      [field]: value,
    }));

    setErrors((current) => ({
      ...current,
      [field]: "",
    }));

    setServerError("");
  }

  function normalizeEmail(value) {
    return value.trim().toLowerCase();
  }

  function validateField(field, values = form) {
    switch (field) {
      case "email":
        return validateEmail(
          normalizeEmail(values.email)
        );

      case "password":
        return validateLoginPassword(
          values.password
        );

      default:
        return "";
    }
  }

  function handleBlur(field) {
    const error = validateField(field);

    setErrors((current) => ({
      ...current,
      [field]: error,
    }));
  }

  function validateAll() {
    const normalizedEmail = normalizeEmail(
      form.email
    );

    const nextErrors = {
      email: validateEmail(normalizedEmail),
      password: validateLoginPassword(
        form.password
      ),
    };

    setErrors(nextErrors);

    return Object.values(nextErrors).every(
      (error) => !error
    );
  }

  async function handleSubmit(event) {
    event.preventDefault();

    if (loading || lockSeconds > 0) {
      return;
    }

    setServerError("");

    if (!validateAll()) {
      return;
    }

    const email = normalizeEmail(form.email);

    setLoading(true);

    try {
      const sessionUser = await login({
        email,
        password: form.password,
        remember: form.remember,
      });

      const userRole = sessionUser?.role || sessionUser?.rol || sessionUser?.tipo;
      const from = location.state?.from;
      const panelPath = canEnterPanel(
        sessionUser?.permissions,
        sessionUser?.role,
        sessionUser?.roleId
      )
        ? firstAllowedAdminPath(sessionUser?.permissions)
        : null;

      let redirectTo;

      if (panelPath) {
        // El destino administrativo manda sobre un "from" viejo (por ejemplo,
        // /users/orders cuando el usuario era cliente).
        redirectTo = isAllowedAdminPath(from, sessionUser?.permissions)
          ? from
          : panelPath;
      } else {
        redirectTo = from || defaultRouteForRole(userRole);
      }

      navigate(redirectTo, {
        replace: true,
      });
    } catch (error) {
      if (error?.code === "LOCKED") {
        const seconds =
          Number(error?.secondsLeft) || 0;

        setLockSeconds(seconds);

        setServerError(
          error?.message ||
            "Has alcanzado el límite de intentos. Inténtalo nuevamente más tarde."
        );
      } else {
        setServerError(
          error?.message ||
            "No fue posible iniciar sesión. Verifica tus datos e inténtalo nuevamente."
        );
      }
    } finally {
      setLoading(false);
    }
  }

  const isLocked = lockSeconds > 0;
  const isDisabled = loading || isLocked;

  return (
    <AuthLayout
      noNavbar
      backTo="/"
      variant="split"
      visualEffect={
        <MoltenMetal
          colors={["#471C26", "#E63946", "#FAD2E1"]}
          coreColor="#FFF7FA"
          backgroundColor="#471C26"
          brightness={1.3}
          haze={0.75}
          speed={0.35}
          dpr={1.5}
        />
      }
      title="¡Bienvenido!"
      subtitle="Inicia sesión para continuar"
        footer={
          <>
            ¿No tienes cuenta?{" "}
            <Link to="/registro">
              Regístrate
            </Link>
          </>
        }
      >
        <form
          className="auth-panel-body"
          onSubmit={handleSubmit}
          noValidate
          aria-busy={loading}
        >
          {serverError && (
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
                {serverError}
                {isLocked && (
                  <>
                    {" "}
                    <strong>
                      ({lockSeconds}s)
                    </strong>
                  </>
                )}
              </span>
            </div>
          )}

          <AuthInput
            label="Correo electrónico"
            name="email"
            type="email"
            icon="envelope"
            placeholder="tu correo@email.com"
            value={form.email}
            onChange={(value) =>
              updateField("email", value)
            }
            onBlur={() =>
              handleBlur("email")
            }
            error={errors.email}
            autoComplete="email"
            disabled={isDisabled}
            required
          />

          <AuthInput
            label="Contraseña"
            name="password"
            type="password"
            icon="lock"
            placeholder="••••••••"
            value={form.password}
            onChange={(value) =>
              updateField("password", value)
            }
            onBlur={() =>
              handleBlur("password")
            }
            error={errors.password}
            autoComplete="current-password"
            disabled={isDisabled}
            required
          />

          <div className="auth-remember-row">
            <label htmlFor="remember-session">
              <input
                id="remember-session"
                name="remember"
                type="checkbox"
                checked={form.remember}
                onChange={(event) =>
                  updateField(
                    "remember",
                    event.target.checked
                  )
                }
                disabled={isDisabled}
              />
              <span>Recordarme</span>
            </label>

            <Link
              to="/recuperar-contrasena"
              className="auth-inline-link"
            >
              ¿Olvidaste tu contraseña?
            </Link>
          </div>

          <button
            type="submit"
            className="auth-submit-btn"
            disabled={isDisabled}
            aria-disabled={isDisabled}
          >
            {loading ? (
              <>
                <i
                  className="fa-solid fa-spinner fa-spin"
                  aria-hidden="true"
                />
                Ingresando...
              </>
            ) : isLocked ? (
              <>
                <i
                  className="fa-solid fa-lock"
                  aria-hidden="true"
                />
                Bloqueado ({lockSeconds}s)
              </>
            ) : (
              <>
                <i
                  className="fa-solid fa-right-to-bracket"
                  aria-hidden="true"
                />
                Ingresar
              </>
            )}
          </button>

          {/* Botón de Google oculto temporalmente (SSO no conectado). Descomentar para reactivar.
          <div
            className="auth-divider"
            role="separator"
            aria-label="O continúa con"
          >
            <span>o continúa con</span>
          </div>

          <GoogleButton />
          */}
        </form>
      </AuthLayout>
  );
}

/**
 * Ruta inicial de respaldo cuando el rol es Cliente o no tiene módulos de
 * panel. Los roles con panel usan firstAllowedAdminPath.
 */
function defaultRouteForRole(role) {
  const normalizedRole = role ? String(role).trim().toLowerCase() : "";

  if (normalizedRole === "administrador" || normalizedRole === "admin") {
    return "/productos";
  }

  if (normalizedRole === "repartidor" || normalizedRole === "delivery") {
    return "/users/orders";
  }

  return "/users/orders";
}