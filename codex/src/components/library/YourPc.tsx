import { YOUR_PC_HEADING } from "@/constants/run-check-copy";
import { formatMb } from "@/lib/library/format-mb";
import type { YourPcProps } from "@/types/library/run-check";

export default function YourPc({ hardware }: YourPcProps) {
  const rows: [string, string | null][] = [
    ["Processor", hardware.cpuName && `${hardware.cpuName} (${hardware.logicalCores} threads)`],
    ["Memory", hardware.ramMb === null ? null : formatMb(hardware.ramMb)],
    [
      "Graphics",
      hardware.gpuName &&
        (hardware.vramMb === null
          ? hardware.gpuName
          : `${hardware.gpuName} (${formatMb(hardware.vramMb)})`),
    ],
    ["Free storage", hardware.freeDiskMb === null ? null : formatMb(hardware.freeDiskMb)],
    ["Windows", hardware.windowsLabel],
  ];
  return (
    <div className="your-pc">
      <h4 className="check-tier-heading">{YOUR_PC_HEADING}</h4>
      <dl className="your-pc-list">
        {rows.map(([name, value]) => (
          <div key={name} className="your-pc-row">
            <dt>{name}</dt>
            <dd className="selectable">{value ?? "Not detected"}</dd>
          </div>
        ))}
      </dl>
    </div>
  );
}
