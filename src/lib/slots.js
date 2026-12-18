import { dateKey, formatDate, formatTime } from "@/lib/time";

export function groupSlots(slots) {
  const groups = [];
  for (const s of slots) {
    const key = dateKey(s);
    let g = groups.find((x) => x.key === key);
    if (!g) {
      g = { key, label: formatDate(s), slots: [] };
      groups.push(g);
    }
    g.slots.push({ iso: s.toISOString(), time: formatTime(s) });
  }
  return groups;
}
