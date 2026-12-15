import { settings, type SettingKey } from "./settings";

type Props = { id: SettingKey; value: number; disabled?: boolean; onChange?: (value: number) => void };

export default function Slider({ id, value, disabled, onChange }: Props) {
  const { title, color, min, max, LeftIcon, RightIcon } = settings[id];
  const percent = ((value - min) / (max - min)) * 100;

  return (
    <div className={`relative isolate flex justify-between rounded-full px-6 py-4 bg-white overflow-hidden ${disabled ? "opacity-50" : ""}`}>
      <div className={`absolute inset-y-0 left-0 -z-10 rounded-r-full ${color}`} style={{ width: `${percent}%` }} />
      <LeftIcon className="size-8" />
      <RightIcon className="size-8" />
      {onChange && (
        <input
          type="range"
          min={min}
          max={max}
          value={value}
          disabled={disabled}
          onChange={(e) => onChange(Number(e.target.value))}
          aria-label={title}
          className="absolute inset-0 size-full opacity-0 cursor-pointer disabled:cursor-default"
        />
      )}
    </div>
  );
}