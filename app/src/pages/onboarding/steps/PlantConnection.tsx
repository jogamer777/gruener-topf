
import { useState, useEffect } from "react";
import { useNavigate } from "react-router";
import { Search, Check, SearchX, Leaf, TreeDeciduous, Sprout } from "lucide-react";

import NavbarSpacer from "../../../components/ui/NavbarSpacer";

const plants = [
  { name: "Monstera", Icon: Leaf },
  { name: "Bonsai", Icon: TreeDeciduous },
  { name: "Aloe Vera", Icon: Sprout },
];

export default function PlantConnection() {
  const navigate = useNavigate();
  const [query, setQuery] = useState("");

  const selected = plants.find((p) => p.name.toLowerCase() === query.trim().toLowerCase());
  const results = selected
    ? plants
    : plants.filter((p) => p.name.toLowerCase().includes(query.trim().toLowerCase()));
  const StatusIcon = selected ? Check : results.length === 0 ? SearchX : Search;

  useEffect(() => {
    if (!selected) return;
    const timer = setTimeout(() => navigate("/onboarding/confirmation"), 700);
    return () => clearTimeout(timer);
  }, [selected, navigate]);

  return (
    <div className="w-full h-full bg-tertiary">
      <div className="flex flex-col h-full">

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

          <div>
            <div className="text-7xl font-['Manrope'] font-bold">
              Finde die
            </div>
            <div className="text-7xl font-['Manrope'] font-bold">
              Pflanze
            </div>
          </div>
        </div>

        <div className="z-10 px-16 flex flex-col gap-2 flex-1 py-16">
          <label className="flex items-center gap-3 px-5 py-4 mb-4 rounded-full border-2 border-primary bg-tertiary">
            <StatusIcon className={`size-6 shrink-0 ${selected ? "text-secondary" : "text-primary"}`} />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Pflanze suchen..."
              aria-label="Pflanze suchen"
              className="w-full min-w-0 bg-transparent outline-none font-['Manrope'] font-semibold"
            />
          </label>

          {results.map(({ name, Icon }) => (
            <button
              key={name}
              type="button"
              onClick={() => setQuery(name)}
              className={`flex text-xl items-center gap-4 tracking-wide px-8 py-4 rounded-2xl cursor-pointer font-['Manrope'] font-semibold ${
                selected?.name === name ? "bg-secondary text-tertiary" : "bg-quaternary"
              }`}
            >
              <Icon className="size-6" />
              {name}
            </button>
          ))}

          {results.length === 0 && (
            <p className="text-center font-['Manrope']">Keine Pflanze gefunden</p>
          )}
        </div>

        <div className="relative isolate flex justify-between items-center py-12">
          <div className="-top-84 -right-24 size-80 absolute -z-10 bg-secondary rounded-full" />
          <div className="-top-12 -left-10 size-30 absolute bg-secondary rounded-full" />

          <div className="flex-1 self-stretch flex items-center justify-end pr-3 border-2 border-primary rounded-r-2xl">
            <div className={`size-12 flex flex-col p-2 ${selected ? "" : "animate-hourglass"}`}>
              <div className="flex-1 border-2 border-primary rounded-b-full" />
              <div className="flex-1 border-2 border-primary rounded-t-full" />
            </div>
          </div>
          <div className="pl-4 pr-8 tracking-tight font-['Manrope'] font-semibold text-5xl">
            Wartet...
          </div>
        </div>
        <NavbarSpacer />

      </div>
    </div>
  );
}