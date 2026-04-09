import bcrypt from "bcryptjs";
import { env } from "../config/env.js";
import { Errors } from "../lib/errors.js";
import { signToken } from "../lib/jwt.js";
import { toUserDTO, userRepo } from "../repositories/userRepo.js";
import type { LoginInput, RegisterInput } from "../schemas/index.js";
import type { AuthResponseDTO } from "../types/dto.js";

export const authService = {
  async register(input: RegisterInput): Promise<AuthResponseDTO> {
    const existing = await userRepo.findByUsername(input.username);
    if (existing) throw Errors.conflict("Username already taken");

    const passwordHash = await bcrypt.hash(input.password, env.BCRYPT_ROUNDS);
    const user = await userRepo.create({
      username: input.username,
      passwordHash,
      displayName: input.displayName,
    });

    const dto = toUserDTO(user);
    const token = signToken({ sub: dto._id, username: dto.username });
    return { token, user: dto };
  },

  async login(input: LoginInput): Promise<AuthResponseDTO> {
    const user = await userRepo.findByUsernameWithPassword(input.username);
    if (!user) throw Errors.unauthorized("Invalid credentials");
    const ok = await bcrypt.compare(input.password, (user as any).passwordHash);
    if (!ok) throw Errors.unauthorized("Invalid credentials");

    const dto = toUserDTO(user);
    const token = signToken({ sub: dto._id, username: dto.username });
    return { token, user: dto };
  },

  async me(userId: string) {
    const user = await userRepo.findById(userId);
    if (!user) throw Errors.unauthorized();
    return toUserDTO(user);
  },
};
