import type { useLaunchController } from "@/client/features/audit/launch/useLaunchController";

/** A changed field clears the error the last submit left on the form. */
export function clearSubmitError(
  launchForm: ReturnType<typeof useLaunchController>["launchForm"],
) {
  if (launchForm.state.errorMap.onSubmit) {
    launchForm.setErrorMap({ onSubmit: undefined });
  }
}
