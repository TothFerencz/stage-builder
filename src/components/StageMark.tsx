export default function StageMark() {
  return (
    <span aria-hidden="true" className="block h-7 w-7 shrink-0">
      <svg viewBox="0 0 32 32" className="h-full w-full" fill="none">
        <rect x="1" y="1" width="30" height="30" rx="9" fill="#171513" stroke="#efe9df" strokeOpacity=".12" />
        <path d="M9 12v13m7-13v13m7-13v13" stroke="#8d857b" strokeWidth="1.5" strokeLinecap="round" />
        <rect x="6.5" y="17" width="5" height="3.5" rx="1.2" fill="#f2b13d" />
        <rect x="13.5" y="20.5" width="5" height="3.5" rx="1.2" fill="#22d3ee" />
        <rect x="20.5" y="14" width="5" height="3.5" rx="1.2" fill="#c4a7ff" />
        <circle cx="9" cy="8" r="1.8" fill="#f2b13d" />
        <circle cx="16" cy="8" r="1.8" fill="#22d3ee" />
        <circle cx="23" cy="8" r="1.8" fill="#c4a7ff" />
        <path d="M7 27h18" stroke="#efe9df" strokeOpacity=".45" strokeWidth="1.2" strokeLinecap="round" />
      </svg>
    </span>
  );
}
