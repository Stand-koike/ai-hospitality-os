export type CapturePreset = { key: string; summary: string };

export type CaptureDraftItem = {
  summary: string;
  presetKey?: string;
};

export function buildCaptureDraftItems(args: {
  presets: CapturePreset[];
  selectedPresetKeys: string[];
  freeText: string;
}): CaptureDraftItem[] {
  const selected = new Set(args.selectedPresetKeys);
  const items: CaptureDraftItem[] = [];
  for (const preset of args.presets) {
    if (selected.has(preset.key)) {
      items.push({ summary: preset.summary, presetKey: preset.key });
    }
  }
  const freeText = args.freeText.trim();
  if (freeText) {
    items.push({ summary: freeText });
  }
  return items;
}

export function togglePresetKey(
  selectedPresetKeys: string[],
  key: string,
): string[] {
  return selectedPresetKeys.includes(key)
    ? selectedPresetKeys.filter((k) => k !== key)
    : [...selectedPresetKeys, key];
}
