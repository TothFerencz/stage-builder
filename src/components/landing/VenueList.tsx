import Link from "next/link";

export interface VenueItem {
  id: string;
  name: string;
  tagline: string;
}

/** Venue list: each row opens that stage in the studio. */
export default function VenueList({ venues }: { venues: VenueItem[] }) {
  return (
    <ul className="grid border-t border-[#1a1b24] sm:grid-cols-2 sm:gap-x-12">
      {venues.map((v) => (
        <li key={v.id}>
          <Link href={`/app?preset=${v.id}`} className="group flex items-baseline justify-between gap-6 border-b border-[#1a1b24] py-5">
            <span className="font-display text-[30px] font-light uppercase leading-none text-[#eef0f6] transition-colors duration-200 group-hover:text-[#22d3ee] sm:text-[34px]">
              {v.name}
            </span>
            <span className="hidden text-right text-[13px] text-[#5b5f72] lg:block">{v.tagline.split(" · ")[0]}</span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
