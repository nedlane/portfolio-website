import React, { useEffect, useRef, useState } from "react";
import styles from "./CarMedia.module.css";

const isVideo = (src) => /\.(mp4|webm)$/i.test(src);

// A photo or a silent clip of the car. Clips play only on screen, and only while the page is playing:
// reduced motion starts them paused, and the pause button stops them.
export default function CarMedia({ item, className = "", fill = false, first = false, playing = true, sizes = "100vw", children }) {
  const video = useRef(null);
  const [cover, setCover] = useState(null);

  // Nothing of a clip is fetched until it is a screen or two away.
  useEffect(() => {
    if (!video.current) return undefined;
    const soon = new IntersectionObserver(([entry]) => {
      if (!entry.isIntersecting) return;
      setCover(item.tallPoster && matchMedia("(max-width: 700px)").matches ? item.tallPoster : item.poster);
      soon.disconnect();
    }, { rootMargin: "150% 0px" });
    soon.observe(video.current);
    return () => soon.disconnect();
  }, [item]);

  useEffect(() => {
    const clip = video.current;
    if (!clip) return undefined;
    if (!playing || navigator.connection?.saveData) { clip.pause(); return undefined; }
    const watch = new IntersectionObserver(([entry]) => (entry.isIntersecting ? clip.play().catch(() => {}) : clip.pause()), { threshold: 0.2 });
    watch.observe(clip);
    return () => watch.disconnect();
  }, [playing]);

  return (
    <figure className={`${styles.figure} ${fill ? styles.fill : ""} ${className}`}>
      {isVideo(item.src) ? (
        <video ref={video} poster={cover ?? undefined} aria-label={item.alt} muted loop playsInline controls={!fill} preload={cover ? "metadata" : "none"}>
          {item.tall && <source src={item.tall} media="(max-width: 700px)" />}
          <source src={item.src} />
        </video>
      ) : (
        <img src={item.src} srcSet={item.set} sizes={sizes} alt={item.alt} width={item.width} height={item.height} loading={first ? "eager" : "lazy"} decoding="async" />
      )}
      {children}
      {item.caption && <figcaption>{item.caption}</figcaption>}
    </figure>
  );
}
