import { Sun, SunDim, Minus, Plus } from "lucide-react";

export const settings = {
  rimlight: { title: "Rimlight", unit: "%", color: "bg-amber-300", initial: 60, min: 0, max: 100, LeftIcon: SunDim, RightIcon: Sun },
  moisture: { title: "Luftfeuchtigkeit", unit: "%", color: "bg-blue-300", initial: 52, min: 0, max: 100, LeftIcon: Minus, RightIcon: Plus },
  temperature: { title: "Temperatur", unit: " °", color: "bg-red-300", initial: 23, min: 10, max: 35, LeftIcon: Minus, RightIcon: Plus },
};

export type SettingKey = keyof typeof settings;
export type SettingState = { value: number; auto: boolean };
export type RegulationContext = {
  state: Record<SettingKey, SettingState>;
  update: (key: SettingKey, patch: Partial<SettingState>) => void;
};