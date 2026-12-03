"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { challenges } from "@/lib/catalog";
import { summarizeProgress } from "@/lib/progress";
import { useLearning } from "./progress-provider";
import { BrandMark, Icon, type IconName } from "./icons";
const destinations: { href: string; label: string; icon: IconName; note?: string }[] = [
  { href: "/", label: "Learn", icon: "explore" }, { href: "/playground", label: "Playground", icon: "circuit" },
  { href: "/challenges", label: "Challenges", icon: "challenge", note: String(challenges.length) }, { href: "/progress", label: "My Progress", icon: "progress" }
];
export function Shell({ children }: { children: ReactNode }) {
  const pathname = usePathname(), learning = useLearning();
  const [menuOpen, setMenuOpen] = useState(false), [mobile, setMobile] = useState(false);
  const menuButton = useRef<HTMLButtonElement>(null), sidebar = useRef<HTMLElement>(null);
  const restoreMenuFocus = useRef(false);
  const progress = summarizeProgress(learning.attempts), completed = Object.values(progress).filter(item => item.completed).length;
  const current = destinations.find(item => item.href === "/" ? pathname === "/" : pathname.startsWith(item.href));
  const closeNavigation = () => { restoreMenuFocus.current = true; setMenuOpen(false); };
  useEffect(() => {
    const media = matchMedia("(max-width: 760px)");
    const update = () => { setMobile(media.matches); if (!media.matches) setMenuOpen(false); };
    update(); media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, []);
  useEffect(() => {
    if (!mobile || !menuOpen) {
      if (restoreMenuFocus.current) { restoreMenuFocus.current = false; menuButton.current?.focus(); }
      return;
    }
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    const focusables = () => [...(sidebar.current?.querySelectorAll<HTMLElement>('a[href],button:not(:disabled)') ?? [])];
    focusables()[0]?.focus();
    const handle = (event: KeyboardEvent) => {
      if (event.key === "Escape") { event.preventDefault(); restoreMenuFocus.current = true; setMenuOpen(false); }
      if (event.key === "Tab") {
        const items = focusables(), first = items[0], last = items[items.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last?.focus(); }
        else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first?.focus(); }
      }
    };
    document.addEventListener("keydown", handle);
    return () => { document.body.style.overflow = previousOverflow; document.removeEventListener("keydown", handle); };
  }, [mobile, menuOpen]);
  return <div className="app-shell"><a className="skip-link" href="#main">Skip to content</a>
    {menuOpen && <button className="nav-overlay" tabIndex={-1} aria-label="Dismiss navigation" onClick={closeNavigation}/>}
    <aside ref={sidebar} className={"sidebar" + (menuOpen ? " is-open" : "")} aria-label="Learning navigation" role={mobile && menuOpen ? "dialog" : undefined} aria-modal={mobile && menuOpen ? true : undefined} aria-hidden={mobile && !menuOpen ? true : undefined} inert={mobile && !menuOpen}>
      <div className="sidebar-brand-row"><Link className="brand" href="/" onClick={() => setMenuOpen(false)}><BrandMark/><span>Logic<span className="brand-connect">Connect</span></span></Link><button className="sidebar-close icon-button" aria-label="Close navigation" onClick={closeNavigation}><Icon name="close"/></button></div>
      <div className="sidebar-label">Learning workspace</div><nav>{destinations.map(item => {
        const active = item.href === "/" ? pathname === "/" : pathname.startsWith(item.href);
        return <Link key={item.href} href={item.href} className={"nav-item" + (active ? " active" : "")} aria-current={active ? "page" : undefined} onClick={() => setMenuOpen(false)}><Icon name={item.icon}/><span>{item.label}</span>{item.note && <span className="nav-count">{item.note}</span>}</Link>;
      })}</nav><div className="sidebar-bottom"><div className="sidebar-progress"><div className="sidebar-progress-icon"><Icon name="progress"/></div><strong>Your progress</strong><p>{learning.ready ? completed : 0} of {challenges.length} challenges completed</p><progress value={completed} max={challenges.length} aria-label="Overall challenge progress"/><Link href="/progress" onClick={() => setMenuOpen(false)}>View your progress</Link></div></div>
    </aside><div className="app-main" inert={mobile && menuOpen}>
      <header className="topbar"><button ref={menuButton} className="menu-button icon-button" aria-label={menuOpen ? "Close navigation" : "Open navigation"} aria-expanded={menuOpen} onClick={() => setMenuOpen(!menuOpen)}><Icon name={menuOpen ? "close" : "menu"}/></button><div className="breadcrumb"><span>Learning workspace</span><span className="breadcrumb-divider">/</span><strong>{current?.label ?? "Your account"}</strong></div><div className="topbar-right"><span className="save-caption">{learning.user ? learning.syncState === "syncing" ? "Saving progress…" : learning.syncState === "synced" ? "Progress synced" : "Saved on this device" : "No account needed"}</span><Link href={learning.user ? "/progress" : learning.configured ? "/sign-in" : "/progress"} className="workspace-pill"><Icon name="user" size={16}/>{learning.user ? "My account" : learning.configured ? "Sign in" : "Guest workspace"}</Link></div></header>
      {learning.storageWarning && <div className="app-notice warning" role="status">Your browser could not save progress. Keep this tab open, or enable site storage before leaving.</div>}
      {learning.syncState === "error" && <div className="app-notice warning" role="status">Cloud sync is unavailable. Your progress is saved on this device.<button className="text-button" onClick={() => void learning.sync()}>Try syncing again</button></div>}
      <main id="main" className="main-content">{children}</main><footer className="app-footer"><span>Logic Connect</span></footer>
    </div></div>;
}
