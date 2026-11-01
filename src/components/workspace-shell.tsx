"use client";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  createContext,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { Loader2, RefreshCw, LockKeyhole, Menu, Plus } from "lucide-react";
import type { DocumentItem } from "@/lib/types";
import { Auth, Brand } from "./auth";
import { useSession } from "./providers";
import { Button, ErrorBox } from "./ui";
import { WorkspaceSidebar } from "./workspace-sidebar";
import { DocumentDetail, Upload } from "./documents";
type WorkspaceActions = {
  openDocument: (
    document: DocumentItem,
    sharing?: boolean,
    tab?: "people" | "links",
  ) => void;
  setUpload: (open: boolean) => void;
};
const Context = createContext<WorkspaceActions | null>(null);
export function useWorkspace() {
  const value = useContext(Context);
  if (!value) throw new Error("Workspace layout required");
  return value;
}
export function WorkspaceShell({ children }: { children: ReactNode }) {
  const session = useSession();
  if (session.loading)
    return (
      <div className="boot">
        <Brand />
        <Loader2 className="spin" />
        <p>Opening your workspace…</p>
      </div>
    );
  if (session.error)
    return (
      <div className="boot">
        <Brand />
        <h2>Your workspace is taking a moment.</h2>
        <ErrorBox error={session.error} />
        <Button onClick={session.retry}>
          <RefreshCw size={16} />
          Try again
        </Button>
      </div>
    );
  return session.user ? (
    <AuthenticatedWorkspace key={session.user.id}>
      {children}
    </AuthenticatedWorkspace>
  ) : (
    <Auth />
  );
}
const routes = [
  {
    href: "/documents",
    label: "All documents",
    title: "Documents",
    view: "all",
    description: "Manage your files. Bring the right people into the work.",
  },
  {
    href: "/shared",
    label: "Shared by me",
    title: "Shared by me",
    view: "outgoing",
    description: "See who can access your work, and manage every public link.",
  },
  {
    href: "/activity",
    label: "Activity",
    title: "Activity",
    view: "activity",
    description: "A clear record of your account, documents and sharing.",
  },
  {
    href: "/account",
    label: "My account",
    title: "My account",
    view: "account",
    description: "Manage your identity and workspace access.",
  },
  {
    href: "/sharing-guide",
    label: "Sharing guide",
    title: "Sharing guide",
    view: "guide",
    description: "Choose exactly who can access your documents.",
  },
] as const;
function AuthenticatedWorkspace({ children }: { children: ReactNode }) {
  const { user } = useSession();
  const pathname = usePathname();
  const current = routes.find((route) => route.href === pathname) ?? routes[0];
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [upload, setUpload] = useState(false);
  const [selected, setSelected] = useState<{
    document: DocumentItem;
    sharing: boolean;
    tab: "people" | "links";
  } | null>(null);
  useEffect(() => {
    setSidebarOpen(false);
    setUpload(false);
    setSelected(null);
  }, [pathname]);
  return (
    <Context.Provider
      value={{
        setUpload,
        openDocument: (document, sharing = false, tab = "people") =>
          setSelected({ document, sharing, tab }),
      }}
    >
      <div className="workspace">
        <WorkspaceSidebar
          user={user!}
          open={sidebarOpen}
          onOpenChange={setSidebarOpen}
          activeView={current.view}
        />
        <div className="main-column">
          <header className="topbar">
            <div className="topbar-start">
              <button
                id="workspace-navigation-trigger"
                className="sidebar-trigger"
                aria-label="Open navigation"
                aria-haspopup="dialog"
                aria-expanded={sidebarOpen}
                onClick={() => setSidebarOpen(true)}
              >
                <Menu size={21} />
              </button>
              <div className="mobile-brand">
                <Brand />
              </div>
              <div className="breadcrumb">
                Workspace <span>/</span>
                <strong>{current.title}</strong>
              </div>
            </div>
            <div className="inline-actions">
              <span className="private-label">
                <LockKeyhole size={13} />
                Private workspace
              </span>
              <Link
                href="/account"
                className="avatar small-avatar"
                aria-label="Open account"
              >
                {user!.email.slice(0, 2).toUpperCase()}
              </Link>
            </div>
          </header>
          <main className="dashboard">
            <div className="page-heading">
              <div>
                <span className="eyebrow">YOUR WORKSPACE</span>
                <h1>
                  {current.title}
                  <span>.</span>
                </h1>
                <p className="muted">{current.description}</p>
              </div>
              {current.view !== "account" && current.view !== "guide" && (
                <Button onClick={() => setUpload(true)}>
                  <Plus size={18} />
                  Upload document
                </Button>
              )}
            </div>
            <nav
              className="library-navigation workspace-page-navigation"
              aria-label="Document views"
            >
              {routes.slice(0, 3).map((route) => (
                <Link
                  key={route.href}
                  href={route.href}
                  aria-current={pathname === route.href ? "page" : undefined}
                >
                  {route.label}
                </Link>
              ))}
            </nav>
            {children}
            <footer className="workspace-footer">
              <span>
                <LockKeyhole size={12} />
                Private workspace. Intentional sharing.
              </span>
              <span>Folio · A considered space for your work</span>
            </footer>
          </main>
        </div>
        {upload && <Upload onClose={() => setUpload(false)} />}{" "}
        {selected && (
          <DocumentDetail
            key={selected.document.id}
            initial={selected.document}
            startSharing={selected.sharing}
            initialSharingTab={selected.tab}
            onClose={() => setSelected(null)}
          />
        )}
      </div>
    </Context.Provider>
  );
}
