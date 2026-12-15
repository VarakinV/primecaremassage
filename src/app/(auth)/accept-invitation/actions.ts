"use server";

import { z } from "zod";

import { acceptClientInvitation, ClientInvitationError } from "@/lib/modules/clients/client-invitations";
import { fieldErrorsFromZod } from "@/lib/validation/credentials";
import { passwordConfirmationSchema } from "@/lib/validation/credentials";

export type AcceptInvitationResult = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Record<string, string>;
  email?: string;
};

const acceptInputSchema = passwordConfirmationSchema.extend({
  token: z.string().min(1, "Invitation token is missing").max(256),
});

export async function acceptInvitationAction(formData: FormData): Promise<AcceptInvitationResult> {
  const parsed = acceptInputSchema.safeParse({
    token: formData.get("token"),
    password: formData.get("password"),
    confirm: formData.get("confirm"),
  });
  if (!parsed.success) {
    return {
      status: "error",
      message: "Check the highlighted fields.",
      fieldErrors: fieldErrorsFromZod(parsed.error),
    };
  }

  try {
    const account = await acceptClientInvitation(parsed.data.token, parsed.data.password);
    return { status: "success", email: account.email };
  } catch (error) {
    if (error instanceof ClientInvitationError) return { status: "error", message: error.message };
    console.error("Client invitation acceptance failed", error instanceof Error ? error.name : "unknown error");
    return { status: "error", message: "We couldn't set up your account. Please ask the clinic to send a new invitation." };
  }
}
