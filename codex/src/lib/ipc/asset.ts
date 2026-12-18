import { convertFileSrc } from "@tauri-apps/api/core";

/**
 * The asset-protocol URL of a cover file under Codex's covers folder (the only place the
 * protocol's scope allows). `rev` is the file's change time, so a replaced cover reloads.
 */
export function assetUrl(path: string, rev: number | null): string {
  const url = convertFileSrc(path);
  return rev === null ? url : `${url}?v=${rev}`;
}
