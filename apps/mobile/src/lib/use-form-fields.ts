import { useCallback, useState } from "react";

/** Sets one field of a form's state object. */
export type SetFormField<T> = <K extends keyof T>(key: K, value: T[K]) => void;

interface FormFieldsState<T> {
  form: T;
  /** The `seedKey` the form was last built for, or null before any record. */
  seededKey: string | null;
  /** True once the user changed a field since the last seed. */
  touched: boolean;
}

/**
 * Holds a form's fields in one state object. `init` builds it on the first
 * render. With a `seedKey` (the id of the record being edited), `init` runs
 * again when the key changes: an edit whose record arrives after the first
 * render, or a different record. A refetch of the same record keeps the key,
 * so it never resets what the user typed, and once the user has changed a
 * field nothing re-seeds over their edits. `setField` keeps the same object
 * when the value is unchanged.
 */
export function useFormFields<T extends object>(init: () => T, seedKey?: string | null) {
  const [state, setState] = useState<FormFieldsState<T>>(() => ({
    form: init(),
    seededKey: seedKey ?? null,
    touched: false,
  }));

  // Adjust state during render (React's pattern for "reset on prop change").
  if (seedKey != null && seedKey !== state.seededKey && !state.touched) {
    setState({ form: init(), seededKey: seedKey, touched: false });
  }

  const setField = useCallback<SetFormField<T>>((key, value) => {
    setState((prev) =>
      Object.is(prev.form[key], value)
        ? prev
        : { ...prev, form: { ...prev.form, [key]: value }, touched: true },
    );
  }, []);
  return { form: state.form, setField };
}
