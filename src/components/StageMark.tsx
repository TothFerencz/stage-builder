export default function StageMark() {
  return (
    <span aria-hidden="true" className="relative block h-7 w-7 shrink-0">
        <span className="absolute inset-0 rounded-lg bg-gradient-to-br from-fuchsia-500 via-violet-500 to-cyan-400 opacity-70 blur-md" />
        <span className="relative flex h-7 w-7 items-center justify-center rounded-lg bg-gradient-to-br from-fuchsia-500 via-violet-500 to-cyan-400">
          <svg viewBox="0 0 24 24" className="h-4 w-4 text-white" fill="currentColor">
            <path d="M12 3 4 21h3l5-11 5 11h3z" opacity=".9" />
          </svg>
        </span>
    </span>
  );
}
