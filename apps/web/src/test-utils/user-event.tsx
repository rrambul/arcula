import type { ReactElement } from "react";
import { render, type RenderOptions } from "@testing-library/react";
import userEvent from "@testing-library/user-event";

type UserOptions = Parameters<typeof userEvent.setup>[0];

/**
 * Renders `ui` and returns a user-event instance created before the render, as
 * user-event advises. Await every `user.*` call. With fake timers pass
 * `{ user: { advanceTimers: vi.advanceTimersByTime } }`, or user-event waits on a
 * clock that never moves.
 */
export function renderWithUser(
  ui: ReactElement,
  { user: userOptions, ...renderOptions }: RenderOptions & { user?: UserOptions } = {},
) {
  const user = userEvent.setup(userOptions);
  return { user, ...render(ui, renderOptions) };
}
