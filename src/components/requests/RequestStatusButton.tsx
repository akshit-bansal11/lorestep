"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { LOG_SECONDARY_CLASS } from "@/constants/log/classes";
import { INBOX_COPY } from "@/constants/requests/copy";
import { changeRequestStatus } from "@/lib/api/requests-client";
import type { RequestStatus } from "@/types/requests/request";
import { cn } from "@/utils/cn";

interface RequestStatusButtonProps {
  id: string;
  status: RequestStatus;
}

export default function RequestStatusButton({ id, status }: RequestStatusButtonProps) {
  const router = useRouter();
  const [saving, setSaving] = useState(false);
  const [failed, setFailed] = useState(false);

  async function toggle() {
    setSaving(true);
    setFailed(false);
    const result = await changeRequestStatus(id, status === "open" ? "done" : "open");
    setSaving(false);
    if (result.ok) router.refresh();
    else setFailed(true);
  }

  return (
    <div className="flex items-center gap-3">
      <button className={LOG_SECONDARY_CLASS} disabled={saving} onClick={toggle} type="button">
        {saving ? INBOX_COPY.saving : status === "open" ? INBOX_COPY.markDone : INBOX_COPY.reopen}
      </button>
      <p className={cn("text-[13px] text-danger", !failed && "sr-only")} role="alert">
        {failed ? INBOX_COPY.failed : null}
      </p>
    </div>
  );
}
