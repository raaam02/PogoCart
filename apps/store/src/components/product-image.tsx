import { ImageOff } from "lucide-react";
import Image from "next/image";

interface Props { src: string | null | undefined; alt: string; sizes: string; priority?: boolean; className?: string }

/** Square product picture. Files on other hosts are already served by a CDN, so only local ones are resized here. */
export function ProductImage({ src, alt, sizes, priority, className = "" }: Props) {
  if (!src) return <span className={`grid aspect-square w-full place-items-center text-muted ${className}`}><ImageOff aria-hidden className="size-1/4 max-w-10" /><span className="sr-only">{alt}</span></span>;
  return (
    <Image src={src} alt={alt} width={900} height={900} sizes={sizes} priority={priority}
      unoptimized={src.endsWith(".svg") || !src.startsWith("/")} className={`aspect-square w-full object-cover ${className}`} />
  );
}
