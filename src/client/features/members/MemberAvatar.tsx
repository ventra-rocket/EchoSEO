/** The first letter of an address, standing in for a photo. */
export function MemberAvatar({ email }: { email: string }) {
  return (
    <span
      aria-hidden
      className="grid size-9 shrink-0 place-items-center rounded-full bg-muted text-[13px] font-semibold text-foreground"
      data-ph-mask
    >
      {email.slice(0, 1).toLocaleUpperCase()}
    </span>
  );
}
