"use client";
import Link from "next/link";
import * as Dialog from "@radix-ui/react-dialog";
import { useEffect, useRef } from "react";
import {
  Activity,
  ArrowUpRight,
  FolderOpen,
  Share2,
  LockKeyhole,
  ShieldCheck,
  UserRound,
  X,
} from "lucide-react";
import type { User } from "@/lib/types";
import { Brand } from "./auth";
type SidebarProps = {
  user: User;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  activeView?: "all" | "outgoing" | "activity" | "account" | "guide";
};
export function WorkspaceSidebar({
  user,
  open,
  onOpenChange,
  activeView = "all",
}: SidebarProps) {
  const navigating = useRef(false);
  useEffect(() => {
    if (open) navigating.current = false;
  }, [open]);
  function navigate() {
    navigating.current = true;
    onOpenChange(false);
  }
  const content = (mobile: boolean) => (
    <>
      <div className="sidebar-header">
        <Brand />
        {mobile && (
          <Dialog.Close className="sidebar-close" aria-label="Close navigation">
            <X size={20} />
          </Dialog.Close>
        )}
      </div>
      <div className="sidebar-scroll">
        <div className="sidebar-workspace">
          <span>
            <FolderOpen size={19} />
          </span>
          <div>
            <strong>Personal workspace</strong>
            <small>Your document library</small>
          </div>
        </div>
        <nav
          aria-label={
            mobile ? "Mobile workspace navigation" : "Workspace navigation"
          }
        >
          <p className="sidebar-section-label">WORKSPACE</p>
          <Link
            href="/documents"
            className={`sidebar-link ${activeView === "all" ? "is-current" : ""}`}
            aria-current={activeView === "all" ? "page" : undefined}
            onClick={navigate}
          >
            <FolderOpen size={19} />
            <span>All documents</span>
            {activeView === "all" && <span className="sidebar-active-mark" />}
          </Link>
          <Link
            href="/shared"
            className={`sidebar-link ${activeView === "outgoing" ? "is-current" : ""}`}
            aria-current={activeView === "outgoing" ? "page" : undefined}
            onClick={navigate}
          >
            <Share2 size={19} />
            <span>Shared by me</span>
            {activeView === "outgoing" && (
              <span className="sidebar-active-mark" />
            )}
          </Link>
          <Link
            href="/activity"
            className={`sidebar-link ${activeView === "activity" ? "is-current" : ""}`}
            aria-current={activeView === "activity" ? "page" : undefined}
            onClick={navigate}
          >
            <Activity size={19} />
            <span>Activity</span>
            {activeView === "activity" && (
              <span className="sidebar-active-mark" />
            )}
          </Link>
          <Link
            href="/account"
            className={`sidebar-link ${activeView === "account" ? "is-current" : ""}`}
            aria-current={activeView === "account" ? "page" : undefined}
            onClick={navigate}
          >
            <UserRound size={19} />
            <span>My account</span>
          </Link>
          <p className="sidebar-section-label resources-label">RESOURCES</p>
          <Link
            href="/sharing-guide"
            className={`sidebar-link ${activeView === "guide" ? "is-current" : ""}`}
            aria-current={activeView === "guide" ? "page" : undefined}
            onClick={navigate}
          >
            <ShieldCheck size={19} />
            <span>Sharing guide</span>
            <ArrowUpRight size={15} className="sidebar-link-trailing" />
          </Link>
        </nav>
      </div>
      <footer className="sidebar-footer">
        <p className="sidebar-privacy">
          <LockKeyhole size={13} />
          Private until you share
        </p>
        <Link href="/account" className="sidebar-account" onClick={navigate}>
          <span className="avatar">{user.email.slice(0, 2).toUpperCase()}</span>
          <span>
            <strong>@{user.username}</strong>
            <small title={user.email}>{user.email}</small>
          </span>
          <ArrowUpRight size={16} />
        </Link>
      </footer>
    </>
  );
  return (
    <>
      <aside
        className="workspace-sidebar desktop-sidebar"
        aria-label="Workspace sidebar"
      >
        {content(false)}
      </aside>
      <Dialog.Root open={open} onOpenChange={onOpenChange}>
        <Dialog.Portal>
          <Dialog.Overlay className="navigation-overlay" />
          <Dialog.Content
            className="workspace-sidebar mobile-sidebar"
            aria-describedby={undefined}
            onCloseAutoFocus={(event) => {
              event.preventDefault();
              if (!navigating.current)
                document
                  .getElementById("workspace-navigation-trigger")
                  ?.focus();
            }}
          >
            <Dialog.Title className="sr-only">
              Workspace navigation
            </Dialog.Title>
            {content(true)}
          </Dialog.Content>
        </Dialog.Portal>
      </Dialog.Root>
    </>
  );
}
