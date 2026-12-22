import { requireUser } from "@/lib/auth/require-user";
import { fail, ok } from "@/lib/http/respond";
import { listDeletedEntries } from "@/services/log/entries-service";

/** The caller's recently deleted entries, the ones `POST /entries/:id/restore` can bring back. */
export async function GET(request: Request) {
  try {
    const { userId } = await requireUser(request);
    return ok(await listDeletedEntries(userId));
  } catch (error) {
    return fail(error);
  }
}
