import { describe, expect, test } from "vitest";
import { clientKey } from "./http";
import { createRateLimiter } from "./rate-limit";

describe("holding up under a flood", () => {
  test("a flood of made-up addresses does not shut a real visitor out", () => {
    const limiter = createRateLimiter(2, 60_000);
    for (let index = 0; index < 6000; index += 1) limiter.check(`made-up-${index}`, 1000);
    expect(limiter.check("real visitor", 1000)).toBe(true);
    expect(limiter.check("real visitor", 1000)).toBe(true);
    expect(limiter.check("real visitor", 1000)).toBe(false);
  });

  test("the address the platform vouches for wins over one the sender can set", () => {
    const request = new Request("http://localhost/api/assistant", {
      headers: { "x-vercel-forwarded-for": "203.0.113.7", "x-real-ip": "10.9.9.9", "x-forwarded-for": "198.51.100.1" },
    });
    expect(clientKey(request)).toBe("203.0.113.7");
    expect(clientKey(new Request("http://localhost/", { headers: { "x-real-ip": "10.9.9.9" } }))).toBe("10.9.9.9");
    expect(clientKey(new Request("http://localhost/"))).toBe("unknown");
  });
});
