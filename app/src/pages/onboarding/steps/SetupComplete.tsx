
import HalfCircleGrid from "../../../components/ui/circles/HalfCircleGrid";

import NavbarSpacer from "../../../components/ui/NavbarSpacer";


export default function SetupComplete() {
  return (
    <div className="flex flex-col w-full h-full bg-tertiary">
      <div className="flex-1 min-h-0">
        <HalfCircleGrid
          density={380}
          gap={3}
        />
      </div>

      <div className="flex flex-col gap-8 px-12 py-12">
        <h1 className="font-['Manrope'] text-6xl font-semibold leading-none tracking-tight text-text-primary">
          Dein Topf
          <br />
          ist bereit
        </h1>
      </div>
      <NavbarSpacer/>
    </div>
  );
}