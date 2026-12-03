import type { Metadata } from "next";
import ClientEditor from "@/components/ClientEditor";

export const metadata: Metadata = {
  title: "Studio – Stage Builder",
};

export default function StudioPage() {
  return (
    <div className="h-dvh overflow-hidden">
      <ClientEditor />
    </div>
  );
}
