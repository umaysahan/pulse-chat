import { Router } from "express";
import { asyncHandler } from "../lib/asyncHandler.js";
import { requireAuth } from "../middleware/auth.js";
import { authLimiter } from "../middleware/rateLimit.js";
import { validate } from "../middleware/validate.js";
import {
  DeleteAccountSchema,
  ForgotPasswordSchema,
  LoginSchema,
  RegisterSchema,
  ResetPasswordSchema,
  UpdateProfileSchema,
} from "../schemas/index.js";
import { authService } from "../services/authService.js";

export const authRouter = Router();

authRouter.post(
  "/register",
  authLimiter,
  validate(RegisterSchema),
  asyncHandler(async (req, res) => {
    const result = await authService.register(req.body);
    res.status(201).json(result);
  })
);

authRouter.post(
  "/login",
  authLimiter,
  validate(LoginSchema),
  asyncHandler(async (req, res) => {
    const result = await authService.login(req.body);
    res.json(result);
  })
);

authRouter.get(
  "/me",
  requireAuth,
  asyncHandler(async (req, res) => {
    const user = await authService.me(req.auth!.sub);
    res.json(user);
  })
);

authRouter.post(
  "/forgot-password",
  authLimiter,
  validate(ForgotPasswordSchema),
  asyncHandler(async (req, res) => {
    await authService.forgotPassword(req.body);
    res.json({ message: "If that email exists, a reset link has been sent." });
  })
);

authRouter.post(
  "/reset-password",
  authLimiter,
  validate(ResetPasswordSchema),
  asyncHandler(async (req, res) => {
    await authService.resetPassword(req.body);
    res.json({ message: "Password has been reset successfully." });
  })
);

authRouter.patch(
  "/profile",
  requireAuth,
  validate(UpdateProfileSchema),
  asyncHandler(async (req, res) => {
    const user = await authService.updateProfile(req.auth!.sub, req.body);
    res.json(user);
  })
);

authRouter.delete(
  "/account",
  requireAuth,
  validate(DeleteAccountSchema),
  asyncHandler(async (req, res) => {
    await authService.deleteAccount(req.auth!.sub, req.body);
    res.status(204).send();
  })
);
