
// This component is for Home/Onboarding/Monitoring/Regulation

interface HalfCircleRightProps {
  color?: string;
}

export default function HalfCircleRight({
  color = "primary",
}: HalfCircleRightProps) {
  return (
    <div
      className="flex-1 h-full rounded-r-full"
      style={{ backgroundColor: `var(--color-${color})` }}
    />
  );
}