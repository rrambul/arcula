import { Suspense } from "react";
import { GoogleDriveCallback } from "@/features/google-drive";

/** Google's OAuth redirect target. useSearchParams() requires a Suspense boundary in Next 15. */
export default function GoogleDriveCallbackPage() {
  return (
    <Suspense>
      <GoogleDriveCallback />
    </Suspense>
  );
}
