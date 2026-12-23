"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useRef, useState, type FC, type ReactNode } from "react";
import { useTheme } from "next-themes";
import { Dialog, Modal, ModalOverlay } from "react-aria-components";
import { Activity, BarChartSquare02, Bell01, ChevronDown, Home01, LayoutLeft, LogOut01, Menu02, Moon01, SearchLg, Settings01, Sun, Target04, UserCircle, Users01, Wallet02, Announcement01 } from "@untitledui/icons";
import { Avatar } from "@/components/base/avatar/avatar";
import { LogoMark } from "@/components/biz/logo-mark";
import { Logo } from "@/components/shell/logo";
import { canOpen, type Area } from "@/lib/biz/access";
import { isHere, visibleNav, type NavGroup, type NavIcon } from "@/lib/biz/nav";
import { tr } from "@/lib/i18n/source";
import { cx } from "@/utils/cx";

const ICONS: Record<NavIcon, FC<{ className?: string }>> = { home: Home01, gauge: BarChartSquare02, sales: Target04, clients: Users01, marketing: Announcement01, operations: Wallet02, settings: Settings01 };
export const SIDEBAR_COOKIE = "biz_sidebar";
const focus = "outline-brand focus-visible:outline-2 focus-visible:outline-offset-2";
const row = `flex h-9 w-full items-center gap-2.5 rounded-md px-2 text-sm font-medium transition-colors hover:bg-primary_hover ${focus}`;
const iconButton = `flex size-9 shrink-0 items-center justify-center rounded-md text-fg-quaternary transition-colors hover:bg-primary_hover hover:text-fg-secondary ${focus}`;

interface Me { name: string; email: string; isAdmin: boolean; areas: Area[] }

function Group({ g, base, here, small }: { g: NavGroup; base: string; here: string; small: boolean }) {
  const Icon = ICONS[g.icon];
  const active = g.path !== undefined ? isHere(here, g.path) : g.pages!.some((p) => isHere(here, p.path));
  const [open, setOpen] = useState(true);
  const label = tr(g.label);
  if (g.path !== undefined || small) {
    const to = g.path ?? g.pages![0].path;
    return (
      <Link href={`${base}${to}`} title={small ? label : undefined} aria-label={small ? label : undefined} aria-current={active && g.path !== undefined ? "page" : undefined}
        className={cx(row, small && "justify-center px-0", active ? "bg-secondary text-primary" : "text-secondary")}>
        <Icon aria-hidden className={cx("size-4.5 shrink-0", active ? "text-fg-brand-primary" : "text-fg-quaternary")} />{!small && label}
      </Link>
    );
  }
  return (
    <>
      <button type="button" aria-expanded={open} onClick={() => setOpen(!open)} className={cx(row, "cursor-pointer text-secondary")}>
        <Icon aria-hidden className={cx("size-4.5 shrink-0", active ? "text-fg-brand-primary" : "text-fg-quaternary")} />{label}
        <ChevronDown aria-hidden className={cx("ml-auto size-4 text-fg-quaternary transition-transform", !open && "-rotate-90")} />
      </button>
      {open && (
        <ul className="mt-0.5 ml-4 flex flex-col gap-0.5 border-l border-secondary pl-2.5">
          {g.pages!.map((p) => (
            <li key={p.path}>
              <Link href={`${base}${p.path}`} aria-current={isHere(here, p.path) ? "page" : undefined}
                className={cx(row, "h-8 font-normal", isHere(here, p.path) ? "bg-secondary font-medium text-primary" : "text-tertiary")}>{tr(p.label)}</Link>
            </li>
          ))}
        </ul>
      )}
    </>
  );
}

