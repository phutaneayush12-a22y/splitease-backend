import bcrypt from "bcryptjs";
import jwt from "jsonwebtoken";
import type { Types } from "mongoose";
import type { z } from "zod";
import type { JwtConfig } from "../../config/env.js";
import { JWT_ALGORITHM } from "../../constants/api.constants.js";
import { userRepository } from "../../repositories/user.repository.js";
import { ApiError } from "../../utils/api-error.js";
import type { loginBody, registerBody } from "../../validators/auth.validator.js";

const BCRYPT_ROUNDS = 12;
// Compare against a fixed valid bcrypt hash when an account is absent.
const DUMMY_HASH = "$2b$12$LQv3c1yqBWVHxkd0LHAkCOYH3JuhX3Q0RjxDSRc18ppk7tYIfQdP6";

export function publicUser(user: { _id: Types.ObjectId; name: string; email: string }) {
  return { id: user._id.toString(), name: user.name, email: user.email };
}

function signIn(user: Parameters<typeof publicUser>[0], config: JwtConfig) {
  const profile = publicUser(user);
  const token = jwt.sign({}, config.secret, {
    algorithm: JWT_ALGORITHM, subject: profile.id, expiresIn: config.expiresIn,
  });
  return { user: profile, token };
}

export async function register(input: z.output<typeof registerBody>, config: JwtConfig) {
  const { name, email, password } = input;
  const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);
  return signIn(await userRepository.create({ name, email, passwordHash }), config);
}

export async function login(input: z.output<typeof loginBody>, config: JwtConfig) {
  const user = await userRepository.findForLogin(input.email);
  const matches = await bcrypt.compare(input.password, user?.passwordHash ?? DUMMY_HASH);
  if (!user || !matches) throw new ApiError(401, "Invalid email or password.");
  return signIn(user, config);
}

export async function profile(userId: string) {
  const user = await userRepository.findById(userId);
  if (!user) throw new ApiError(404, "User not found.");
  return publicUser(user);
}
