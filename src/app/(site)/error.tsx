"use client";

import { useRouter } from "next/navigation";
import { startTransition } from "react";
import StatusScreen from "@/components/site/StatusScreen";
import { ACTION_CLASS, ACTION_PRIMARY_CLASS } from "@/constants/canon/ui";
import { cn } from "@/utils/cn";

export default function ErrorScreen({ reset }: { reset: () => void }) {
  const router = useRouter();

  // `reset` alone re-renders the same failed server payload; the refresh asks for a new one.
  function retry() {
    startTransition(() => {
      router.refresh();
      reset();
    });
  }

  return (
    <StatusScreen message="This page did not load." role="alert" title="Something broke">
      <button
        className={cn(ACTION_CLASS, ACTION_PRIMARY_CLASS)}
        onClick={retry}
        type="button"
      >
        Try again
      </button>
    </StatusScreen>
  );
}
