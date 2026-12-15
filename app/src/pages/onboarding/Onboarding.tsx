
import { Routes, Route, Navigate } from "react-router";

import Welcome from "./steps/Welcome";
import Instructions from "./steps/Instructions";
import PlantConnection from "./steps/PlantConnection";
import PlantConfirmation from "./steps/PlantConfirmation";
import SetupComplete from "./steps/SetupComplete";
import PlantWatering from "./steps/PlantWatering";

import MainLayout from "../../components/layout/MainLayout";

export default function Onboarding() {
  return (
    <Routes>
      <Route element={<MainLayout />}>
        <Route index element={<Navigate to="welcome" replace />} />

        <Route path="welcome" element={<Welcome />} />
        <Route path="instructions" element={<Instructions />} />
        <Route path="plant" element={<PlantConnection />} />
        <Route path="confirmation" element={<PlantConfirmation />} />
        <Route path="water" element={<PlantWatering/>} />
        <Route path="complete" element={<SetupComplete />} />
      </Route>
    </Routes>
  );
}