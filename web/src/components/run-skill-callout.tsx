export function RunSkillCallout({ command }: { command: string }) {
  const slashCommand = command.startsWith("/") ? command : `/${command}`;

  return (
    <div className="not-prose mb-10 max-w-[46rem] rounded-2xl bg-deep px-5 py-5 text-white sm:px-7">
      <p className="text-[15px] text-white/75">Run this skill in your agent</p>
      <p className="mt-1.5 font-mono text-lg font-medium break-words text-mint">
        {slashCommand}
      </p>
    </div>
  );
}
