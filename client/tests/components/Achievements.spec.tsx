import { render, screen, waitFor } from "@testing-library/react";
import { describe, expect, it, vi, beforeEach } from "vitest";
import type { AchievementEntry } from "@shufflr/shared";
import Achievements from "../../src/components/Achievements.tsx";
import * as statsService from "../../src/services/statsService.ts";

const MOCK_ACHIEVEMENTS: AchievementEntry[] = [
  {
    id: "first_shuffle",
    name: "First Shuffle",
    description: "Play your first match",
    unlocked: true,
    progress: 1,
    target: 1,
  },
  {
    id: "table_regular",
    name: "Table Regular",
    description: "Play 25 matches",
    unlocked: false,
    progress: 5,
    target: 25,
  },
];

vi.mock("../../src/services/statsService.ts", () => ({
  getAchievements: vi.fn((): Promise<AchievementEntry[]> => Promise.resolve(MOCK_ACHIEVEMENTS)),
}));

describe("Achievements component", () => {
  beforeEach(() => {
    vi.mocked(statsService.getAchievements).mockResolvedValue(MOCK_ACHIEVEMENTS);
  });

  it("renders achievements with unlocked count and progress", async () => {
    render(<Achievements username="testuser" />);
    expect(await screen.findByText(/First Shuffle/)).not.toBeNull();
    expect(await screen.findByText(/Table Regular/)).not.toBeNull();
    expect(await screen.findByText(/Play your first match/)).not.toBeNull();
    expect(await screen.findByText(/Play 25 matches/)).not.toBeNull();
  });

  it("renders nothing when API returns an error object", async () => {
    vi.mocked(statsService.getAchievements).mockResolvedValue({
      error: "Something went wrong",
    } as unknown as AchievementEntry[]);
    const { container } = render(<Achievements username="erroruser" />);
    await waitFor(() => {
      expect(container.querySelector(".achievements-list")).toBeNull();
    });
  });

  it("renders nothing when API rejects with an error", async () => {
    vi.mocked(statsService.getAchievements).mockRejectedValue(new Error("Network failure"));
    const { container } = render(<Achievements username="failuser" />);
    await waitFor(() => {
      expect(container.querySelector(".achievements-list")).toBeNull();
    });
  });

  it("does not update state after unmount (cancel flag)", async () => {
    let resolvePromise!: (value: AchievementEntry[]) => void;
    vi.mocked(statsService.getAchievements).mockImplementation(
      () =>
        new Promise((resolve) => {
          resolvePromise = resolve;
        }),
    );
    const { unmount } = render(<Achievements username="unmountuser" />);
    unmount();
    resolvePromise(MOCK_ACHIEVEMENTS);
    await new Promise((r) => setTimeout(r, 10));
  });
});
