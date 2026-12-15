
import { useNavigate } from "react-router";
import { useState, Fragment } from "react";
import { MoveDown} from "lucide-react";

import NavbarSpacer from "../../../components/ui/NavbarSpacer";

const steps = ["Wassertank öffnen", "Wassertank auffüllen", "Wassertank schließen"];

export default function PlantWatering() {
  const navigate = useNavigate();
  const [done, setDone] = useState(0);
  return (
    <div className="w-full h-full bg-quaternary overflow-hidden">
      <div className="flex flex-col h-full">

        <div className="relative isolate bg-tertiary flex flex-col gap-14 px-8 py-12">
          
          <div className="flex justify-between items-center">
            <button
              type="button"
              onClick={() => navigate("/onboarding/complete")}
              className="font-['Manrope'] hover:bg-secondary font-semibold tracking-wide bg-quaternary px-4 py-2 rounded-2xl cursor-pointer"
            >
              Einrichtung überspringen
            </button>
            <div className="text-secondary font-['Manrope'] font-semibold text-5xl">
              3 von 3
            </div>
          </div>

          <div className="flex flex-col w-fit gap-4">
            <div className="text-7xl font-['Manrope'] font-bold">
              Zeit für Wasser!
            </div>
            <div className="tracking-tight text-primary text-2xl font-['Manrope'] font-bold">
              So funktioniert es
            </div>
          </div>
        </div>

        <div className="relative z-10 flex flex-col items-center justify-center gap-6 flex-1">
          {steps.map((label, i) => (
            <Fragment key={label}>
              {i > 0 && <MoveDown />}
              <button
                type="button"
                disabled={i !== done}
                onClick={() => setDone(done + 1)}
                className={`px-8 py-4 rounded-full text-3xl tracking-tight font-semibold transition-colors cursor-pointer disabled:cursor-default ${
                  i < done ? "bg-secondary" : "bg-tertiary"
                } ${i > done ? "opacity-50" : ""}`}
              >
                {label}
              </button>
            </Fragment>
          ))}
        </div>

        <div className="relative isolate flex justify-between items-center py-12">
          <div className="-top-42 -right-44 size-140 bg-tertiary absolute -z-10 rounded-full" />
          <div className="flex-1 self-stretch rounded-r-2xl overflow-hidden"></div>
          <button
            type="button"
            disabled={done < steps.length}
            onClick={() => navigate("/onboarding/complete")}
            className="pl-4 pr-8 tracking-tight font-['Manrope'] font-semibold text-5xl cursor-pointer disabled:text-primary disabled:cursor-not-allowed"
          >
            Einrichtung beenden
          </button>
        </div>
        <NavbarSpacer/>

      </div>
    </div>
  )
}