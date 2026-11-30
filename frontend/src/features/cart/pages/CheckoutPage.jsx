// src/features/cart/pages/CheckoutPage.jsx
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { IconButton } from "@mui/material";
import { useAuth } from "../../login/hooks/useAuth";
import { useCart } from "../hooks/UseCart";
import useMunicipiosEntrega from "../hooks/useMunicipiosEntrega";
import useFormValidation from "../../../shared/hooks/useFormValidation";
import { validatePhone } from "../../login/utils/validators";
import {
  MAX_MENSAJE_TARJETA,
  contarCaracteresSinEspacios,
  excedeLimiteCarrito,
  fechaMaximaEntrega,
  fechaMinimaEntrega,
  mensajeCotizacion,
  mensajeFechaMaxima,
  mensajeFechaMinima,
  mensajeLimiteCarrito,
  mensajeRangoEntrega,
  requiereCotizacion,
} from "../../../shared/utils/orderRules";
import ShippingForm from "../components/ShippingForm";
import PaymentSection from "../components/PaymentSection";
import OrderSummary from "../components/OrderSummary";
import * as orderService from "../../orders/services/orderService";
import "./CheckoutPage.css";

const INITIAL_FORM = {
  fullName: "",
  address: "",
  municipio: "",
  recipientName: "",
  recipientPhone: "",
  instructions: "",
  deliveryDate: "",
  proofFile: null,
};

/** Precarga los datos del perfil sin sobrescribir lo que el usuario escriba. */
function initialFormForUser(user) {
  return {
    ...INITIAL_FORM,
    fullName: user?.fullName ?? "",
    address: user?.address ?? "",
    recipientName: user?.fullName ?? "",
    recipientPhone: user?.phone ?? "",
  };
}

/**
 * Reglas que el backend también valida. Se comprueban antes de subir el
 * comprobante para no dejar archivos huérfanos por un error de texto.
 */
function validarLineas(items) {
  if (excedeLimiteCarrito(items)) {
    return mensajeLimiteCarrito();
  }

  for (const item of items) {
    if (!item.presentationId || !item.colorId) {
      return `La configuración de "${item.name}" está incompleta. Vuelve a agregarla al carrito.`;
    }

    const maximo = Math.min(Number(item.quantity) || 0, 255);
    if (contarCaracteresSinEspacios(item.letrasFresas) > maximo) {
      return `Las letras para las fresas de "${item.name}" no pueden superar ${maximo} caracteres sin contar espacios (una letra por fresa).`;
    }

    if (
      contarCaracteresSinEspacios(item.mensajeTarjeta) > MAX_MENSAJE_TARJETA
    ) {
      return `El mensaje de la tarjeta de "${item.name}" no puede superar ${MAX_MENSAJE_TARJETA} caracteres sin contar espacios.`;
    }
  }

  return "";
}

