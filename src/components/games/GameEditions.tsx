import type { Edition } from "@/types/canon/canon";
import { cn } from "@/utils/cn";

interface GameEditionsProps {
  editions: readonly Edition[];
}

export default function GameEditions({ editions }: GameEditionsProps) {
  if (editions.length === 0) return null;

  return (
    <details className="group/editions text-left lg:max-w-72">
      <summary className="cursor-pointer list-none text-[11px] text-faint hover:text-ink lg:text-right [&::-webkit-details-marker]:hidden">
        Editions ({editions.length})
      </summary>
      <ul className="mt-2 flex flex-col gap-2">
        {editions.map((edition) => (
          <li
            className={cn("rounded-card p-2.5", edition.recommended ? "bg-raise" : "bg-canvas")}
            key={`${edition.name}-${edition.year}`}
          >
            <span className="flex items-baseline gap-2">
              <span
                className={cn(
                  "flex-1 text-[12px]",
                  edition.recommended ? "text-ink" : "text-muted",
                )}
              >
                {edition.recommended ? "✓ " : ""}
                {edition.name}
              </span>
              <span className="text-[10px] text-faint tabular-nums">{edition.year}</span>
            </span>
            <span className="mt-0.5 block text-[11px] text-faint leading-relaxed">
              {edition.platforms} — {edition.note}
            </span>
          </li>
        ))}
      </ul>
    </details>
  );
}
