"use client";
import { useRouter } from "next/navigation";
import { OutgoingDocuments } from "./outgoing-documents";
import { useWorkspace } from "./workspace-shell";
export function SharedDocumentsPage() {
  const { openDocument } = useWorkspace();
  const router = useRouter();
  return (
    <section className="documents-section">
      <OutgoingDocuments
        onOpen={openDocument}
        onShowAll={() => router.push("/documents")}
      />
    </section>
  );
}
