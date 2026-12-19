import { initials } from "../state/authStore.js";

/** The business's uploaded logo, or its initials on the brand colour when there is none. */
export function OrgLogo({ name, logoUrl, size = 36, className = "" }: { name: string; logoUrl: string | null | undefined; size?: number; className?: string }) {
  const style = { width: size, height: size };
  if (logoUrl) {
    return <img src={logoUrl} alt={`${name} logo`} style={style} className={`shrink-0 rounded-lg bg-white object-contain ${className}`} />;
  }
  return (
    <span style={{ ...style, fontSize: Math.round(size * 0.38) }} className={`flex shrink-0 items-center justify-center rounded-lg bg-primary font-bold text-white ${className}`}>
      {initials(name)}
    </span>
  );
}
