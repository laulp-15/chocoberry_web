// ============================================================
// src/features/login/pages/RegisterPage.jsx
// ============================================================

import { useState } from "react";
import { Link, useNavigate } from "react-router-dom";

import AuthLayout from "../components/AuthLayout";
import AuthInput from "../components/AuthInput";
// import GoogleButton from "../components/GoogleButton"; // Oculto temporalmente (SSO no conectado). Descomentar para reactivar.
import MoltenMetal from "../components/MoltenMetal";

import { useAuth } from "../hooks/useAuth";

import {
  validateEmail,
  validatePassword,
  validateConfirmPassword,
  validateTermsAccepted,
  validatePhone,
  validateDocType,
  validateIdNumber,
  validateNombres,
  validateApellidos,
  validateAddress,
} from "../utils/validators";

import { DOC_TYPE_OPTIONS } from "../../../shared/utils/documentTypes";
import { POLICY_DOCS } from "../../../shared/utils/policyDocs";

const REGISTER_DOC_TYPE_OPTIONS = DOC_TYPE_OPTIONS.filter((o) => o.value !== "TI");
const TERMS_DOCUMENT = POLICY_DOCS.find((doc) => doc.id === "politica");
const PRIVACY_DOCUMENT = POLICY_DOCS.find((doc) => doc.id === "aviso");


// ============================================================
// VALIDACIÓN DEL TELÉFONO
// Se delega en la validación compartida (utils/validators): solo números
// (se toleran espacios y guiones) y exactamente 10 dígitos.
// ============================================================

function validateRegisterPhone(phone) {
  if (!phone?.trim()) return "El número de teléfono es obligatorio.";
  return validatePhone(phone);
}


// ============================================================
// REQUISITOS DE CONTRASEÑA
// ============================================================

function getPasswordRequirements(password) {
  return [
    {
      key: "length",
      label: "Mínimo 8 caracteres",
      valid: password.length >= 8,
    },
    {
      key: "uppercase",
      label: "Una mayúscula",
      valid: /[A-Z]/.test(password),
    },
    {
      key: "number",
      label: "Un número",
      valid: /\d/.test(password),
    },
    {
      key: "special",
      label: "Un carácter especial",
      valid: /[^A-Za-z0-9]/.test(password),
    },
  ];
}


// ============================================================
// PÁGINA DE REGISTRO
// ============================================================

