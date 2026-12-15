import { useState } from "react";
import { useNavigate } from "react-router";
import NavbarSpacer from "../../../components/ui/NavbarSpacer";

const steps = ["Topf einschalten", "Bluetooth aktivieren", "Kopplungsmodus starten"];

export default function OnboardingStart() { // deinen Komponentennamen behalten
  const navigate = useNavigate();
  const [checked, setChecked] = useState([false, false, false]);

  const done = checked.filter(Boolean).length;
  const allDone = done === steps.length;

  const toggle = (index: number) =>
    setChecked((prev) => prev.map((value, i) => (i === index ? !value : value)));

  return (
    <div className="w-full h-full bg-tertiary overflow-hidden">
      <div className="flex flex-col h-full">

        <div className="relative isolate bg-primary flex flex-col gap-14 px-8 py-12">
          <div className="absolute -z-10 top-6 -left-6 size-120 bg-quaternary rounded-full" />
          <div className="flex justify-between items-center">
            <button
              type="button"
              onClick={() => navigate("/onboarding/complete")}
              className="font-['Manrope'] hover:bg-secondary font-semibold tracking-wide bg-tertiary px-4 py-2 rounded-2xl cursor-pointer"
            >
              Einrichtung überspringen
            </button>
            <div className="font-['Manrope'] font-semibold text-5xl text-tertiary">
              1 von 3
            </div>
          </div>

          <div className="w-fit">
            
            <div className="text-7xl font-['Manrope'] font-bold">Verbinde</div>
            <div className="text-7xl font-['Manrope'] font-bold">deinen Topf</div>
          </div>
        </div>

        <div className="relative z-10 flex flex-col justify-center gap-2 flex-1">
          {steps.map((label, i) => (
            <button
              key={label}
              type="button"
              aria-pressed={checked[i]}
              onClick={() => toggle(i)}
              className="flex items-center mx-8 px-8 py-4 gap-4 rounded-2xl bg-quaternary hover:bg-secondary cursor-pointer"
            >
              <span className={`size-8 rounded-full ${checked[i] ? "bg-primary" : "bg-tertiary"}`} />
              <span className="text-xl font-['Manrope'] font-semibold tracking-wide">{label}</span>
            </button>
          ))}
        </div>

        <div className="relative isolate flex justify-between items-center py-12">
          <div className="absolute -z-10 -top-40 -right-20 size-120 bg-quaternary rounded-full" />

          <div className="flex-1 self-stretch rounded-r-2xl overflow-hidden">
            <div
              className="h-full bg-secondary rounded-r-2xl transition-all duration-300"
              style={{ width: `${(done / steps.length) * 100}%` }}
            />
          </div>

          <button
            type="button"
            disabled={!allDone}
            onClick={() => navigate("/onboarding/plant")}
            className="pl-4 pr-8 tracking-tight font-['Manrope'] font-semibold text-5xl cursor-pointer disabled:text-primary disabled:cursor-not-allowed"
          >
            Weiter
          </button>
        </div>
        <NavbarSpacer/>

      </div>
    </div>
  );
}