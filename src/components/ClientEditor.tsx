"use client";

import dynamic from "next/dynamic";
import { Suspense } from "react";

// The renderers only run in the browser – load the editor without server-side rendering.
const Editor = dynamic(() => import("./Editor"), {
  ssr: false,
  loading: () => (
    <div className="flex h-dvh items-center justify-center bg-[#09090a] text-sm text-zinc-500">Loading stage…</div>
  ),
});

export default function ClientEditor() {
  return (
    <Suspense>
      <Editor />
    </Suspense>
  );
}
