
// This component is for Home/Onboarding/Monitoring/Regulation

interface CircleProps {
  size?: string;
  color?: string;
  children?: React.ReactNode;
}

export default function Circle({
  size = "80px",
  color = "primary",
}: CircleProps) {
  return (
    <button
      style={{
        width: size,
        height: size,
        backgroundColor: color,
      }}
      className={`bg-${color} aspect-square rounded-full`}
    >
    </button>
  );
}