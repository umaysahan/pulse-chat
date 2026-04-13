import jwt, { type SignOptions } from "jsonwebtoken";
import { env } from "../config/env.js";
import { Errors } from "./errors.js";

export interface TokenPayload {
  sub: string; // user id
  username: string;
}

export function signToken(payload: TokenPayload, expiresIn?: string): string {
  const options: SignOptions = { expiresIn: (expiresIn ?? env.JWT_EXPIRES_IN) as SignOptions["expiresIn"] };
  return jwt.sign(payload, env.JWT_SECRET, options);
}

export function verifyToken(token: string): TokenPayload {
  try {
    const decoded = jwt.verify(token, env.JWT_SECRET) as TokenPayload;
    if (!decoded?.sub || !decoded?.username) {
      throw Errors.unauthorized("Malformed token payload");
    }
    return decoded;
  } catch {
    throw Errors.unauthorized("Invalid or expired token");
  }
}
