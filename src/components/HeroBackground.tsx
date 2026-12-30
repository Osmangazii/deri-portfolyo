"use client";

import Image from "next/image";
import { useState } from "react";

type HeroBackgroundProps = {
  src: string;
  alt: string;
  fallbackSrc: string;
  fallbackAlt: string;
};

/**
 * Ana sayfa hero arka plan görseli. Yapılandırılmış görsel yüklenemezse
 * sessizce varsayılan görsele döner; kapsayıcı `fill` + `object-cover` ile
 * mevcut tam ekran çerçevelemeyi korur.
 */
export default function HeroBackground({
  src,
  alt,
  fallbackSrc,
  fallbackAlt,
}: HeroBackgroundProps) {
  const [current, setCurrent] = useState(src);
  const usingFallback = current === fallbackSrc;

  return (
    <Image
      key={current}
      src={current}
      alt={usingFallback ? fallbackAlt : alt}
      fill
      priority
      sizes="100vw"
      className="object-cover object-center"
      onError={() => {
        if (!usingFallback) {
          setCurrent(fallbackSrc);
        }
      }}
    />
  );
}
