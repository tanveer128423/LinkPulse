import { prisma } from "@/lib/prisma";
import { AppError } from "@/lib/api-response";
import { hashPassword, signSessionToken, verifyPassword } from "@/lib/auth";
import type { AuthUser } from "@/types";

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

export async function registerUser(input: {
  email: string;
  password: string;
  name: string | null;
}): Promise<{ user: AuthUser; token: string }> {
  const existing = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  });

  if (existing) {
    throw new AppError(409, "An account with this email already exists.", "EMAIL_IN_USE");
  }

  const passwordHash = await hashPassword(input.password);

  const user = await prisma.user.create({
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

  // Always return the same error message to prevent account enumeration
  if (!user) {
    throw new AppError(401, "Invalid email or password.", "INVALID_CREDENTIALS");
  }

  const valid = await verifyPassword(input.password, user.passwordHash);
  if (!valid) {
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
