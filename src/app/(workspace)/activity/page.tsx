import type { Metadata } from "next";
import { AuditLogs } from "@/components/audit-logs";
export const metadata: Metadata = { title: "Activity | Folio" };
export default function Page() {
  return (
    <section className="documents-section">
      <AuditLogs />
    </section>
  );
}
