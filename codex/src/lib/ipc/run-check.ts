// One of the lib/ipc files, the only place that imports @tauri-apps/api.
import { invoke } from "@tauri-apps/api/core";
import type { RunCheckResult } from "@/types/run-check";

export const runCheck = (id: number) => invoke<RunCheckResult>("run_check", { id });
