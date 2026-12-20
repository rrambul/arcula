"use client";

import { useCallback, useMemo, useRef, useState } from "react";

/** Dialog name → what it opens on (`undefined` for a dialog with no target, like "create"). */
export type DialogMap = Record<string, unknown>;

/** The open dialog: its name and target, as one value. */
export type OpenDialog<M extends DialogMap> = {
  [K in keyof M]: { kind: K; target: M[K] };
}[keyof M];

export interface DialogState<M extends DialogMap> {
  /** The open dialog, or null when none is. */
  current: OpenDialog<M> | null;
  /** Open `kind` (closing whichever was open), on `target` when the dialog takes one. */
  open: <K extends keyof M>(kind: K, ...target: M[K] extends undefined ? [] : [M[K]]) => void;
  /** Close the dialog if it is one of `kinds`; another dialog opened since stays open. */
  close: (...kinds: (keyof M)[]) => void;
  isOpen: (kind: keyof M) => boolean;
  /** The target `kind` is open on, or null when that dialog isn't open. */
  targetOf: <K extends keyof M>(kind: K) => M[K] | null;
  /** A stable `onClose` for the dialog(s) `kinds`. */
  onClose: (...kinds: (keyof M)[]) => () => void;
  /** A stable `onOpenChange` for the dialog(s) `kinds`: closing it closes only them. */
  onOpenChange: (...kinds: (keyof M)[]) => (open: boolean) => void;
}

/**
 * Which of a page's dialogs is open, and on what. One state instead of a
 * `showCreate` flag plus an `editTarget`/`deleteTarget`/… per dialog: a page
 * shows one modal at a time, and a single value can't hold two open at once.
 *
 * Each dialog closes through handlers bound to its own kind, so a dialog that
 * closes late (a delete whose request finishes after the user moved on) can't
 * close the dialog opened since.
 *
 * ```ts
 * const dialog = useDialogState<{ create: undefined; edit: Fund; delete: Fund }>();
 * dialog.open("edit", fund);
 * <FundFormDialog fund={dialog.targetOf("edit")} onOpenChange={dialog.onOpenChange("edit")} />
 * <DeleteFundDialog target={dialog.targetOf("delete")} onClose={dialog.onClose("delete")} />
 * ```
 */
export function useDialogState<M extends DialogMap>(): DialogState<M> {
  const [current, setCurrent] = useState<OpenDialog<M> | null>(null);

  const open = useCallback(
    <K extends keyof M>(kind: K, ...target: M[K] extends undefined ? [] : [M[K]]) =>
      setCurrent({ kind, target: target[0] } as OpenDialog<M>),
    [],
  );
  const close = useCallback(
    (...kinds: (keyof M)[]) => setCurrent((c) => (c && kinds.includes(c.kind) ? null : c)),
    [],
  );

  // Handlers are cached per set of kinds so dialogs get the same function every render.
  const closers = useRef(new Map<string, () => void>());
  const openChangers = useRef(new Map<string, (open: boolean) => void>());
  const onClose = useCallback(
    (...kinds: (keyof M)[]) => {
      const key = kinds.map(String).join("|");
      let handler = closers.current.get(key);
      if (!handler) {
        handler = () => close(...kinds);
        closers.current.set(key, handler);
      }
      return handler;
    },
    [close],
  );
  const onOpenChange = useCallback(
    (...kinds: (keyof M)[]) => {
      const key = kinds.map(String).join("|");
      let handler = openChangers.current.get(key);
      if (!handler) {
        handler = (next: boolean) => {
          if (!next) close(...kinds);
        };
        openChangers.current.set(key, handler);
      }
      return handler;
    },
    [close],
  );

  return useMemo(
    () => ({
      current,
      open,
      close,
      onClose,
      onOpenChange,
      isOpen: (kind) => current?.kind === kind,
      targetOf: <K extends keyof M>(kind: K) =>
        current?.kind === kind ? ((current.target ?? null) as M[K] | null) : null,
    }),
    [current, open, close, onClose, onOpenChange],
  );
}
