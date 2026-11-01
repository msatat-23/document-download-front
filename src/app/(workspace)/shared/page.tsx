import type { Metadata } from "next";
import { SharedDocumentsPage } from "@/components/shared-documents-page";
export const metadata: Metadata = { title: "Shared by me | Folio" };
export default function Page() {
  return <SharedDocumentsPage />;
}
