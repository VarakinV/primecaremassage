"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";

import { requireAdminForAction, ForbiddenError, UnauthenticatedError } from "@/lib/modules/auth/action-guards";
import { ClientConflictError, createClient, setClientActive, updateClient, createClientSchema, updateClientSchema } from "@/lib/modules/clients/clients";
import {
  ClientInvitationError,
  prepareClientInvitation,
  recordClientInvitationSent,
  revokeUndeliveredClientInvitation,
} from "@/lib/modules/clients/client-invitations";
import { sendClientInvitationEmail } from "@/lib/modules/notifications/client-invitation-email";
import { fieldErrorsFromZod } from "@/lib/validation/credentials";

export type ClientActionResult = {
  status: "idle" | "error" | "success";
  message?: string;
  fieldErrors?: Record<string, string>;
};

const idSchema = z.uuid("Invalid client");

function value(formData: FormData, key: string) {
  const item = formData.get(key);
  return typeof item === "string" ? item : "";
}

function failure(error: unknown): ClientActionResult {
  if (
    error instanceof UnauthenticatedError ||
    error instanceof ForbiddenError ||
    error instanceof ClientConflictError ||
    error instanceof ClientInvitationError
  ) {
    return { status: "error", message: error.message };
  }
  console.error("Client action failed", error instanceof Error ? error.name : "unknown error");
  return { status: "error", message: "Something went wrong. Please try again." };
}

function refreshClients() {
  revalidatePath("/admin/client");
  revalidatePath("/admin/audit");
}

export async function createClientAction(formData: FormData): Promise<ClientActionResult> {
  try {
    const actor = await requireAdminForAction();
    const parsed = createClientSchema.safeParse({
      firstName: value(formData, "firstName"),
      lastName: value(formData, "lastName"),
      email: value(formData, "email"),
      phone: value(formData, "phone"),
    });
    if (!parsed.success) {
      return {
        status: "error",
        message: "Check the highlighted fields.",
        fieldErrors: fieldErrorsFromZod(parsed.error),
      };
    }

    const client = await createClient(actor.user.id, parsed.data);
    refreshClients();
    return {
      status: "success",
      message: client.userId
        ? "Client added and linked to the existing verified account."
        : "Client added. Send an invitation when ready for them to create an account.",
    };
  } catch (error) {
    return failure(error);
  }
}

export async function updateClientAction(formData: FormData): Promise<ClientActionResult> {
  try {
    const actor = await requireAdminForAction();
    const id = idSchema.safeParse(value(formData, "id"));
    if (!id.success) return { status: "error", message: "Invalid client." };

    const parsed = updateClientSchema.safeParse({
      firstName: value(formData, "firstName"),
      lastName: value(formData, "lastName"),
      phone: value(formData, "phone"),
    });
    if (!parsed.success) {
      return {
        status: "error",
        message: "Check the highlighted fields.",
        fieldErrors: fieldErrorsFromZod(parsed.error),
      };
    }

    await updateClient(actor.user.id, id.data, parsed.data);
    refreshClients();
    return { status: "success", message: "Client details saved." };
  } catch (error) {
    return failure(error);
  }
}

export async function toggleClientActiveAction(formData: FormData): Promise<ClientActionResult> {
  try {
    const actor = await requireAdminForAction();
    const id = idSchema.safeParse(value(formData, "id"));
    if (!id.success) return { status: "error", message: "Invalid client." };
    const isActive = value(formData, "next") === "true";
    await setClientActive(actor.user.id, id.data, isActive);
    refreshClients();
    return { status: "success", message: isActive ? "Client activated." : "Client deactivated." };
  } catch (error) {
    return failure(error);
  }
}

export async function inviteClientAction(formData: FormData): Promise<ClientActionResult> {
  try {
    const actor = await requireAdminForAction();
    const id = idSchema.safeParse(value(formData, "id"));
    if (!id.success) return { status: "error", message: "Invalid client." };

    const invitation = await prepareClientInvitation(actor.user.id, id.data, true);
    if (invitation.kind === "account-exists") {
      refreshClients();
      return { status: "success", message: "This client already has an account. No invitation was sent." };
    }

    try {
      await sendClientInvitationEmail(invitation.email, invitation.firstName, invitation.url);
      await recordClientInvitationSent(actor.user.id, invitation.invitationId, invitation.clientProfileId);
    } catch (error) {
      await revokeUndeliveredClientInvitation(actor.user.id, invitation.invitationId, invitation.clientProfileId);
      console.error("Client invitation email failed", error instanceof Error ? error.name : "unknown error");
      refreshClients();
      return { status: "error", message: "The invitation could not be delivered. Try sending a new invitation." };
    }

    refreshClients();
    return { status: "success", message: `Account invitation sent to ${invitation.email}. It expires in 7 days.` };
  } catch (error) {
    return failure(error);
  }
}
