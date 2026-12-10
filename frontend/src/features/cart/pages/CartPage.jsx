// src/features/cart/pages/CartPage.jsx
import { useState, useEffect } from "react";
import { useNavigate, useLocation } from "react-router-dom";
import { useAuth } from "../../login/hooks/useAuth";
import { useCart } from "../hooks/UseCart";
import CartItemCard from "../components/CartItemCard";
import CartSummary from "../components/CartSummary";
import CartNotification from "../components/CartNotification";
import ConfirmModal from "../../../shared/components/ConfirmModal";
import {
  MAX_CART_UNITS,
  excedeLimiteCarrito,
  totalUnidades,
} from "../../../shared/utils/orderRules";
import "./CartPage.css";

export default function CartPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { user } = useAuth();
  const {
    items,
    removeItem,
    updateUnits,
    updateField,
    clearCart,
    isLoadingServerCart,
    cartSyncError,
  } = useCart();
  const [clearModalOpen, setClearModalOpen] = useState(false);
  const [loginAlertOpen, setLoginAlertOpen] = useState(false);
  const [dismissedSyncError, setDismissedSyncError] = useState("");
  const [mergedNotificationOpen, setMergedNotificationOpen] = useState(
    () => Boolean(location.state?.merged)
  );

  const syncErrorOpen = Boolean(cartSyncError) && dismissedSyncError !== cartSyncError;

  useEffect(() => {
    if (!location.state?.merged) return;
    navigate(location.pathname, { replace: true, state: {} });
  }, [location.state, location.pathname, navigate]);

  // Sin sesión: se muestra el aviso y se redirige al login, recordando que
  // debe volver al checkout para conservar los productos del carrito.
  useEffect(() => {
    if (!loginAlertOpen) return undefined;

    const timer = setTimeout(() => {
      navigate("/login", {
        state: { from: "/carrito/pago" },
        replace: true,
      });
    }, 2500);

    return () => clearTimeout(timer);
  }, [loginAlertOpen, navigate]);

  const handleCheckout = () => {
    if (excedeLimiteCarrito(items)) return;
    if (!user) {
      setLoginAlertOpen(true);
      return;
    }
    navigate("/carrito/pago");
  };

  const puedeAumentar = totalUnidades(items) < MAX_CART_UNITS;

  const handleConfirmClear = () => {
    clearCart();
    setClearModalOpen(false);
  };

  const cantidadProductos = items.length;

  return (
    <div className="cart-page">
      <div className="container cart-wrap">
        {cantidadProductos > 0 && (
          <header className="cart-header">
            <div className="cart-heading-row">
              <span className="cart-icon" aria-hidden="true">
                <i className="fa-solid fa-cart-shopping" />
              </span>
              <h1 className="cart-title">Tu Carrito</h1>
            </div>
            <span className="cart-title-line" aria-hidden="true" />
          </header>
        )}

        {isLoadingServerCart ? (
          <div className="cart-empty" role="status" aria-live="polite">
            <i className="fa-solid fa-spinner fa-spin" />
            <h2>Cargando tu carrito</h2>
            <p>Estamos recuperando tus productos guardados.</p>
          </div>
        ) : cantidadProductos === 0 ? (
          <div className="cart-empty">
            <i className="fa-solid fa-cart-plus" />

            <h2>Tu carrito está vacío</h2>

            <p>
              Aún no has agregado productos a tu carrito.
              Explora nuestro catálogo y encuentra algo delicioso.
            </p>

            <button
              type="button"
              className="cart-empty-link"
              onClick={() => navigate("/productos")}
            >
              Ver catálogo
            </button>
          </div>
        ) : (
          <div className="row">
            <div className="col-12 col-lg-8">
              <div className="cart-reminder" role="note">
                <i
                  className="fa-solid fa-circle-exclamation cart-reminder-icon"
                  aria-hidden="true"
                />
                <p className="cart-reminder-text">
                  <strong>¡Recuerda!</strong> Si no personalizas las letras de
                  tus fresas, recibirás el diseño original de la imagen de
                  referencia.
                </p>
              </div>

              {items.map((item) => (
                <CartItemCard
                  key={item.cartItemId}
                  item={item}
                  onUnitsChange={updateUnits}
                  onFieldChange={updateField}
                  onRemove={removeItem}
                  canIncrease={puedeAumentar}
                />
              ))}
            </div>
            <div className="col-12 col-lg-4">
              <CartSummary items={items} onCheckout={handleCheckout} />

              <div className="cart-side-actions">
                <button
                  type="button"
                  className="btn-back-catalog"
                  onClick={() => navigate("/productos")}
                >
                  <i className="fa-solid fa-arrow-left-long" />
                  Volver al catálogo
                </button>
                <button
                  type="button"
                  className="btn-clear-cart"
                  onClick={() => setClearModalOpen(true)}
                >
                  <i className="fa-solid fa-trash" />
                  Vaciar carrito
                </button>
              </div>
            </div>
          </div>
        )}
      </div>

      <ConfirmModal
        open={clearModalOpen}
        onClose={() => setClearModalOpen(false)}
        onConfirm={handleConfirmClear}
        variant="warning"
        title="Vaciar carrito"
        description="Vas a eliminar todos los productos de tu carrito. Esta acción no se puede deshacer."
        confirmLabel="Sí, vaciar"
      />

      <CartNotification
        open={mergedNotificationOpen}
        onClose={() => setMergedNotificationOpen(false)}
        message="El producto ya estaba en el carrito. Se ha añadido una cantidad más."
      />

      <CartNotification
        open={loginAlertOpen}
        onClose={() => setLoginAlertOpen(false)}
        variant="warning"
        message="Debes iniciar sesión o registrarte para continuar con tu pedido. Redirigiendo..."
      />

      <CartNotification
        open={syncErrorOpen}
        onClose={() => setDismissedSyncError(cartSyncError)}
        variant="warning"
        message={cartSyncError || "No se pudo sincronizar tu carrito. Inténtalo de nuevo."}
      />
    </div>
  );
}