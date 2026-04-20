import { describe, expect, test } from "bun:test";
import {
  slugify,
  validateSlug,
  ValidationError,
  validateThreadType,
  requireNonEmpty,
} from "../src/engine/validate.ts";

describe("validate", () => {
  test("valid slugs pass", () => {
    expect(validateSlug("medical.prior-auth.bcbs-2026-04")).toBe(
      "medical.prior-auth.bcbs-2026-04",
    );
  });

  test("invalid slugs throw with useful message", () => {
    expect(() => validateSlug("Has Spaces And UPPER")).toThrow(ValidationError);
    expect(() => validateSlug("foo/bar")).toThrow(ValidationError);
    expect(() => validateSlug("")).toThrow(ValidationError);
    expect(() => validateSlug("null")).toThrow(ValidationError);
  });

  test("slugify collapses garbage into a slug", () => {
    expect(slugify("BCBS prior-auth!! Q2/2026")).toMatch(/^bcbs-prior-auth-q2-2026$/);
  });

  test("thread type validation rejects unknowns", () => {
    expect(() => validateThreadType("bogus")).toThrow(ValidationError);
    expect(validateThreadType("medical")).toBe("medical");
  });

  test("requireNonEmpty rejects blank and oversize", () => {
    expect(() => requireNonEmpty("", "x")).toThrow(ValidationError);
    expect(() => requireNonEmpty("   ", "x")).toThrow(ValidationError);
    expect(requireNonEmpty("hi", "x")).toBe("hi");
  });
});
