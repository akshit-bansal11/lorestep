import { ALL_VIEW } from "@/constants/library";
import type { Folder } from "@/types/folders";
import type { View } from "@/types/library";
import { isViewId } from "./is-view-id";

const FOLDER_PREFIX = "folder:";
const FOLDER_VIEW_RE = /^folder:[1-9]\d{0,14}$/;

export function encodeView(view: View): string {
  return view.kind === "smart" ? view.id : `${FOLDER_PREFIX}${view.id}`;
}

export function decodeView(raw: string): View | null {
  if (isViewId(raw)) return { kind: "smart", id: raw };
  if (!FOLDER_VIEW_RE.test(raw)) return null;
  return { kind: "folder", id: Number(raw.slice(FOLDER_PREFIX.length)) };
}

export function resolveView(view: View, folders: readonly Folder[]): View {
  if (view.kind === "smart") return view;
  return folders.some((folder) => folder.id === view.id) ? view : ALL_VIEW;
}
