
import { useNavigate } from "react-router";

import HalfCircleGrid from "../../../components/ui/circles/HalfCircleGrid";

export default function Welcome() {
  const navigate = useNavigate();

  return (
    <div
      className="flex flex-col w-full h-full bg-tertiary cursor-pointer"
      onClick={() => navigate("/onboarding/instructions")}
    >
      <div className="flex flex-col px-8 py-12">
        <h1 className="text-7xl font-['Manrope'] font-bold leading-none tracking-tight text-text-primary">
          GRÜNER
          <br />
          TOPF
        </h1>
      </div>

      <div className="flex-1 min-h-0">
        <HalfCircleGrid
          density={400}
          gap={3}
        />
      </div>
    </div>
  );
}