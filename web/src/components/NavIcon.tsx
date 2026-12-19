import type { NavItem } from "./nav";

const PATHS: Record<NavItem["icon"], string> = {
  grid: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
  sun: "M12 8a4 4 0 1 0 0 8 4 4 0 0 0 0-8zM12 2v2M12 20v2M2 12h2M20 12h2M5 5l1.5 1.5M17.5 17.5L19 19M5 19l1.5-1.5M17.5 6.5L19 5",
  cloud: "M7 18a4 4 0 0 1-.6-7.96A5.5 5.5 0 0 1 17 8.5a4.25 4.25 0 0 1 .5 8.45V18z",
  chart: "M5 20V10M12 20V4M19 20v-7",
  map: "M9 4L3 6v14l6-2 6 2 6-2V4l-6 2-6-2zM9 4v14M15 6v14",
  bell: "M6 16V11a6 6 0 1 1 12 0v5l2 2H4l2-2zM10 21h4",
  database: "M4 6c0-1.7 3.6-3 8-3s8 1.3 8 3-3.6 3-8 3-8-1.3-8-3zM4 6v6c0 1.7 3.6 3 8 3s8-1.3 8-3V6M4 12v6c0 1.7 3.6 3 8 3s8-1.3 8-3v-6",
  file: "M6 3h8l4 4v14H6zM14 3v4h4M9 12h6M9 16h6",
  gear: "M12 9a3 3 0 1 0 0 6 3 3 0 0 0 0-6zM19 12l2-1-1-3-2 .4a7 7 0 0 0-1.5-1.5L16 4l-3-1-1 2a7 7 0 0 0-2 0L9 3 6 4l.5 2.4A7 7 0 0 0 5 8l-2-.4-1 3 2 1a7 7 0 0 0 0 2l-2 1 1 3 2-.4a7 7 0 0 0 1.5 1.5L8 20l3 1 1-2a7 7 0 0 0 2 0l1 2 3-1-.5-2.4A7 7 0 0 0 19 16l2 .4 1-3-2-1a7 7 0 0 0 0-2z",
};

export function NavIcon({ name }: { name: NavItem["icon"] }) {
  return (
    <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
