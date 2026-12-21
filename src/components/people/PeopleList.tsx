import Image from "next/image";

import type { MetadataPerson } from "@/types/metadata/person";

interface PeopleListProps {
  people: readonly MetadataPerson[];
}

function initialsOf(name: string): string {
  const parts = name.trim().split(/\s+/).filter(Boolean);
  if (parts.length === 0) return "?";
  if (parts.length === 1) return (parts[0] ?? "").slice(0, 2).toUpperCase();
  return `${parts[0]?.[0] ?? ""}${parts[parts.length - 1]?.[0] ?? ""}`.toUpperCase();
}

/** Compact list of cast, crew, characters, voice actors or companies with portraits/initials. */
export default function PeopleList({ people }: PeopleListProps) {
  const seen = new Map<string, number>();
  const keyed = people.map((person) => {
    const base = `${person.name}|${person.role}`;
    const count = seen.get(base) ?? 0;
    seen.set(base, count + 1);
    return { person, key: `${base}|${count}` };
  });
  return (
    <ul className="m-0 grid list-none grid-cols-1 gap-x-4 gap-y-2 p-0 sm:grid-cols-2">
      {keyed.map(({ person, key }) => (
        <li className="flex min-w-0 items-center gap-2.5" key={key}>
          {person.image !== null ? (
            <span className="relative block size-10 shrink-0 overflow-hidden rounded-full bg-raise">
              <Image
                alt=""
                className="object-cover"
                fill
                loading="lazy"
                referrerPolicy="no-referrer"
                sizes="40px"
                src={person.image}
                unoptimized
              />
            </span>
          ) : (
            <span
              aria-hidden="true"
              className="flex size-10 shrink-0 items-center justify-center rounded-full bg-raise font-semibold text-[13px] text-muted"
            >
              {initialsOf(person.name)}
            </span>
          )}
          <div className="min-w-0">
            <b className="block truncate font-medium text-[13px] text-ink">{person.name}</b>
            <span className="block truncate text-[12px] text-muted">{person.role}</span>
          </div>
        </li>
      ))}
    </ul>
  );
}
