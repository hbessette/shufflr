import { render, screen } from "@testing-library/react";
import { describe, expect, it } from "vitest";
import LoadingSpinner from "../../src/components/LoadingSpinner.tsx";

describe("LoadingSpinner", () => {
  it("renders centered when center=true", () => {
    const { container } = render(<LoadingSpinner center />);
    const wrap = container.querySelector(".loading-spinner-wrap");
    expect(wrap?.className).toContain("loading-spinner-wrap--center");
  });

  it("renders without center class when center=false", () => {
    const { container } = render(<LoadingSpinner center={false} />);
    const wrap = container.querySelector(".loading-spinner-wrap");
    expect(wrap?.className).not.toContain("loading-spinner-wrap--center");
  });

  it("uses custom size and label", () => {
    render(<LoadingSpinner size={48} label="Please wait" />);
    const spinner = screen.getByRole("status");
    expect(spinner.getAttribute("aria-label")).toBe("Please wait");
    expect(spinner.style.width).toBe("48px");
    expect(spinner.style.height).toBe("48px");
  });
});
