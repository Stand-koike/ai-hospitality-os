/** Facility region season label from check-in month (Shimoda / Izu coast). */
export function seasonLabelForCheckIn(checkInDate: string): string {
  const month = Number(checkInDate.slice(5, 7));
  if (month === 12 || month <= 2) return "冬（寒暖差・乾燥に注意）";
  if (month >= 3 && month <= 5) return "春（花・はれ荘）";
  if (month >= 6 && month <= 8) return "夏（暑さ・海・潮風）";
  return "秋（過ごしやすい気候）";
}