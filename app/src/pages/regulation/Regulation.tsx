
import { useState } from "react";
import { Link, Outlet } from "react-router";
import { ChevronRight } from "lucide-react";
import Slider from "./detail/Slider";
import { settings, type SettingKey, type SettingState, type RegulationContext } from "./detail/settings";

const keys = Object.keys(settings) as SettingKey[];

export default function Regulation() {
  const [state, setState] = useState(
    () => Object.fromEntries(keys.map((k) => [k, { value: settings[k].initial, auto: false }])) as Record<SettingKey, SettingState>
  );
  const update: RegulationContext["update"] = (key, patch) =>
    setState((prev) => ({ ...prev, [key]: { ...prev[key], ...patch } }));

  return (
    <div className="min-h-screen bg-quaternary font-['Manrope']">
      <div className="px-12 py-12 text-7xl font-bold">Regulation</div>

      <div className="px-8 gap-4 flex flex-col">
        <div className="px-8 py-6 flex flex-col gap-2 rounded-4xl bg-secondary text-tertiary">
          <div className="text-xl font-semibold">Heute</div>
          <div className="flex justify-between">
            <div className="flex flex-col gap-2">
              <div className="text-4xl font-bold">08:00 - 20:00</div>
              <div className="tracking-wide">Lichtphase</div>
            </div>
            <div className="flex flex-col gap-2">
              <div className="text-4xl font-semibold">0,9 l</div>
              <div className="tracking-wide">Tank: noch 3 Tage</div>
            </div>
          </div>
        </div>

        {keys.map((k) => (
          <Link key={k} to={k} className="px-8 py-6 flex flex-col gap-4 rounded-4xl bg-tertiary">
            <div className="flex justify-between items-center gap-4 text-4xl font-semibold">
              <div>{settings[k].title}</div>
              <div>{state[k].value}{settings[k].unit}</div>
            </div>
            <Slider id={k} value={state[k].value} disabled={state[k].auto} />
            <div className="flex justify-between items-center text-xl font-semibold">
              <div>{state[k].auto ? "Automatik" : "Manuell"}</div>
              <ChevronRight className="size-6" />
            </div>
          </Link>
        ))}
      </div>

      <Outlet context={{ state, update } satisfies RegulationContext} />
    </div>
  );
}