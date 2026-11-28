import { z } from "zod";

export const signInSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
  password: z.string().min(6, "Password must be at least 6 characters"),
});
export type SignInInput = z.infer<typeof signInSchema>;

export const signUpSchema = signInSchema.extend({
  displayName: z.string().trim().min(1, "Enter your name").max(80),
});
export type SignUpInput = z.infer<typeof signUpSchema>;

/** "Forgot password": just the email — Supabase emails a reset link (see /reset-password). */
export const requestPasswordResetSchema = z.object({
  email: z.string().trim().email("Enter a valid email address"),
});
export type RequestPasswordResetInput = z.infer<typeof requestPasswordResetSchema>;

/** The /reset-password page, once a valid recovery session has been detected client-side. */
export const setNewPasswordSchema = z.object({
  newPassword: z.string().min(6, "Password must be at least 6 characters"),
});
export type SetNewPasswordInput = z.infer<typeof setNewPasswordSchema>;
