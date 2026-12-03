import type { CSSProperties } from "react";
export type IconName = "explore" | "circuit" | "challenge" | "progress" | "bulb" | "check" | "reset" | "user" | "menu" | "close" | "link" | "info";
const paths: Record<IconName, string> = {
  explore: "M4 6h8a6 6 0 0 1 0 12H4V6Zm-2 3h2m-2 6h2m14-3h4",
  circuit: "M5 5h5v5H5zM14 14h5v5h-5zM10 7h7v7M7 10v7h7",
  challenge: "M9 3h6l1 4 4 1v6l-4 1-1 5H9l-1-5-4-1V8l4-1 1-4Z",
  progress: "M4 20h17M7 16v-4m5 4V7m5 9V3",
  bulb: "M9 18h6m-5 3h4M8 14a6 6 0 1 1 8 0c-1 1-1 2-1 3H9c0-1 0-2-1-3Z",
  check: "m5 12 4 4L19 6",
  reset: "M3 10a9 9 0 1 1 2 9M3 4v6h6",
  user: "M16 7a4 4 0 1 1-8 0 4 4 0 0 1 8 0ZM4 21v-2a8 8 0 0 1 16 0v2",
  menu: "M4 6h16M4 12h16M4 18h16",
  close: "m6 6 12 12M6 18 18 6",
  link: "m9 15 6-6m-7 3-2 2a4 4 0 0 0 6 6l2-2m2-6 2-2a4 4 0 0 0-6-6l-2 2",
  info: "M12 11v6m0-10h.01M21 12a9 9 0 1 1-18 0 9 9 0 0 1 18 0Z"
};
export function Icon({ name, size = 20, style }: { name: IconName; size?: number; style?: CSSProperties }) {
  return <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" style={style}><path d={paths[name]} /></svg>;
}
export function BrandMark() {
  return <svg width="38" height="38" viewBox="0 0 38 38" fill="none" aria-hidden="true"><rect width="38" height="38" rx="6" fill="currentColor"/><path d="M9 12h8a7 7 0 0 1 0 14H9V12Z" stroke="var(--navy)" strokeWidth="1.8"/><path d="M6 16h3M6 22h3m15-3h5" stroke="var(--navy)" strokeWidth="1.8"/><circle cx="29" cy="19" r="2" fill="var(--navy)"/></svg>;
}
