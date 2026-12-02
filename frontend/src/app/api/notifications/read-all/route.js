import { requireRole } from "@/lib/require-role";
import { serviceResponse } from "@/lib/service-response";
import { markAllAsRead } from "@revolab/backend/services/notifications";

export async function POST() {
  const { session, response } = await requireRole();
  if (response) return response;
  return serviceResponse(await markAllAsRead(session.user.id));
}
