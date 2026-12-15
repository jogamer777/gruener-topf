
import { useNavigate } from "react-router";

import NavbarSpacer from "../../../components/ui/NavbarSpacer";

export default function PlantConfirmation() {
  const navigate = useNavigate();

  return (
    <div
      className="flex flex-col w-full h-full bg-quaternary"
    >
      <div className="bg-quaternary flex flex-col gap-14 px-8 py-12">
        <div className="flex justify-between items-center">
          <button
            type="button"
            onClick={() => navigate("/onboarding/complete")}
            className="cursor-pointer hover:bg-secondary font-['Manrope'] font-semibold tracking-wide bg-tertiary px-4 py-2 rounded-2xl"
          >
            Einrichtung überspringen
          </button>
          <div className="font-['Manrope'] font-semibold text-5xl text-primary">
            2 von 3
          </div>
        </div>
      </div>

      <div className="gap-14 flex flex-col flex-1 items-center justify-center">
        <div className="text-7xl font-['Manrope'] font-bold">
          Deine Pflanze
        </div>
        <div className="border border-secondary size-120 max-w-full aspect-square shrink-0 bg-tertiary rounded-full overflow-hidden">
          <img src="/monstera.png" alt="plant" className="size-full object-cover" />
        </div>
      </div>

      <div className="flex justify-between items-center py-12">
        <div className="bg-secondary flex-1 self-stretch flex items-center justify-end pr-3 rounded-r-2xl">
        </div>
          <button
            type="button"
            onClick={() => navigate("/onboarding/water")}
            className="cursor-pointer pl-4 pr-8 tracking-tight font-['Manrope'] font-semibold text-5xl"
          >
            Weiter
          </button>
      </div>
      <NavbarSpacer />

    </div>
  );
}