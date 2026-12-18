const MB_PER_GB = 1024;

/** 16384 becomes "16 GB", 1536 "1.5 GB", 512 "512 MB". */
export function formatMb(mb: number): string {
  if (mb < MB_PER_GB) return `${mb} MB`;
  return `${Number((mb / MB_PER_GB).toFixed(1))} GB`;
}
