"use client";
import { LockKeyhole, ShieldCheck, LogOut } from "lucide-react";
import { useSession } from "./providers";
import { useAction } from "./use-action";
import { Button, ErrorBox } from "./ui";
import { date } from "@/lib/utils";
export function AccountPage() {
  const { user, logout } = useSession();
  const action = useAction();
  return (
    <section className="workspace-info-card">
      {" "}
      <div className="account-email">
        <span className="avatar">{user!.email.slice(0, 2).toUpperCase()}</span>
        <div>
          <strong>@{user!.username}</strong>
          <p className="muted">{user!.email}</p>
          <p className="muted">Member since {date(user!.createdAt)}</p>
        </div>
      </div>
      <div className="account-sharing-note">
        <ShieldCheck size={20} />
        <div>
          <strong>Findable by username. Private by default.</strong>
          <p>
            Share directly with selected people, or create a public link. Your
            uploads stay private until you grant access.
          </p>
        </div>
      </div>
      <div className="account-session">
        <LockKeyhole size={17} />
        <p>
          Sessions last 30 days. Signing out ends your sessions on all devices.
        </p>
      </div>
      <ErrorBox error={action.error} />
      <Button
        variant="secondary"
        busy={action.busy}
        onClick={() => void action.run(logout)}
      >
        <LogOut size={16} />
        Sign out
      </Button>
    </section>
  );
}
