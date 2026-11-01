import type { Metadata } from "next";
import { DocumentLibrary } from "@/components/document-library";
export const metadata: Metadata = { title: "Documents | Folio" };
export default function Page() {
  return <DocumentLibrary />;
}
