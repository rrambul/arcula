import { IconLoader2 as CircleNotch } from "@tabler/icons-react";
import { Button } from "@/components/ui/button";

/** The full-width submit button of an auth form, with a spinner while busy. */
export function AuthSubmitButton({
  loading,
  label,
  loadingLabel,
  disabled = false,
}: {
  loading: boolean;
  label: string;
  loadingLabel: string;
  disabled?: boolean;
}) {
  return (
    <Button type="submit" className="w-full" disabled={loading || disabled}>
      {loading && (
        <CircleNotch className="h-4 w-4 animate-spin motion-reduce:animate-none" aria-hidden />
      )}
      {loading ? loadingLabel : label}
    </Button>
  );
}
