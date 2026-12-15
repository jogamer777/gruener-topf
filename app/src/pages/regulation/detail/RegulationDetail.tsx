
import { Navigate, useNavigate, useOutletContext, useParams } from "react-router";
import { X, Minus, Plus, RotateCcw } from "lucide-react";
import Slider from "./Slider";
import { settings, type SettingKey, type RegulationContext } from "./settings";

export default function RegulationDetail() {
  const { key } = useParams();
  const navigate = useNavigate();
  const { state, update } = useOutletContext<RegulationContext>();

  if (!key || !(key in settings)) return <Navigate to="/regulation" replace />;

  const id = key as SettingKey;
  const { title, unit, min, max, initial } = settings[id];
  const { value, auto } = state[id];
  const setValue = (next: number) => update(id, { value: Math.min(max, Math.max(min, next)) });
  const round = "rounded-full bg-quaternary p-4 cursor-pointer disabled:opacity-50 disabled:cursor-default";

  return (
    <div className="fixed inset-0 z-40 flex flex-col gap-8 overflow-y-auto bg-tertiary px-8 pt-12 pb-28">
      <div className="flex justify-between items-center">
        <h1 className="text-4xl font-bold">{title}</h1>
        <button type="button" aria-label="Schließen" onClick={() => navigate("/regulation")} className={round}>
          <X />
        </button>
      </div>

      <div className="flex rounded-2xl bg-quaternary p-1">
        {[true, false].map((mode) => (
          <button
            key={String(mode)}
            type="button"
            aria-pressed={auto === mode}
            onClick={() => update(id, { auto: mode })}
            className={`flex-1 rounded-xl py-6 text-xl font-semibold tracking-wide cursor-pointer ${auto === mode ? "bg-secondary text-tertiary" : ""}`}
          >
            {mode ? "Automatik" : "Manuell"}
          </button>
        ))}
      </div>

      <div className="flex-1 flex items-center justify-center text-8xl font-bold">
        {value}{unit}
      </div>

      <Slider id={id} value={value} disabled={auto} onChange={setValue} />

      <div className="flex justify-center gap-6">
        <button type="button" aria-label="Weniger" disabled={auto} onClick={() => setValue(value - 1)} className={round}>
          <Minus />
        </button>
        <button type="button" aria-label="Zurücksetzen" disabled={auto} onClick={() => setValue(initial)} className={round}>
          <RotateCcw />
        </button>
        <button type="button" aria-label="Mehr" disabled={auto} onClick={() => setValue(value + 1)} className={round}>
          <Plus />
        </button>
      </div>
    </div>
  );
}