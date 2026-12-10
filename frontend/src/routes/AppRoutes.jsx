// src/routes/AppRoutes.jsx
import { Routes, Route } from "react-router-dom";
import StoreLayout from "../shared/components/StoreLayout";
import ScrollToTopWrapper from "../shared/components/ScrollToTopWrapper";

import Home from "../features/home/pages/HomePage";
import ProductCatalog from "../features/catalog/pages/ProductCatalog";
import ProductDetail from "../features/catalog/pages/ProductDetail";
import CartPage from "../features/cart/pages/CartPage";
import CheckoutPage from "../features/cart/pages/CheckoutPage";
import ReviewsPage from "../features/reviews/pages/ReviewsPage";
import AboutPage from "../features/about/pages/AboutPage";

import LoginPage from "../features/login/pages/LoginPage";
import RegisterPage from "../features/login/pages/RegisterPage";
import ForgotPasswordPage from "../features/login/pages/ForgotPasswordPage";
import ResetPasswordPage from "../features/login/pages/ResetPasswordPage";
import UnsubscribePage from "../features/reminders/pages/UnsubscribePage";
import RequireAuth from "../shared/components/RequireAuth";
import { RequirePanelAccess } from "../shared/components/RequirePermission";

import AdminRoutes from "./AdminRoutes";
import ProfileRoutes from "./ProfileRoutes";

export default function AppRoutes() {
  return (
    <Routes>
      <Route element={<ScrollToTopWrapper />}>
        {/* TIENDA PÚBLICA + PERFIL (Navbar siempre, Footer condicional en StoreLayout) */}
        <Route element={<StoreLayout />}>
          <Route path="/" element={<Home />} />
          <Route path="/home" element={<Home />} />
          <Route path="/productos" element={<ProductCatalog />} />
          <Route path="/productos/:id" element={<ProductDetail />} />
          <Route path="/carrito" element={<CartPage />} />
          <Route
            path="/carrito/recordatorio"
            element={
              <RequireAuth>
                <CartPage />
              </RequireAuth>
            }
          />
          <Route
            path="/carrito/pago"
            element={
              <RequireAuth>
                <CheckoutPage />
              </RequireAuth>
            }
          />
          <Route path="/reseñas" element={<ReviewsPage />} />
          <Route path="/conocenos" element={<AboutPage />} />

          {/* Panel de cliente protegido */}
          <Route
            path="/users/*"
            element={
              <RequireAuth>
                <ProfileRoutes />
              </RequireAuth>
            }
          />
        </Route>

        {/* AUTENTICACIÓN Y ADMIN */}
        <Route path="/login" element={<LoginPage />} />
        <Route path="/registro" element={<RegisterPage />} />
        <Route path="/recuperar-contrasena" element={<ForgotPasswordPage />} />
        <Route path="/restablecer-contrasena" element={<ResetPasswordPage />} />
        <Route path="/establecer-contrasena" element={<ResetPasswordPage />} />
        <Route path="/recordatorios/baja" element={<UnsubscribePage />} />

        {/* Panel de administración: requiere al menos un módulo visible */}
        <Route
          path="/admin/*"
          element={
            <RequireAuth>
              <RequirePanelAccess>
                <AdminRoutes />
              </RequirePanelAccess>
            </RequireAuth>
          }
        />
      </Route>
    </Routes>
  );
}