import React, { useEffect, useRef } from "react";
import Link from "next/link";
import { useTheme } from "next-themes";
import { useRouter } from "next/router";
import userData from "@constants/data";
import styles from "./Navbar.module.css";

const PAGES = [
  ["/about", "About"],
  ["/experience", "Experience"],
  ["/contact", "Contact"],
];

export default function Navbar() {
  const router = useRouter();
  const { resolvedTheme, setTheme } = useTheme();

  // The menu sits over the top of each page. With enlarged text it can wrap, so tell the page how tall it is.
  const header = useRef(null);
  useEffect(() => {
    if (typeof ResizeObserver === "undefined") return undefined;
    const watch = new ResizeObserver(([e]) => document.documentElement.style.setProperty("--header", `${Math.ceil(e.target.getBoundingClientRect().height)}px`));
    watch.observe(header.current);
    return () => watch.disconnect();
  }, []);

  return (
    <header ref={header} className={styles.header}>
      <Link href="/" className={styles.name}>{userData.name}</Link>
      <nav className={styles.nav} aria-label="Main">
        {PAGES.map(([href, label]) => (
          <Link key={href} href={href} aria-current={router.pathname === href ? "page" : undefined}>{label}</Link>
        ))}
        <a href={userData.resumeUrl}>Résumé</a>
      </nav>
      <button
        type="button"
        className={styles.theme}
        aria-label="Switch between light and dark"
        onClick={() => setTheme(resolvedTheme === "dark" ? "light" : "dark")}
      >
        <svg viewBox="0 0 22 22" aria-hidden="true" focusable="false">
          <circle cx="11" cy="11" r="9" fill="none" stroke="currentColor" strokeWidth="2.5" />
          <path d="M11 2a9 9 0 0 1 0 18z" fill="currentColor" />
        </svg>
      </button>
    </header>
  );
}
