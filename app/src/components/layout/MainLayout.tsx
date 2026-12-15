import { Outlet } from "react-router";

/** Altes Layout der Übernahme-Onboarding-Seiten (`pages/onboarding/steps/*`); E3 ersetzt es durch AppShell. */
export default function MainLayout() {
  return (
    <div className="flex flex-col h-screen overflow-hidden">
      <main className="flex-1 min-h-0 overflow-y-auto">
        <Outlet />
      </main>
    </div>
  );
}
