// Every Rust command takes FLAT parameters named exactly as the keys sent here.
import { invoke } from "@tauri-apps/api/core";
import type { FoldersSnapshot } from "@/types/folders";

export const getFolders = () => invoke<FoldersSnapshot>("get_folders");

export const createFolder = (parentId: number | null, name: string, gameId: number | null) =>
  invoke<FoldersSnapshot>("create_folder", { parentId, name, gameId });

export const renameFolder = (id: number, name: string) =>
  invoke<FoldersSnapshot>("rename_folder", { id, name });

export const moveFolder = (id: number, parentId: number | null) =>
  invoke<FoldersSnapshot>("move_folder", { id, parentId });

export const deleteFolder = (id: number) => invoke<FoldersSnapshot>("delete_folder", { id });

export const setFolderMembership = (folderId: number, gameId: number, member: boolean) =>
  invoke<FoldersSnapshot>("set_folder_membership", { folderId, gameId, member });
