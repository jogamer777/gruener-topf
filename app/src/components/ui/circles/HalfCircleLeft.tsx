
// This component is for Home/Onboarding/Monitoring/Regulation

interface HalfCircleLeftProps {
  color?: string;
}

export default function HalfCircleLeft({
  color = "primary",
}: HalfCircleLeftProps) {
  return (
    <div
      className="flex-1 h-full rounded-l-full"
      style={{ backgroundColor: `var(--color-${color})` }}
    />
  );
}