export default function CheckoutPage() {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { items, clearCart } = useCart();
  const {
    municipios,
    loading: loadingMunicipios,
    error: municipiosError,
    reload: reloadMunicipios,
  } = useMunicipiosEntrega();

  const [submitting, setSubmitting] = useState(false);
  const [submitError, setSubmitError] = useState("");

  const pageRef = useRef(null);
  const submitErrorRef = useRef(null);

  const cotizacionRequerida = requiereCotizacion(items);
  const minDeliveryDate = fechaMinimaEntrega(items);
  const maxDeliveryDate = fechaMaximaEntrega();
  const deliveryHint = cotizacionRequerida
    ? mensajeCotizacion(items)
    : mensajeRangoEntrega(items, minDeliveryDate, maxDeliveryDate);

  const {
    values: form,
    errors,
    setField,
    handleBlur,
    validateAll,
  } = useFormValidation({
    initialValues: initialFormForUser(user),
    validators: {
      fullName: (v) => (v.fullName.trim() ? "" : "El nombre completo es obligatorio."),
      deliveryDate: (v) => {
        if (!v.deliveryDate) return "Selecciona la fecha de entrega.";
        if (v.deliveryDate < minDeliveryDate) {
          return mensajeFechaMinima(items, minDeliveryDate);
        }
        if (v.deliveryDate > maxDeliveryDate) {
          return mensajeFechaMaxima(maxDeliveryDate);
        }
        return "";
      },
      municipio: (v) => (v.municipio ? "" : "Selecciona el municipio de entrega."),
      address: (v) => (v.address.trim() ? "" : "Debe escribir una dirección para su entrega."),
      recipientName: (v) => (v.recipientName.trim() ? "" : "El nombre de quien recibe es obligatorio."),
      recipientPhone: (v) =>
        v.recipientPhone.trim() ? validatePhone(v.recipientPhone) : "El teléfono de quien recibe es obligatorio.",
      proofFile: (v) => (v.proofFile ? "" : "Debes adjuntar el comprobante de pago."),
    },
    immediate: ["deliveryDate", "municipio", "proofFile"],
  });

  const selectedMunicipio = municipios.find(
    (municipio) => String(municipio.id) === String(form.municipio)
  );
  const shippingCost = selectedMunicipio?.precioDomicilio ?? 0;

  const handleFieldChange = (field, value) => setField(field, value);

  // Desplaza la vista al primer campo con error y lo enfoca.
  const scrollToFirstError = () => {
    requestAnimationFrame(() => {
      requestAnimationFrame(() => {
        const container = pageRef.current;
        const firstError = container?.querySelector(".has-error, .form-error");
        if (!firstError) return;

        firstError.scrollIntoView({ behavior: "smooth", block: "center" });

        const focusable = firstError.matches(
          "input, textarea, select, button, [tabindex]"
        )
          ? firstError
          : firstError.querySelector(
              "input, textarea, select, button, [tabindex]"
            );
        focusable?.focus({ preventScroll: true });
      });
    });
  };

  // Los errores generales (sin campo asociado) llevan al banner superior.
  useEffect(() => {
    if (!submitError) return;
    submitErrorRef.current?.scrollIntoView({
      behavior: "smooth",
      block: "center",
    });
  }, [submitError]);

  const handleSubmit = async () => {
    if (submitting) return;

    setSubmitError("");
    if (cotizacionRequerida) {
      setSubmitError(mensajeCotizacion(items));
      return;
    }
    if (!validateAll()) {
      scrollToFirstError();
      return;
    }

    const errorLineas = validarLineas(items);
    if (errorLineas) {
      setSubmitError(errorLineas);
      return;
    }

    if (!selectedMunicipio) {
      setSubmitError("Selecciona un municipio de entrega válido.");
      return;
    }

    const datos = new FormData();
    datos.append("comprobante", form.proofFile);
    datos.append("fechaEntrega", form.deliveryDate);
    datos.append("direccion", form.address.trim());
    datos.append("idMunicipio", String(form.municipio));
    datos.append("nombreReceptor", form.recipientName.trim());
    datos.append("telefonoReceptor", form.recipientPhone.trim());

    if (form.instructions.trim()) {
      datos.append("instruccionesEntrega", form.instructions.trim());
    }

    datos.append(
      "lineas",
      JSON.stringify(
        items.map((item) => ({
          idProducto: item.productId,
          idPresentacion: item.presentationId,
          cantidadProductos: item.units,
          idColorGlaseado: item.colorId,
          ...(String(item.letrasFresas ?? "").trim()
            ? { letrasFresas: item.letrasFresas.trim() }
            : {}),
          ...(String(item.mensajeTarjeta ?? "").trim()
            ? { mensajeTarjeta: item.mensajeTarjeta.trim() }
            : {}),
        }))
      )
    );

    setSubmitting(true);
    try {
      const pedido = await orderService.crear(datos);
      clearCart();
      navigate("/users/orders", { state: { pedidoCreado: pedido.id } });
    } catch (err) {
      setSubmitError(
        err?.serverMessage ||
          err?.message ||
          "No se pudo crear el pedido. Inténtalo de nuevo."
      );
    } finally {
      setSubmitting(false);
    }
  };

  if (items.length === 0) {
    return (
      <div className="checkout-page">
        <div className="container checkout-wrap">
          <p>Tu carrito está vacío.</p>
          <button type="button" className="checkout-empty-link" onClick={() => navigate("/productos")}>
            Ver catálogo
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="checkout-page">
      <div className="container checkout-wrap" ref={pageRef}>
        <header className="checkout-header">
          <div className="checkout-heading-row">
            <IconButton
              className="checkout-back"
              disableRipple
              aria-label="Volver al carrito"
              onClick={() => navigate("/carrito")}
            >
              <i className="fa-solid fa-arrow-left-long" />
            </IconButton>

            <h1 className="checkout-title">Finalizar Pedido</h1>
          </div>
          <span className="checkout-title-line" aria-hidden="true" />
        </header>

        {submitError && (
          <div className="checkout-error" role="alert" ref={submitErrorRef}>
            <i className="fa-solid fa-circle-exclamation" />
            <span>{submitError}</span>
          </div>
        )}

        {municipiosError && (
          <div className="checkout-error" role="alert">
            <i className="fa-solid fa-triangle-exclamation" />
            <span>{municipiosError}</span>
            <button type="button" className="checkout-retry" onClick={reloadMunicipios}>
              Reintentar
            </button>
          </div>
        )}

        <div className="row">
          <div className="col-12 col-lg-7">
            <ShippingForm
              values={form}
              onChange={handleFieldChange}
              onBlurField={handleBlur}
              municipios={municipios}
              municipiosLoading={loadingMunicipios}
              minDeliveryDate={minDeliveryDate}
              maxDeliveryDate={maxDeliveryDate}
              deliveryHint={deliveryHint}
              fullNameError={errors.fullName}
              deliveryDateError={errors.deliveryDate}
              municipioError={errors.municipio}
              addressError={errors.address}
              recipientNameError={errors.recipientName}
              recipientPhoneError={errors.recipientPhone}
            />
            <PaymentSection
              proofFile={form.proofFile}
              onProofFileChange={(file) => setField("proofFile", file)}
              proofFileError={errors.proofFile}
            />
          </div>
          <div className="col-12 col-lg-5">
            <OrderSummary
              items={items}
              shippingCost={shippingCost}
              onSubmit={handleSubmit}
              submitting={submitting || loadingMunicipios}
            />
          </div>
        </div>
      </div>
    </div>
  );
}