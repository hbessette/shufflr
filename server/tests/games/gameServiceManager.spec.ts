import { describe, expect, it } from "vitest";
import { crazyEightsGameService } from "../../src/games/crazyEights.ts";

describe("GameService.view()", () => {
  it("throws when state is null", () => {
    expect(() => crazyEightsGameService.view(null, 0)).toThrowError("Game state does not exist");
  });

  it("throws when state is undefined", () => {
    expect(() => crazyEightsGameService.view(undefined, 0)).toThrowError(
      "Game state does not exist",
    );
  });

  it("returns a tagged view for valid state", () => {
    const { state } = crazyEightsGameService.create(["p1", "p2"]);
    const view = crazyEightsGameService.view(state, 0);
    expect(view.type).toBe("crazyEights");
  });
});
