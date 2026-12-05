"use client";

import { create } from "zustand";

/** One in-app question (replaces the browser's confirm() popup). */
export interface ConfirmRequest {
  title: string;
  body?: string;
  /** Label of the confirming button. */
  ok?: string;
  cancel?: string;
  /** Red confirming button: deleting, replacing, losing work. */
  danger?: boolean;
  resolve: (yes: boolean) => void;
}

export const useConfirm = create<{ req: ConfirmRequest | null }>(() => ({ req: null }));

/** Asks in a modal; resolves true when the user confirms. A newer question cancels an open one. */
export function askConfirm(q: Omit<ConfirmRequest, "resolve">): Promise<boolean> {
  return new Promise((resolve) => {
    useConfirm.getState().req?.resolve(false);
    useConfirm.setState({ req: { ...q, resolve } });
  });
}

export function answerConfirm(yes: boolean) {
  const r = useConfirm.getState().req;
  if (!r) return;
  useConfirm.setState({ req: null });
  r.resolve(yes);
}
