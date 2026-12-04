"use client";

import {ChevronLeft, ChevronRight, X} from "lucide-react";
import Image from "next/image";
import {useEffect, useMemo, useState} from "react";

type GalleryImage = {
  src: string;
  title: string;
  alt: string;
  category: "space" | "create" | "calm";
  ratio: "portrait" | "landscape";
};

type GalleryGridProps = {
  images: GalleryImage[];
  labels: {
    all: string;
    space: string;
    create: string;
    calm: string;
    openImage: string;
    close: string;
    previous: string;
    next: string;
  };
};

export function GalleryGrid({images, labels}: GalleryGridProps) {
  const [filter, setFilter] = useState<"all" | GalleryImage["category"]>("all");
  const [activeIndex, setActiveIndex] = useState<number | null>(null);
  const filteredImages = useMemo(
    () => (filter === "all" ? images : images.filter((image) => image.category === filter)),
    [filter, images],
  );

  useEffect(() => {
    if (activeIndex === null) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setActiveIndex(null);
      if (event.key === "ArrowLeft") {
        setActiveIndex((index) =>
          index === null ? null : (index - 1 + filteredImages.length) % filteredImages.length,
        );
      }
      if (event.key === "ArrowRight") {
        setActiveIndex((index) =>
          index === null ? null : (index + 1) % filteredImages.length,
        );
      }
    };
    document.body.style.overflow = "hidden";
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = "";
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [activeIndex, filteredImages.length]);

  const filters = ["all", "space", "create", "calm"] as const;
  const activeImage = activeIndex === null ? null : filteredImages[activeIndex];

  const changeImage = (direction: -1 | 1) => {
    setActiveIndex((index) => {
      if (index === null) return null;
      return (index + direction + filteredImages.length) % filteredImages.length;
    });
  };

  return (
    <>
      <div aria-label="Gallery filters" className="mb-9 flex flex-wrap justify-center gap-2">
        {filters.map((item) => (
          <button
            aria-pressed={filter === item}
            className={`min-h-11 rounded-full border px-5 py-2 text-sm font-semibold transition ${
              filter === item
                ? "border-[#493426] bg-[#493426] text-white"
                : "border-[#493426]/15 bg-white/70 text-[#493426] hover:border-[#493426]/45"
            }`}
            key={item}
            onClick={() => {
              setFilter(item);
              setActiveIndex(null);
            }}
            type="button"
          >
            {labels[item]}
          </button>
        ))}
      </div>

      <div aria-live="polite" className="gallery-columns">
        {filteredImages.map((image, index) => (
          <button
            aria-label={labels.openImage.replace("{title}", image.title)}
            className="group relative mb-4 block w-full break-inside-avoid overflow-hidden rounded-[1.5rem] bg-[#f3e5d2] text-left shadow-[0_16px_45px_rgba(73,52,38,0.08)] sm:mb-5"
            key={`${filter}-${image.src}-${index}`}
            onClick={() => setActiveIndex(index)}
            type="button"
          >
            <div className={`relative ${image.ratio === "landscape" ? "aspect-[4/3]" : "aspect-[4/5]"}`}>
              <Image
                alt={image.alt}
                className="object-cover transition duration-700 group-hover:scale-[1.035]"
                fill
                sizes="(max-width: 640px) 100vw, (max-width: 1024px) 50vw, 33vw"
                src={image.src}
              />
              <div className="absolute inset-0 bg-gradient-to-t from-[#38271e]/65 via-transparent to-transparent opacity-90 transition group-hover:opacity-100" />
              <p className="absolute inset-x-0 bottom-0 p-5 font-serif text-xl text-white sm:p-6 sm:text-2xl">
                {image.title}
              </p>
            </div>
          </button>
        ))}
      </div>

      {activeImage ? (
        <div
          aria-label={activeImage.title}
          aria-modal="true"
          className="fixed inset-0 z-[90] flex items-center justify-center bg-[#211610]/95 p-4 sm:p-8"
          role="dialog"
        >
          <button
            aria-label={labels.close}
            className="absolute right-4 top-4 z-10 flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20 sm:right-8 sm:top-8"
            onClick={() => setActiveIndex(null)}
            type="button"
          >
            <X aria-hidden="true" />
          </button>
          <button
            aria-label={labels.previous}
            className="absolute left-3 z-10 flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20 sm:left-8"
            onClick={() => changeImage(-1)}
            type="button"
          >
            <ChevronLeft aria-hidden="true" />
          </button>
          <figure className="flex h-full w-full max-w-6xl flex-col items-center justify-center gap-4">
            <div className="relative h-[72vh] w-[calc(100%-5rem)]">
              <Image alt={activeImage.alt} className="object-contain" fill priority sizes="100vw" src={activeImage.src} />
            </div>
            <figcaption className="font-serif text-xl text-white sm:text-2xl">{activeImage.title}</figcaption>
          </figure>
          <button
            aria-label={labels.next}
            className="absolute right-3 z-10 flex h-12 w-12 items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20 sm:right-8"
            onClick={() => changeImage(1)}
            type="button"
          >
            <ChevronRight aria-hidden="true" />
          </button>
        </div>
      ) : null}
    </>
  );
}
