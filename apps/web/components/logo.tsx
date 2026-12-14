import Image from "next/image";
import { cn } from "@/lib/utils";

/** Logo "Mizuho Leasing Indonesia" dari aplikasi lama (biru tua; di mode gelap dibuat putih). */
export function Logo({ className, priority }: { className?: string; priority?: boolean }) {
  return (
    <Image
      src="/mizuho-logo.png" alt="Mizuho Leasing Indonesia" width={267} height={71} priority={priority}
      className={cn("h-auto w-auto dark:brightness-0 dark:invert", className)}
    />
  );
}
