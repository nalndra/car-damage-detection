"use client";

import { useEffect, useRef } from "react";

export default function HeroShowcase() {
  const videoRef = useRef<HTMLVideoElement>(null);

  useEffect(() => {
    const video = videoRef.current;
    if (!video || window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;

    let isInView = false;
    const syncPlayback = () => {
      if (isInView && document.visibilityState === "visible") {
        void video.play().catch(() => undefined);
      } else {
        video.pause();
      }
    };

    const observer = new IntersectionObserver(
      ([entry]) => {
        isInView = entry.isIntersecting;
        syncPlayback();
      },
      { rootMargin: "120px" },
    );

    observer.observe(video);
    document.addEventListener("visibilitychange", syncPlayback);
    return () => {
      observer.disconnect();
      document.removeEventListener("visibilitychange", syncPlayback);
    };
  }, []);

  return (
    <div aria-hidden="true" className="pointer-events-none absolute inset-0 z-0 overflow-hidden bg-[#101318]">
      <video
        ref={videoRef}
        className="absolute inset-0 size-full object-cover object-center"
        muted
        loop
        playsInline
        preload="none"
        poster="/hero-showcase-poster.jpg"
      >
        <source src="/hero-showcase.mp4" type="video/mp4" />
      </video>
      <div className="absolute inset-0 bg-gradient-to-r from-[#090b10]/95 via-[#090b10]/75 to-[#090b10]/35" />
      <div className="absolute inset-0 bg-gradient-to-t from-[#090b10]/65 via-transparent to-[#090b10]/30" />
    </div>
  );
}
