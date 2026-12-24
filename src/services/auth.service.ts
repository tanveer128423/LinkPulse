import { prisma } from "@/lib/prisma";
import { AppError } from "@/lib/api-response";
import { hashPassword, signSessionToken, verifyPassword } from "@/lib/auth";
import type { AuthUser } from "@/types";

// Precomputed valid bcrypt hash (cost 10) for constant-time comparison when user does not exist.
const DUMMY_PASSWORD_HASH = "$2b$10$CwTycUXWue0Thq9StjUM0uJ8u1q7oX0s4g2fW0p0S1h3g3v5s7h8e";

function toAuthUser(user: {
  id: string;
  email: string;
  name: string | null;
  createdAt: Date;
}): AuthUser {
  return {
    id: user.id,
    email: user.email,
    name: user.name,
    createdAt: user.createdAt.toISOString(),
  };
}

function isUniqueConstraintError(error: unknown): boolean {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code: unknown }).code === "P2002"
  );
}

export function isDemoEmail(email: string): boolean {
  return email.endsWith("@demo.invalid");
}

export async function registerUser(input: {
  email: string;
  password: string;
  name: string | null;
}): Promise<{ user: AuthUser; token: string }> {
  const passwordHash = await hashPassword(input.password);

  let user: { id: string; email: string; name: string | null; createdAt: Date };
  try {
    user = await prisma.user.create({
      data: {
        email: input.email,
        passwordHash,
        name: input.name,
      },
      select: {
        id: true,
        email: true,
        name: true,
        createdAt: true,
      },
    });
  } catch (error) {
    if (isUniqueConstraintError(error)) {
      throw new AppError(409, "An account with this email already exists.", "EMAIL_IN_USE");
    }
    throw error;
  }

  const token = await signSessionToken({
    userId: user.id,
    email: user.email,
    name: user.name,
  });

  return { user: toAuthUser(user), token };
}

export async function loginUser(input: {
  email: string;
  password: string;
}): Promise<{ user: AuthUser; token: string }> {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
    select: {
      id: true,
      email: true,
      name: true,
      passwordHash: true,
      createdAt: true,
    },
  });

  // Always run bcrypt verification to equalize response latency and prevent email enumeration
  const hashToCheck = user?.passwordHash ?? DUMMY_PASSWORD_HASH;
  const valid = await verifyPassword(input.password, hashToCheck);

  if (!user || !valid) {
    throw new AppError(401, "Invalid email or password.", "INVALID_CREDENTIALS");
  }

  const token = await signSessionToken({
    userId: user.id,
    email: user.email,
    name: user.name,
  });

  return { user: toAuthUser(user), token };
}

export async function getUserProfile(userId: string): Promise<AuthUser> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      name: true,
      createdAt: true,
    },
  });

  if (!user) {
    throw new AppError(404, "User account not found.", "NOT_FOUND");
  }

  return toAuthUser(user);
}

export async function updateUserProfile(
  userId: string,
  input: { name: string | null },
): Promise<{ user: AuthUser; token: string }> {
  const updated = await prisma.user.update({
    where: { id: userId },
    data: { name: input.name },
    select: {
      id: true,
      email: true,
      name: true,
      createdAt: true,
    },
  });

  const token = await signSessionToken({
    userId: updated.id,
    email: updated.email,
    name: updated.name,
  });

  return { user: toAuthUser(updated), token };
}

export async function changeUserPassword(
  userId: string,
  input: { currentPassword: string; newPassword: string },
): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      passwordHash: true,
    },
  });

  if (!user) {
    throw new AppError(404, "User account not found.", "NOT_FOUND");
  }

  if (isDemoEmail(user.email)) {
    throw new AppError(
      403,
      "Password cannot be changed for a temporary demo workspace.",
      "DEMO_ACCOUNT_RESTRICTED",
    );
  }

  const valid = await verifyPassword(input.currentPassword, user.passwordHash);
  if (!valid) {
    throw new AppError(401, "Current password is incorrect.", "INVALID_PASSWORD");
  }

  const newHash = await hashPassword(input.newPassword);
  await prisma.user.update({
    where: { id: user.id },
    data: { passwordHash: newHash },
  });
}

export async function deleteUserAccount(
  userId: string,
  input: { password: string },
): Promise<void> {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    select: {
      id: true,
      email: true,
      passwordHash: true,
    },
  });

  if (!user) {
    throw new AppError(404, "User account not found.", "NOT_FOUND");
  }

  // Require current password for real accounts; private demo workspaces have a random unshown password
  if (!isDemoEmail(user.email)) {
    if (!input.password) {
      throw new AppError(400, "Enter your current password to delete your account.", "PASSWORD_REQUIRED");
    }
    const valid = await verifyPassword(input.password, user.passwordHash);
    if (!valid) {
      throw new AppError(401, "Current password is incorrect.", "INVALID_PASSWORD");
    }
  }

  // Cascade deletes all short_links and click_events owned by this user
  await prisma.user.delete({ where: { id: user.id } });
}
