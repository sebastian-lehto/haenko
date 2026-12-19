import { describe, expect, it } from "vitest";

import { isAllowedOwnerEmail } from "./owner-policy";

describe("owner email policy", () => {
  it("allows only the configured owner email", () => {
    expect(
      isAllowedOwnerEmail(
        "Sebastian.Lehto@gmail.com",
        "sebastian.lehto@gmail.com",
      ),
    ).toBe(true);
    expect(
      isAllowedOwnerEmail(
        "other@example.invalid",
        "sebastian.lehto@gmail.com",
      ),
    ).toBe(false);
  });
});
