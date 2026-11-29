import Image from "next/image";
import { cn } from "@/lib/utils/cn";

export function AuthIllustration({ className }) {
  return (
    <Image
      src="/auth-illustration.webp"
      alt="A woman shopping on her phone beside a hanging dress, payment card and shopping bag"
      width={735}
      height={780}
      priority
      className={cn("h-auto mix-blend-multiply", className)}
    />
  );
}
