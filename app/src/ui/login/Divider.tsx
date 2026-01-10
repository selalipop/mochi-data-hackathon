export function Divider() {
  return (
    <div className="flex items-center gap-3 my-2">
      <div className="h-px flex-1 bg-separator opacity-60" />
      <span className="font-sans text-xs tracking-widest text-link">OR</span>
      <div className="h-px flex-1 bg-separator opacity-60" />
    </div>
  );
}
