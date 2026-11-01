import type { Metadata } from "next";
import { GuidePage } from "@/components/guide-page";
export const metadata: Metadata = { title: "Sharing guide | Folio" };
export default function Page() {
  return <GuidePage />;
}
