import { describe, expect, it } from "vitest";
import {
  changePasswordSchema,
  deleteAccountSchema,
  updateProfileSchema,
} from "@/lib/validators";

describe("updateProfileSchema", () => {
  it("trims valid names and turns empty string into null", () => {
    expect(updateProfileSchema.parse({ name: "  Alex Morgan  " }).name).toBe("Alex Morgan");
    expect(updateProfileSchema.parse({ name: "   " }).name).toBeNull();
    expect(updateProfileSchema.parse({ name: null }).name).toBeNull();
  });

  it("rejects names longer than 100 characters", () => {
    expect(() => updateProfileSchema.parse({ name: "a".repeat(101) })).toThrow();
  });
});

describe("changePasswordSchema", () => {
  it("accepts a distinct valid password within 72 UTF-8 bytes", () => {
    const parsed = changePasswordSchema.parse({
      currentPassword: "OldPassword123!",
      newPassword: "NewStrongPassword456!",
    });
    expect(parsed.newPassword).toBe("NewStrongPassword456!");
  });

  it("rejects identical current and new passwords", () => {
    expect(() =>
      changePasswordSchema.parse({
        currentPassword: "SamePassword123!",
        newPassword: "SamePassword123!",
      }),
    ).toThrow(/different/i);
  });

  it("rejects short or >72-byte passwords", () => {
    expect(() =>
      changePasswordSchema.parse({
        currentPassword: "OldPassword123!",
        newPassword: "short",
      }),
    ).toThrow();

    expect(() =>
      changePasswordSchema.parse({
        currentPassword: "OldPassword123!",
        newPassword: "😀".repeat(25),
      }),
    ).toThrow(/72 bytes/i);
  });
});

describe("deleteAccountSchema", () => {
  it("requires exact DELETE confirmation literal", () => {
    expect(deleteAccountSchema.parse({ confirmation: "DELETE" }).confirmation).toBe("DELETE");
    expect(() => deleteAccountSchema.parse({ confirmation: "delete" })).toThrow();
    expect(() => deleteAccountSchema.parse({ confirmation: "" })).toThrow();
  });
});
