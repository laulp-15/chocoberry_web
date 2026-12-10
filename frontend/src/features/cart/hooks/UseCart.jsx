
import {
  createContext,
  useContext,
  useState,
  useMemo,
  useCallback,
  useEffect,
  useRef,
} from "react";

import { useAuth } from "../../login/hooks/useAuth";

import {
  obtenerCarrito,
  guardarCarrito,
} from "../services/cartService";

import {
  MAX_CART_UNITS,
  normalizarCantidad,
  totalUnidades,
} from "../../../shared/utils/orderRules";

const CartContext = createContext(null);

const CART_STORAGE_KEY = "cb_cart_items";

// Obtiene una clave diferente para cada usuario.
function obtenerClaveCarrito(user) {
  return user?.id != null
    ? `${CART_STORAGE_KEY}_user_${user.id}`
    : CART_STORAGE_KEY;
}

// Lee el carrito guardado en el navegador.
function leerCarritoGuardado(storageKey) {
  try {
    const raw = localStorage.getItem(storageKey);

    if (!raw) return [];

    const parsed = JSON.parse(raw);

    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function esMismaLinea(a, b) {
  return (
    a.productId === b.productId &&
    a.quantity === b.quantity &&
    a.presentationId === b.presentationId &&
    a.colorId === b.colorId
  );
}

function combinarCarritos(carritoServidor = [], carritoInvitado = []) {
  const combinados = carritoServidor.map((item) => ({ ...item }));

  let total = totalUnidades(combinados);

  for (const item of carritoInvitado) {
    const disponibles = MAX_CART_UNITS - total;

    if (disponibles <= 0) break;

    const existente = combinados.find((linea) => esMismaLinea(linea, item));
    const unidades = Math.min(normalizarCantidad(item.units), disponibles);

    if (unidades <= 0) continue;

    if (existente) {
      existente.units = Number(existente.units) + unidades;
    } else {
      combinados.push({ ...item, units: unidades });
    }

    total += unidades;
  }

  return combinados;
}

export function CartProvider({ children }) {
  const { user, isInitializing } = useAuth();

  const storageKey = obtenerClaveCarrito(user);

  const [cartState, setCartState] = useState(() => ({
    storageKey,
    items: leerCarritoGuardado(storageKey),
  }));

  const [serverLoadState, setServerLoadState] = useState({
    storageKey: null,
    status: "idle",
    error: "",
  });

  const [serverSyncState, setServerSyncState] = useState({
    storageKey: null,
    status: "idle",
    error: "",
  });

  const hasSession = Boolean(user?.id) && !isInitializing;
  const effectiveLoadState = hasSession
    ? serverLoadState.storageKey === storageKey
      ? serverLoadState
      : { storageKey, status: "loading", error: "" }
    : { storageKey, status: "idle", error: "" };
  const effectiveSyncState = hasSession
    ? serverSyncState.storageKey === storageKey
      ? serverSyncState
      : { storageKey, status: "idle", error: "" }
    : { storageKey, status: "idle", error: "" };

  // Referencia a la cuenta actualmente activa.
  const activeStorageKeyRef = useRef(storageKey);
  useEffect(() => {
    activeStorageKeyRef.current = storageKey;
  }, [storageKey]);

  // Cola para mantener el orden de las solicitudes al servidor.
  const syncQueueRef = useRef(Promise.resolve());

  // Muestra los productos correspondientes al usuario actual.
  const items =
    cartState.storageKey === storageKey
      ? cartState.items
      : leerCarritoGuardado(storageKey);

  // Actualiza el carrito de la cuenta actual.
  const setItems = useCallback(
    (actualizar) => {
      setCartState((prev) => {
        const actuales =
          prev.storageKey === storageKey
            ? prev.items
            : leerCarritoGuardado(storageKey);

        const nuevos =
          typeof actualizar === "function"
            ? actualizar(actuales)
            : actualizar;

        return {
          storageKey,
          items: nuevos,
        };
      });
    },
    [storageKey]
  );

  // El carrito mostrado siempre corresponde a la cuenta activa (storageKey).

  // Guarda los cambios en el almacenamiento local.
  useEffect(() => {
    if (cartState.storageKey !== storageKey) return;

    try {
      localStorage.setItem(
        storageKey,
        JSON.stringify(cartState.items)
      );
    } catch {
      // El carrito permanece en memoria si localStorage falla.
    }
  }, [cartState, storageKey]);

  // Carga el carrito desde el backend al iniciar sesión.
  useEffect(() => {
    if (!user?.id || isInitializing) return;

    let activo = true;

    async function cargarCarrito() {
      try {
        const carritoServidor = await obtenerCarrito();

        if (!activo) return;

        const carritoInvitado = leerCarritoGuardado(CART_STORAGE_KEY);
        let carritoFinal = carritoServidor;

        if (carritoInvitado.length > 0) {
          carritoFinal = await guardarCarrito(
            combinarCarritos(carritoServidor, carritoInvitado)
          );

          if (!activo) return;

          localStorage.removeItem(CART_STORAGE_KEY);
        }

        setCartState({
          storageKey,
          items: carritoFinal,
        });

        setServerLoadState({
          storageKey,
          status: "loaded",
          error: "",
        });
      } catch (error) {
        if (!activo) return;

        setServerLoadState({
          storageKey,
          status: "error",
          error:
            error?.message ||
            "No se pudo cargar el carrito del servidor.",
        });
      }
    }

    cargarCarrito();

    return () => {
      activo = false;
    };
  }, [user?.id, isInitializing, storageKey]);

  // Sincroniza los cambios del carrito con el backend.
  useEffect(() => {
    // No sincronizar si no hay usuario autenticado.
    if (!user?.id || isInitializing) return;

    // Esperar a que termine la carga inicial del servidor.
    if (
      serverLoadState.storageKey !== storageKey ||
      serverLoadState.status !== "loaded"
    ) {
      return;
    }

    // Evitar enviar el carrito de otra cuenta.
    const itemsParaGuardar = items;

    // Esperar un poco para agrupar cambios rápidos.
    const timeout = setTimeout(() => {
      if (activeStorageKeyRef.current !== storageKey) return;

      setServerSyncState({
        storageKey,
        status: "syncing",
        error: "",
      });

      syncQueueRef.current = syncQueueRef.current
        .catch(() => undefined)
        .then(async () => {
          // Comprobar nuevamente que siga activa la misma cuenta.
          if (activeStorageKeyRef.current !== storageKey) return;

          await guardarCarrito(itemsParaGuardar);

          if (activeStorageKeyRef.current === storageKey) {
            setServerSyncState({
              storageKey,
              status: "synced",
              error: "",
            });
          }
        })
        .catch((error) => {
          if (activeStorageKeyRef.current !== storageKey) return;

          setServerSyncState({
            storageKey,
            status: "error",
            error:
              error?.message ||
              "No se pudo sincronizar el carrito.",
          });
        });
    }, 500);

    return () => clearTimeout(timeout);
  }, [
    items,
    user?.id,
    isInitializing,
    storageKey,
    serverLoadState.storageKey,
    serverLoadState.status,
  ]);

  // Agregar productos.
  const addItem = useCallback(
    (item) => {
      const remaining = MAX_CART_UNITS - totalUnidades(items);

      if (remaining <= 0) {
        return { merged: false, limitReached: true };
      }

      const requested = normalizarCantidad(item.units ?? 1);
      const unitsToAdd = Math.min(requested, remaining);

      const existing = items.find(
        (it) =>
          it.productId === item.productId &&
          it.quantity === item.quantity &&
          it.presentationId === item.presentationId &&
          it.colorId === item.colorId
      );

      if (existing) {
        setItems((prev) =>
          prev.map((it) =>
            it.cartItemId === existing.cartItemId
              ? { ...it, units: it.units + unitsToAdd }
              : it
          )
        );

        return {
          merged: true,
          addedUnits: unitsToAdd,
        };
      }

      const cartItemId = `${item.productId}-${Date.now()}-${Math.random()
        .toString(36)
        .slice(2, 7)}`;

      setItems((prev) => [
        ...prev,
        {
          cartItemId,
          letrasFresas: "",
          mensajeTarjeta: "",
          ...item,
          units: unitsToAdd,
        },
      ]);

      return {
        merged: false,
        addedUnits: unitsToAdd,
      };
    },
    [items, setItems]
  );

  // Eliminar productos.
  const removeItem = useCallback(
    (cartItemId) => {
      setItems((prev) =>
        prev.filter((it) => it.cartItemId !== cartItemId)
      );
    },
    [setItems]
  );

  // Vaciar carrito.
  const clearCart = useCallback(() => {
    setItems([]);
  }, [setItems]);

  // Actualizar unidades.
  const updateUnits = useCallback(
    (cartItemId, nextUnits) => {
      const unidades = normalizarCantidad(nextUnits);

      setItems((prev) =>
        prev.map((it) =>
          it.cartItemId === cartItemId
            ? { ...it, units: unidades }
            : it
        )
      );
    },
    [setItems]
  );

  // Actualizar personalización.
  const updateField = useCallback(
    (cartItemId, field, value) => {
      setItems((prev) =>
        prev.map((it) =>
          it.cartItemId === cartItemId
            ? { ...it, [field]: value }
            : it
        )
      );
    },
    [setItems]
  );

  const cartSyncError =
    effectiveLoadState.status === "error"
      ? effectiveLoadState.error
      : effectiveSyncState.error;

  const value = useMemo(
    () => ({
      items,
      addItem,
      removeItem,
      updateUnits,
      updateField,
      clearCart,

      isLoadingServerCart: effectiveLoadState.status === "loading",

      cartSyncStatus:
        effectiveLoadState.status === "loading"
          ? "loading"
          : effectiveSyncState.status,

      cartSyncError,
    }),
    [
      items,
      addItem,
      removeItem,
      updateUnits,
      updateField,
      clearCart,
      effectiveLoadState.status,
      effectiveSyncState.status,
      cartSyncError,
    ]
  );

  return (
    <CartContext.Provider value={value}>
      {children}
    </CartContext.Provider>
  );
}

// eslint-disable-next-line react-refresh/only-export-components
export function useCart() {
  const ctx = useContext(CartContext);

  if (!ctx) {
    throw new Error("useCart debe usarse dentro de <CartProvider>");
  }

  return ctx;
}
