import bcrypt from "bcryptjs";
import { env } from "../config/env.js";
import { Errors } from "../lib/errors.js";
import { signToken, verifyToken } from "../lib/jwt.js";
import { sendResetEmail } from "../lib/mailer.js";
import { Message } from "../models/Message.js";
import { ReadReceipt } from "../models/ReadReceipt.js";
import { Room } from "../models/Room.js";
import { toUserDTO, userRepo } from "../repositories/userRepo.js";
import type {
  DeleteAccountInput,
  ForgotPasswordInput,
  LoginInput,
  RegisterInput,
  ResetPasswordInput,
  UpdateProfileInput,
} from "../schemas/index.js";
import type { AuthResponseDTO } from "../types/dto.js";

export const authService = {
  async register(input: RegisterInput): Promise<AuthResponseDTO> {
    const existing = await userRepo.findByUsername(input.username);
    if (existing) throw Errors.conflict("Username already taken");

    const existingEmail = await userRepo.findByEmail(input.email);
    if (existingEmail) throw Errors.conflict("Email already in use");

    const passwordHash = await bcrypt.hash(input.password, env.BCRYPT_ROUNDS);
    const user = await userRepo.create({
      username: input.username,
      email: input.email,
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

  async forgotPassword(input: ForgotPasswordInput): Promise<void> {
    const user = await userRepo.findByEmail(input.email);
    // Always return success to avoid email enumeration
    if (!user) return;

    const resetToken = signToken(
      { sub: String(user._id), username: user.username },
      "15m"
    );
    await sendResetEmail(input.email, resetToken);
  },

  async resetPassword(input: ResetPasswordInput): Promise<void> {
    let payload;
    try {
      payload = verifyToken(input.token);
    } catch {
      throw Errors.badRequest("Invalid or expired reset token");
    }

    const passwordHash = await bcrypt.hash(input.password, env.BCRYPT_ROUNDS);
    const result = await userRepo.updatePassword(payload.sub, passwordHash);
    if (!result.modifiedCount) throw Errors.notFound("User not found");
  },

  async updateProfile(userId: string, input: UpdateProfileInput) {
    const updated = await userRepo.updateProfile(userId, {
      ...(input.displayName !== undefined ? { displayName: input.displayName } : {}),
      ...(input.avatar !== undefined ? { avatar: input.avatar } : {}),
    });
    if (!updated) throw Errors.notFound("User not found");
    return toUserDTO(updated);
  },

  async deleteAccount(userId: string, input: DeleteAccountInput): Promise<void> {
    const user = await userRepo.findByUsernameWithPassword(
      (await userRepo.findById(userId))?.username ?? ""
    );
    if (!user) throw Errors.notFound("User not found");

    const ok = await bcrypt.compare(input.password, (user as any).passwordHash);
    if (!ok) throw Errors.unauthorized("Incorrect password");

    // Cascade: soft-delete messages, remove receipts, pull from rooms, delete user
    await Message.updateMany(
      { authorId: userId },
      { $set: { deletedAt: new Date(), body: "[deleted]" } }
    );
    await ReadReceipt.deleteMany({ userId });
    await Room.updateMany(
      { members: userId },
      { $pull: { members: userId } }
    );
    await userRepo.deleteById(userId);
  },
};
