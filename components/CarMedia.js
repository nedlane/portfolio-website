import React, { useEffect, useRef } from "react";
import styles from "./CarMedia.module.css";

const isVideo = (src) => /\.(mp4|webm)$/i.test(src);

// A photo or a silent clip of the car. Clips play only on screen, and never with reduced motion.
export default function CarMedia({ item, className = "", fill = false, first = false, children }) {
  const video = useRef(null);

  useEffect(() => {
    const clip = video.current;
    if (!clip || matchMedia("(prefers-reduced-motion: reduce)").matches) return undefined;
    const watch = new IntersectionObserver(([entry]) => (entry.isIntersecting ? clip.play().catch(() => {}) : clip.pause()), { threshold: 0.2 });
    watch.observe(clip);
    return () => watch.disconnect();
  }, []);

  return (
    <figure className={`${styles.figure} ${fill ? styles.fill : ""} ${className}`}>
      {isVideo(item.src) ? (
        <video ref={video} poster={item.poster} aria-label={item.alt} muted loop playsInline controls={!fill} preload="metadata">
          {item.tall && <source src={item.tall} media="(max-width: 700px)" />}
          <source src={item.src} />
        </video>
      ) : (
        <img src={item.src} srcSet={item.small && `${item.small} 800w, ${item.src} 2000w`} sizes={fill ? "100vw" : "(min-width: 900px) 34vw, 100vw"} alt={item.alt} width={item.width} height={item.height} loading={first ? "eager" : "lazy"} decoding="async" />
      )}
      {children}
      {item.caption && <figcaption>{item.caption}</figcaption>}
    </figure>
  );
}
