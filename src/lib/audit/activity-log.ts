import { createClient } from "@/lib/supabase/server";
import type { ActivityEntityType, Profile } from "@/types/database";

export interface LogActivityParams {
  actor: Pick<Profile, "id" | "full_name" | "email" | "role">;
  actionType: string;
  entityType: ActivityEntityType;
  entityId?: string | null;
  entityLabel: string;
  summary: string;
  oldValues?: Record<string, unknown> | null;
  newValues?: Record<string, unknown> | null;
}

export async function logAdminActivity(
  params: LogActivityParams
): Promise<void> {
  try {
    const supabase = await createClient();
    await supabase.from("activity_log").insert({
      actor_id: params.actor.id,
      actor_name: params.actor.full_name || params.actor.email,
      actor_email: params.actor.email,
      actor_role: params.actor.role,
      action_type: params.actionType,
      entity_type: params.entityType,
      entity_id: params.entityId ?? null,
      entity_label: params.entityLabel,
      summary: params.summary,
      old_values: params.oldValues ?? null,
      new_values: params.newValues ?? null,
    });
  } catch {
    // Non-blocking audit insert so primary mutations never fail if logging hiccups
  }
}
