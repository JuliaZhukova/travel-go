import React from "react";
import { Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { AnalyticsPage } from "./pages/AnalyticsPage";
import { CatalogPage } from "./pages/CatalogPage";
import { CheckoutPage } from "./pages/CheckoutPage";
import { CrmPage } from "./pages/CrmPage";
import { HomePage } from "./pages/HomePage";
import { HotToursPage } from "./pages/HotToursPage";
import { LoginPage } from "./pages/LoginPage";
import { BlogPage, ContactsPage, ServicesPage } from "./pages/StaticPages";
import { TourDetailPage } from "./pages/TourDetailPage";
import { useTravelStore } from "./store";

const RequireManager: React.FC<{ children: React.ReactElement }> = ({ children }) => {
  const managerUser = useTravelStore((s) => s.managerUser);
  return managerUser ? children : <Navigate to="/login" replace />;
};

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        <Route path="/" element={<HomePage />} />
        <Route path="/catalog" element={<CatalogPage />} />
        <Route path="/hot-tours" element={<HotToursPage />} />
        <Route path="/tours/:id" element={<TourDetailPage />} />
        <Route path="/checkout" element={<CheckoutPage />} />
        <Route path="/services" element={<ServicesPage />} />
        <Route path="/blog" element={<BlogPage />} />
        <Route path="/contacts" element={<ContactsPage />} />
        <Route path="/login" element={<LoginPage />} />
        <Route path="/crm" element={<RequireManager><CrmPage /></RequireManager>} />
        <Route path="/analytics" element={<RequireManager><AnalyticsPage /></RequireManager>} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Route>
    </Routes>
  );
}