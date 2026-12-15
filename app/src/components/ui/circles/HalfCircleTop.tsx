
// This component is for Home/Onboarding/Monitoring/Regulation

interface HalfCircleTopProps {
  color?: string;
}

export default function HalfCircleTop({
  color = "primary",
}: HalfCircleTopProps) {
  return (
    <div 
      className="flex-1 w-full rounded-t-full"
      style={{ backgroundColor: `var(--color-${color})` }}
    />
  );
}