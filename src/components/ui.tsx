"use client";
import * as Dialog from "@radix-ui/react-dialog";
import { ArrowLeft, X, Loader2 } from "lucide-react";
import clsx from "clsx";
import {
  useId,
  useLayoutEffect,
  useRef,
  type ButtonHTMLAttributes,
  type ReactNode,
} from "react";
export function Button({
  children,
  className,
  variant = "primary",
  busy,
  ...props
}: ButtonHTMLAttributes<HTMLButtonElement> & {
  variant?: "primary" | "secondary" | "ghost" | "danger";
  busy?: boolean;
}) {
  return (
    <button
      className={clsx("button", variant, className)}
      {...props}
      disabled={props.disabled || busy}
    >
      {busy && <Loader2 size={16} className="spin" />}
      {children}
    </button>
  );
}
export function Modal({
  title,
  description,
  children,
  onClose,
  wide = false,
  footer,
  busy = false,
  icon,
  onBack,
  backLabel = "Back to document",
  className,
  viewKey,
}: {
  title: string;
  description?: string;
  children: ReactNode;
  onClose: () => void;
  wide?: boolean;
  footer?: ReactNode;
  busy?: boolean;
  icon?: ReactNode;
  onBack?: () => void;
  backLabel?: string;
  className?: string;
  viewKey?: string;
}) {
  const bodyId = useId();
  const bodyRef = useRef<HTMLDivElement>(null);
  const titleRef = useRef<HTMLHeadingElement>(null);
  const previousView = useRef(viewKey);
  useLayoutEffect(() => {
    if (previousView.current === viewKey) return;
    previousView.current = viewKey;
    if (bodyRef.current) bodyRef.current.scrollTop = 0;
    titleRef.current?.focus({ preventScroll: true });
  }, [viewKey]);
  return (
    <Dialog.Root
      open
      onOpenChange={(open) => {
        if (!open && !busy) onClose();
      }}
    >
      <Dialog.Portal>
        <Dialog.Overlay className="overlay" />
        <Dialog.Content
          className={clsx("modal", wide && "wide", className)}
          aria-busy={busy || undefined}
          onEscapeKeyDown={(event) => {
            if (busy) event.preventDefault();
          }}
          onInteractOutside={(event) => {
            if (busy) event.preventDefault();
          }}
        >
          <header className="modal-heading">
            <div className="modal-title-group">
              {onBack ? (
                <button
                  type="button"
                  className="modal-back"
                  aria-label={backLabel}
                  disabled={busy}
                  onClick={onBack}
                >
                  <ArrowLeft size={19} />
                </button>
              ) : icon ? (
                <span className="modal-header-icon">{icon}</span>
              ) : null}
              <div>
                <Dialog.Title
                  ref={titleRef}
                  tabIndex={viewKey ? -1 : undefined}
                >
                  {title}
                </Dialog.Title>
                <Dialog.Description className="muted">
                  {description ?? "Manage your document workspace."}
                </Dialog.Description>
              </div>
            </div>
            <Dialog.Close
              className="icon-button modal-close"
              aria-label="Close dialog"
              disabled={busy}
            >
              <X size={19} />
            </Dialog.Close>
          </header>
          <div className="modal-body" id={bodyId} ref={bodyRef}>
            {children}
          </div>
          {footer && (
            <footer className="modal-footer" aria-label="Dialog actions">
              {footer}
            </footer>
          )}
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
export function ErrorBox({ error }: { error: unknown }) {
  return error ? (
    <div role="alert" className="error-box">
      {error instanceof Error ? error.message : String(error)}
    </div>
  ) : null;
}
