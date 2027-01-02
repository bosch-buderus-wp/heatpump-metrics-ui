import { Navigate, Route, Routes, useLocation } from "react-router-dom";
import { ModelFamilyProvider, useModelFamily } from "./hooks/useModelFamily";
import { familyPath } from "./lib/modelFamilies";
import "./i18n";
import { Layout } from "./components/common/layout";
import AuthCallback from "./pages/AuthCallback";
import AzEnergyEvaluation from "./pages/AzEnergyEvaluation";
import AzTempEvaluation from "./pages/AzTempEvaluation";
import BuildingComparison from "./pages/BuildingComparison";
import Daily from "./pages/Daily";
import HeatingCurve from "./pages/HeatingCurve";
import HeatingElectricity from "./pages/HeatingElectricity";
import HeatingLoad from "./pages/HeatingLoad";
import Home from "./pages/Home";
import Login from "./pages/Login";
import Monthly from "./pages/Monthly";
import MyAccount from "./pages/MyAccount";
import MyMeasurements from "./pages/MyMeasurements";
import Privacy from "./pages/Privacy";
import Systems from "./pages/Systems";
import Terms from "./pages/Terms";
import Yearly from "./pages/Yearly";

export default function App() {
  return (
    <ModelFamilyProvider>
      <FamilyApp />
    </ModelFamilyProvider>
  );
}

function FamilyApp() {
  const { family } = useModelFamily();
  const { key: locationKey } = useLocation();
  return (
    <Layout>
      {/* A new family must not retain local chart selections or comparison filters. */}
      <Routes key={family}>
        <Route path="/" element={<Home />} />
        <Route path="/building-comparison" element={<BuildingComparison />} />
        <Route path="/yearly" element={<Yearly />} />
        <Route path="/monthly" element={<Monthly />} />
        <Route path="/daily" element={<Daily />} />
        <Route path="/systems" element={<Systems />} />
        <Route path="/az-temp-evaluation" element={<AzTempEvaluation />} />
        <Route path="/heating-electricity" element={<HeatingElectricity />} />
        <Route path="/az-energy-evaluation" element={<AzEnergyEvaluation />} />
        <Route path="/heating-curve" element={<HeatingCurve />} />
        <Route path="/heating-load" element={<HeatingLoad />} />
        <Route path="/login" element={<Login />} />
        <Route path="/my-measurements" element={<MyMeasurements />} />
        <Route path="/my-account" element={<MyAccount />} />
        <Route path="/auth/callback" element={<AuthCallback />} />
        <Route path="/terms" element={<Terms />} />
        <Route path="/privacy" element={<Privacy />} />
        {/* Remount the redirect when family normalization replaces the current location. */}
        <Route
          path="*"
          element={<Navigate key={locationKey} to={familyPath("/", family)} replace />}
        />
      </Routes>
    </Layout>
  );
}
