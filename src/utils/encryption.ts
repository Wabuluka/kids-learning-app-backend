import bcrypt from "bcrypt";
import crypto from "crypto";
import { ENV } from "../config/env";

export class EncryptionUtil {
  /**
   * Hash a PIN code
   */
  static async hashPin(pin: string): Promise<string> {
    const rounds = parseInt(ENV.BCRYPT_ROUNDS);
    const salt = await bcrypt.genSalt(rounds);
    return bcrypt.hash(pin, salt);
  }
  /**
   * Verify a PIN code
   */
  static async verifyPin(pin: string, hashedPin: string): Promise<Boolean> {
    return bcrypt.compare(pin, hashedPin);
  }
  /**
   * Generate a secure random session token
   */
  static async generateSessionToken(): Promise<string> {
    return crypto.randomBytes(32).toString("hex");
  }
  /**
   * Generate a secure random string
   */
  static generateRandomString(length: number = 32): string {
    return crypto.randomBytes(length).toString("hex");
  }
}
