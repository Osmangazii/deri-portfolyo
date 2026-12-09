import Image from "next/image";

const VARIANTS = {
  whiteIcon: {
    src: "/images/logo/beyaz_logo.png",
    width: 4000,
    height: 4000,
  },
  whiteWordmark: {
    src: "/images/logo/beyaz_yazi_logo.png",
    width: 2438,
    height: 654,
  },
  blackIcon: {
    src: "/images/logo/siyah_logo.png",
    width: 4000,
    height: 4000,
  },
  blackWordmark: {
    src: "/images/logo/siyah_yazi_logo.png",
    width: 2438,
    height: 654,
  },
} as const;

type BrandLogoProps = {
  variant?: keyof typeof VARIANTS;
  /** Yükseklik/genişlik sınıfları (ör. "h-8 w-auto"). */
  className?: string;
  alt?: string;
  priority?: boolean;
};

/**
 * Marka logosu. Koyu zeminlerde `whiteIcon` / `whiteWordmark`,
 * açık zeminlerde `blackIcon` / `blackWordmark` kullanın.
 * `w-auto` + sabit yükseklik ile oran korunur (bozulma yok).
 */
export default function BrandLogo({
  variant = "whiteWordmark",
  className = "h-8 w-auto",
  alt = "Arternative",
  priority = false,
}: BrandLogoProps) {
  const { src, width, height } = VARIANTS[variant];

  return (
    <Image
      src={src}
      alt={alt}
      width={width}
      height={height}
      priority={priority}
      className={`object-contain ${className}`}
    />
  );
}
