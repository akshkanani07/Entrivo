import type { HTMLAttributes } from "react";
import Image from "next/image";
import { cn } from "@/lib/utils";

export type UserAvatarSize = "sm" | "md" | "lg";

const sizeClasses: Record<UserAvatarSize, string> = {
  sm: "h-8 w-8 text-xs",
  md: "h-10 w-10 text-sm",
  lg: "h-12 w-12 text-base",
};

export interface UserAvatarProps extends HTMLAttributes<HTMLSpanElement> {
  name: string;
  src?: string;
  size?: UserAvatarSize;
  seed?: string;
}

function initialsFor(name: string) {
  return name
    .trim()
    .split(/\s+/)
    .slice(0, 2)
    .map((part) => Array.from(part)[0] ?? "")
    .join("")
    .toLocaleUpperCase();
}

export function UserAvatar({
  name,
  src,
  size = "md",
  seed,
  className,
  ...props
}: UserAvatarProps) {
  const tintIndex = Array.from(seed ?? name).reduce((hash, character) => (hash * 31 + character.charCodeAt(0)) >>> 0, 0) % 5;
  const tintClasses = ["bg-primary/10 text-foreground", "bg-info/10 text-foreground", "bg-success/10 text-foreground", "bg-warning/10 text-foreground", "bg-muted text-foreground"];
  return (
    <span
      {...props}
      role="img"
      aria-label={name}
      className={cn(
        "inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full font-semibold shadow-sm",
        tintClasses[tintIndex],
        sizeClasses[size],
        className
      )}
    >
      {src ? (
        <Image src={src} alt="" width={size === "sm" ? 32 : size === "md" ? 40 : 48} height={size === "sm" ? 32 : size === "md" ? 40 : 48} unoptimized className="h-full w-full object-cover" />
      ) : (
        initialsFor(name)
      )}
    </span>
  );
}