export default function RegisterPage() {
  const { register } = useAuth();
  const navigate = useNavigate();

  // ============================================================
  // ESTADO DEL FORMULARIO
  // ============================================================

  const [form, setForm] = useState({
    docType: "",
    idNumber: "",
    nombres: "",
    apellidos: "",
    address: "",
    email: "",
    phone: "",
    password: "",
    confirmPassword: "",
    acceptTerms: false,
    acceptReminders: false,
  });

  // ============================================================
  // ESTADO DE ERRORES
  // ============================================================

  const [errors, setErrors] = useState({});
  const [serverError, setServerError] = useState("");
  const [loading, setLoading] = useState(false);

  // ============================================================
  // NORMALIZAR EMAIL
  // ============================================================

  function normalizeEmail(value) {
    return value.trim().toLowerCase();
  }

  // ============================================================
  // ACTUALIZAR CAMPO
  // ============================================================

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

  // ============================================================
  // VALIDAR CAMPO INDIVIDUAL
  // ============================================================

  function validateField(field, values = form) {
    switch (field) {
      case "docType":
        return validateDocType(values.docType);

      case "idNumber":
        return validateIdNumber(values.idNumber);

      case "nombres":
        return validateNombres(values.nombres);

      case "apellidos":
        return validateApellidos(values.apellidos);

      case "address":
        return validateAddress(values.address);

      case "phone":
        return validateRegisterPhone(values.phone);

      case "email":
        return validateEmail(normalizeEmail(values.email));

      case "password":
        return validatePassword(values.password);

      case "confirmPassword":
        return validateConfirmPassword(
          values.password,
          values.confirmPassword
        );

      case "acceptTerms":
        return validateTermsAccepted(values.acceptTerms);

      default:
        return "";
    }
  }

  // ============================================================
  // BLUR
  // ============================================================

  function handleBlur(field) {
    const error = validateField(field);

    setErrors((current) => ({
      ...current,
      [field]: error,
    }));
  }

  // ============================================================
  // CAMBIO DE CONTRASEÑA
  // ============================================================

  function handlePasswordChange(value) {
    setForm((current) => ({
      ...current,
      password: value,
    }));

    setErrors((current) => ({
      ...current,
      password: "",
      confirmPassword: current.confirmPassword
        ? validateConfirmPassword(value, current.confirmPassword)
        : "",
    }));

    setServerError("");
  }

  // ============================================================
  // TÉRMINOS
  // ============================================================

  function handleTermsChange(checked) {
    updateField("acceptTerms", checked);

    setErrors((current) => ({
      ...current,
      acceptTerms: validateTermsAccepted(checked),
    }));
  }

  // ============================================================
  // VALIDAR TODO
  // ============================================================

  function validateAll() {
    const values = {
      ...form,
      email: normalizeEmail(form.email),
    };

    const nextErrors = {
      docType: validateDocType(values.docType),
      idNumber: validateIdNumber(values.idNumber),
      nombres: validateNombres(values.nombres),
      apellidos: validateApellidos(values.apellidos),
      address: validateAddress(values.address),
      email: validateEmail(values.email),
      phone: validateRegisterPhone(values.phone),
      password: validatePassword(values.password),
      confirmPassword: validateConfirmPassword(
        values.password,
        values.confirmPassword
      ),
      acceptTerms: validateTermsAccepted(values.acceptTerms),
    };

    setErrors(nextErrors);

    return Object.values(nextErrors).every((error) => !error);
  }

  // ============================================================
  // SUBMIT
  // ============================================================

  async function handleSubmit(event) {
    event.preventDefault();

    if (loading) {
      return;
    }

    setServerError("");

    if (!validateAll()) {
      return;
    }

    const normalizedForm = {
      ...form,
      idNumber: form.idNumber.trim(),
      nombres: form.nombres.trim(),
      apellidos: form.apellidos.trim(),
      email: normalizeEmail(form.email),
      phone: form.phone.trim(),
      address: form.address.trim(),
    };

    setLoading(true);

    try {
      await register(normalizedForm);

      navigate("/login", {
        replace: true,
        state: {
          registered: true,
        },
      });
    } catch (error) {
      if (error?.code === "EMAIL_TAKEN") {
        setErrors((current) => ({
          ...current,
          email:
            error.message ||
            "Este correo electrónico ya está registrado.",
        }));
      } else if (error?.code === "DOCUMENT_TAKEN") {
        setErrors((current) => ({
          ...current,
          idNumber:
            error.message ||
            "Este número de identificación ya está registrado.",
        }));
      } else {
        setServerError(
          error?.message ||
          "No fue posible crear la cuenta. Inténtalo nuevamente."
        );
      }
    } finally {
      setLoading(false);
    }
  }

  const isDisabled = loading;

  // Requisitos dinámicos en tiempo real (se obtiene solo el primero pendiente o el estado completo)
  const passwordRequirements = getPasswordRequirements(form.password);
  const currentReq = passwordRequirements.find((req) => !req.valid);
  const allValid = passwordRequirements.every((req) => req.valid);

  return (
    <AuthLayout
      noNavbar
      variant="split"
      wide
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
      visualTitle="Crea momentos dulces."
        title="¡Regístrate!"
        subtitle="Completa tus datos para comenzar"
        footer={
          <>
            ¿Ya tienes una cuenta? <Link to="/login">Ingresar</Link>
          </>
        }
      >
        <form
          className="auth-panel-body auth-register-form"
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
              <span>{serverError}</span>
            </div>
          )}

          {/* TIPO Y NÚMERO DE IDENTIFICACIÓN */}
          <div className="auth-register-field">
            <AuthInput
              label="Tipo de identificación"
              name="docType"
              icon="id-card"
              placeholder="Selecciona el tipo"
              options={REGISTER_DOC_TYPE_OPTIONS}
              value={form.docType}
              onChange={(value) => updateField("docType", value)}
              onBlur={() => handleBlur("docType")}
              error={errors.docType}
              disabled={isDisabled}
              required
            />
          </div>

          <div className="auth-register-field">
            <AuthInput
              label="Número de identificación"
              name="idNumber"
              icon="hashtag"
              placeholder="Ej. 1023456789"
              value={form.idNumber}
              onChange={(value) => updateField("idNumber", value)}
              onBlur={() => handleBlur("idNumber")}
              error={errors.idNumber}
              autoComplete="off"
              disabled={isDisabled}
              required
            />
          </div>

          {/* NOMBRES Y APELLIDOS */}
          <div className="auth-register-field">
            <AuthInput
              label="Nombres"
              name="nombres"
              icon="user"
              placeholder="Ej. Isabella"
              value={form.nombres}
              onChange={(value) => updateField("nombres", value)}
              onBlur={() => handleBlur("nombres")}
              error={errors.nombres}
              autoComplete="given-name"
              disabled={isDisabled}
              required
            />
          </div>

          <div className="auth-register-field">
            <AuthInput
              label="Apellidos"
              name="apellidos"
              icon="user"
              placeholder="Ej. López"
              value={form.apellidos}
              onChange={(value) => updateField("apellidos", value)}
              onBlur={() => handleBlur("apellidos")}
              error={errors.apellidos}
              autoComplete="family-name"
              disabled={isDisabled}
              required
            />
          </div>

          {/* DIRECCIÓN */}
          <div className="auth-register-field">
            <AuthInput
              label="Dirección de entrega"
              name="address"
              icon="location-dot"
              placeholder="Ej. Calle 13 #45 - 67"
              value={form.address}
              onChange={(value) => updateField("address", value)}
              onBlur={() => handleBlur("address")}
              error={errors.address}
              autoComplete="street-address"
              disabled={isDisabled}
              required
            />
          </div>

          {/* CORREO ELECTRÓNICO Y TELÉFONO */}
          <div className="auth-register-field">
            <AuthInput
              label="Correo electrónico"
              type="email"
              name="email"
              icon="envelope"
              placeholder="Ej. isabella@email.com"
              value={form.email}
              onChange={(value) => updateField("email", value)}
              onBlur={() => handleBlur("email")}
              error={errors.email}
              autoComplete="email"
              disabled={isDisabled}
              required
            />
          </div>

          <div className="auth-register-field">
            <AuthInput
              label="Número de teléfono"
              type="tel"
              name="phone"
              icon="phone"
              placeholder="Ej. 300 123 4567"
              value={form.phone}
              onChange={(value) => updateField("phone", value)}
              onBlur={() => handleBlur("phone")}
              error={errors.phone}
              autoComplete="tel"
              disabled={isDisabled}
              required
            />
          </div>

          {/* CONTRASEÑA */}
          <div className="auth-register-field">
            <AuthInput
              label="Contraseña"
              type="password"
              name="password"
              icon="lock"
              placeholder="Crea una contraseña"
              value={form.password}
              onChange={handlePasswordChange}
              onBlur={() => handleBlur("password")}
              error={errors.password}
              autoComplete="new-password"
              disabled={isDisabled}
              required
            />

            {form.password && (
              <div className="auth-password-requirements">
                {allValid ? (
                  <span className="auth-password-requirement is-valid">
                    <i className="fa-solid fa-circle-check" aria-hidden="true" />
                    Contraseña segura
                  </span>
                ) : (
                  currentReq && (
                    <span className="auth-password-requirement is-invalid">
                      <i className="fa-solid fa-circle-xmark" aria-hidden="true" />
                      Falta: {currentReq.label}
                    </span>
                  )
                )}
              </div>
            )}
          </div>

          {/* CONFIRMAR CONTRASEÑA */}
          <div className="auth-register-field">
            <AuthInput
              label="Confirmar contraseña"
              type="password"
              name="confirmPassword"
              icon="lock"
              placeholder="Confirma tu contraseña"
              value={form.confirmPassword}
              onChange={(value) => updateField("confirmPassword", value)}
              onBlur={() => handleBlur("confirmPassword")}
              error={errors.confirmPassword}
              autoComplete="new-password"
              disabled={isDisabled}
              required
            />
          </div>

          {/* TÉRMINOS Y CONDICIONES */}
          <div className="auth-terms-group">
            <label className="auth-checkbox-row">
              <input
                type="checkbox"
                checked={form.acceptTerms}
                onChange={(e) => handleTermsChange(e.target.checked)}
                disabled={isDisabled}
              />
              <span>
                Acepto los{" "}
                <a
                  href={TERMS_DOCUMENT.href}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Términos y Condiciones
                </a>{" "}
                y la{" "}
                <a
                  href={PRIVACY_DOCUMENT.href}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  Política de Privacidad
                </a>
                .
              </span>
            </label>
            {errors.acceptTerms && (
              <div
                className="auth-password-requirement is-invalid"
                style={{ marginTop: "2px" }}
              >
                <i className="fa-solid fa-circle-xmark" aria-hidden="true" />
                {errors.acceptTerms}
              </div>
            )}
          </div>

          {/* RECORDATORIOS (opcional) */}
          <div className="auth-terms-group">
            <label className="auth-checkbox-row">
              <input
                type="checkbox"
                checked={form.acceptReminders}
                onChange={(e) =>
                  updateField("acceptReminders", e.target.checked)
                }
                disabled={isDisabled}
              />
              <span>
                Quiero recibir recordatorios por correo si dejo productos en mi
                carrito. Podré cancelarlos en cualquier momento.
              </span>
            </label>
          </div>

          {/* BOTÓN DE REGISTRO */}
          <button
            type="submit"
            className="auth-submit-btn"
            disabled={isDisabled}
          >

            <>
              <i className="fa-solid fa-user-plus" aria-hidden="true" />
              Registrarse
            </>

          </button>

          {/* Botón de Google oculto temporalmente (SSO no conectado). Descomentar para reactivar.
          <div className="auth-divider">
            <span>o continúa con</span>
          </div>

          <div className="auth-register-google">
            <GoogleButton disabled={isDisabled} />
          </div>
          */}
        </form>
      </AuthLayout>
  );
}