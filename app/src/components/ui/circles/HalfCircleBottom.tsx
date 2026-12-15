
// This component is for Home/Onboarding/Monitoring/Regulation

interface HalfCircleBottomProps {
  color?: string;
}

export default function HalfCircleBottom({
  color = "primary",
}: HalfCircleBottomProps) {
  return (
    <div 
      className="flex-1 w-full rounded-b-full"
      style={{ backgroundColor: `var(--color-${color})` }}
    />
  );
}