function Side({ me, base, here, small, demo }: { me: Me; base: string; here: string; small: boolean; demo: boolean }) {
  const name = me.name || me.email.split("@")[0];
  return (
    <div className="flex h-full flex-col bg-primary">
      <Link href={base} aria-label={tr("ConsulSales dashboard")} className={cx("flex h-16 shrink-0 items-center rounded-md", small ? "justify-center" : "px-4", focus)}>{small ? <LogoMark /> : <Logo />}</Link>
      <nav aria-label={tr("Dashboard menu")} className="min-h-0 flex-1 overflow-y-auto px-2 py-2">
        <ul className="flex flex-col gap-1">{visibleNav(me).map((g) => <li key={g.label}><Group g={g} base={base} here={here} small={small} /></li>)}</ul>
      </nav>
      <div className="flex flex-col gap-1 border-t border-secondary p-2">
        {!demo && <Link href="/app" title={small ? tr("Open client side") : undefined} aria-label={small ? tr("Open client side") : undefined} className={cx(row, "text-tertiary", small && "justify-center px-0")}><UserCircle aria-hidden className="size-4.5 shrink-0 text-fg-quaternary" />{!small && tr("Open client side")}</Link>}
        <div className={cx("flex items-center gap-2.5 p-1", small && "flex-col")}>
          <Avatar size="sm" initials={name.slice(0, 2).toUpperCase()} />
          {!small && <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold text-primary">{name}</p><p className="truncate text-xs text-tertiary">{me.email}</p></div>}
          {!demo && <form action="/auth/signout" method="post"><button type="submit" aria-label={tr("Sign out")} title={tr("Sign out")} className={cx(iconButton, "cursor-pointer")}><LogOut01 aria-hidden className="size-4.5" /></button></form>}
        </div>
      </div>
    </div>
  );
}

/** The dashboard frame: a grouped menu that shrinks to icons (Ctrl or Cmd + B), a search bar, and the page. On phones the menu slides in. */
export function BizShell({ me, base, startOpen, demo = false, children }: { me: Me; base: string; startOpen: boolean; demo?: boolean; children: ReactNode }) {
  const here = usePathname().slice(base.length).replace(/\/$/, "");
  const [open, setOpen] = useState(startOpen);
  const [drawer, setDrawer] = useState(false);
  const { resolvedTheme, setTheme } = useTheme();
  const search = useRef<HTMLInputElement>(null);
  const toggle = () => setOpen((o) => { document.cookie = `${SIDEBAR_COOKIE}=${o ? "0" : "1"}; path=/; max-age=31536000; samesite=lax`; return !o; });

  useEffect(() => setDrawer(false), [here]);
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.altKey || e.shiftKey) return;
      if (e.key.toLowerCase() === "k" && search.current) { e.preventDefault(); search.current.focus(); }
      if (e.key.toLowerCase() === "b") { e.preventDefault(); toggle(); }
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, []);

  const side = (small: boolean) => <Side me={me} base={base} here={here} small={small} demo={demo} />;
  return (
    <div className="flex min-h-screen bg-primary">
      <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:top-2 focus:left-2 focus:z-[60] focus:rounded-md focus:bg-primary focus:px-3 focus:py-2 focus:text-sm focus:text-primary">{tr("Skip to content")}</a>
      <aside className={cx("sticky top-0 hidden h-screen shrink-0 border-r border-secondary transition-[width] duration-200 lg:block print:hidden", open ? "w-62" : "w-14")}>{side(!open)}</aside>
      <ModalOverlay isOpen={drawer} onOpenChange={setDrawer} isDismissable className="fixed inset-0 z-50 bg-overlay/70 lg:hidden">
        <Modal className="h-full w-72 max-w-[85vw] border-r border-secondary"><Dialog aria-label={tr("Dashboard menu")} className="h-full outline-hidden">{side(false)}</Dialog></Modal>
      </ModalOverlay>
      <div className="flex min-w-0 flex-1 flex-col">
        <header className="sticky top-0 z-30 flex h-14 shrink-0 items-center gap-2 border-b border-secondary bg-primary px-3 md:px-5 print:hidden">
          <button type="button" className={cx(iconButton, "cursor-pointer lg:hidden")} aria-label={tr("Open menu")} onClick={() => setDrawer(true)}><Menu02 aria-hidden className="size-5" /></button>
          <button type="button" className={cx(iconButton, "hidden cursor-pointer lg:flex")} aria-label={open ? tr("Shrink menu") : tr("Widen menu")} title="Ctrl + B" onClick={toggle}><LayoutLeft aria-hidden className="size-4.5" /></button>
          {canOpen(me, "leads") && (
            <form action={`${base}/leads`} role="search" className="relative min-w-0 flex-1 sm:max-w-md">
              <SearchLg aria-hidden className="pointer-events-none absolute top-1/2 left-3 size-4 -translate-y-1/2 text-fg-quaternary" />
              <input ref={search} type="search" name="q" aria-label={tr("Search leads")} placeholder={tr("Search leads")} className={cx("h-9 w-full rounded-md bg-primary pr-14 pl-9 text-sm text-primary ring-1 ring-primary ring-inset placeholder:text-placeholder", focus)} />
              <kbd className="pointer-events-none absolute top-1/2 right-2 hidden -translate-y-1/2 rounded bg-secondary px-1.5 py-0.5 font-body text-xs text-tertiary md:block">⌘ K</kbd>
            </form>
          )}
          <div className="ml-auto flex items-center">
            {canOpen(me, "alerts") && <Link href={`${base}/alerts`} aria-label={tr("Alerts")} title={tr("Alerts")} className={iconButton}><Bell01 aria-hidden className="size-4.5" /></Link>}
            {canOpen(me, "activity") && <Link href={`${base}/activity`} aria-label={tr("Activity")} title={tr("Activity")} className={cx(iconButton, "hidden sm:flex")}><Activity aria-hidden className="size-4.5" /></Link>}
            <button type="button" aria-label={tr("Switch light and dark")} title={tr("Switch light and dark")} className={cx(iconButton, "cursor-pointer")} onClick={() => setTheme(resolvedTheme === "light" ? "dark" : "light")}><Sun aria-hidden className="hidden size-4.5 dark:block" /><Moon01 aria-hidden className="size-4.5 dark:hidden" /></button>
          </div>
        </header>
        {demo && <p className="border-b border-secondary bg-secondary px-4 py-2 text-center text-xs text-tertiary">{tr("Demo with made-up people and numbers. Nothing is saved.")}</p>}
        <div id="main" tabIndex={-1} className="min-w-0 flex-1 outline-none">{children}</div>
      </div>
    </div>
  );
}
