import type { InfoRowProps } from "@/types/info/components";

/** One label and value of a detail-pane list (`<dl>`). */
export default function InfoRow({ label, children }: InfoRowProps) {
  return (
    <div className="info-row">
      <dt>{label}</dt>
      <dd>{children}</dd>
    </div>
  );
}
