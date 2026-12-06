"use client";

import Image from "next/image";
import { useState } from "react";

export function PhotoCarousel({ images, title }: { images: string[]; title: string }) {
  const [active, setActive] = useState(0);
  const current = images[active];

  if (!current) return <div className="detail-placeholder" aria-label="No listing photo">V</div>;

  return (
    <div className="photo-carousel">
      <div className="photo-frame">
        <Image src={current} alt={`${title} photo ${active + 1}`} fill priority sizes="(max-width: 720px) 100vw, 60vw" />
      </div>
      {images.length > 1 && (
        <div className="photo-thumbnails" aria-label="Listing photos">
          {images.map((image, index) => (
            <button
              key={`${image}-${index}`}
              type="button"
              className={`photo-thumbnail${index === active ? " active" : ""}`}
              onClick={() => setActive(index)}
              aria-label={`Show photo ${index + 1}`}
              aria-pressed={index === active}
            >
              <Image src={image} alt="" fill sizes="72px" />
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
