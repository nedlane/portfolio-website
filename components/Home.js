import React, { useCallback, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useTheme } from "next-themes";
import userData from "@constants/data";
import CarMedia from "./CarMedia";
import styles from "./Home.module.css";

const { hero, overview, stack, work, about } = userData;
const CAR_FILES = { mesh: "/track/a48.bin.gz?v=4", paint: "/track/a48.webp?v=4" };
// The label goes on the other side of its cone when the car is where it would be.
const covered = (p, car) => car && car[0] > p[0] && car[0] - p[0] < 190 && Math.abs(car[1] - p[1]) < 60;
const NUDGE = { ArrowLeft: [-0.4, 0], ArrowRight: [0.4, 0], ArrowUp: [0, 0.4], ArrowDown: [0, -0.4] };

const Motion = ({ playing, onClick }) => (
  <button type="button" className={styles.round} onClick={onClick} aria-label={playing ? "Pause motion" : "Play motion"}>
    <svg viewBox="0 0 20 20" aria-hidden="true">{playing ? <path d="M5 3h4v14H5zM11 3h4v14h-4z" /> : <path d="M5 2.5v15l12-7.5z" />}</svg>
  </button>
);

export default function Home({ media }) {
  const canvas = useRef(null), world = useRef(null), slot = useRef(null), controls = useRef(null), shade = useRef(null), tag = useRef(null), range = useRef(null), scene = useRef(null), still = useRef(false);
  const { resolvedTheme } = useTheme();
  const [life, setLife] = useState(0);
  const [ready, setReady] = useState(false);
  const [playing, setPlaying] = useState(true);
  const [away, setAway] = useState(false); // past the first screen, where its own pause button is
  const moving = useRef(true);
  moving.current = playing;
  const [changed, setChanged] = useState(false);
  const [status, setStatus] = useState("");
  const [spoken, speak] = useState({ text: "", n: 0 });
  // Counted, so the same sentence is read out again when it happens again.
  const setSpoken = useCallback((text) => speak((s) => ({ text, n: s.n + 1 })), []);
  const [solves, setSolves] = useState(0);
  const [invite, setInvite] = useState(null);
  const [lidar, setLidar] = useState(true);
  const [link, setLink] = useState(true);
  const [allowed, setAllowed] = useState(true);
  const theme = useRef(resolvedTheme);
  theme.current = resolvedTheme;

  useEffect(() => {
    let gone = false, api = null, inviteTimer = 0, shown = null;
    const cleanups = [];
    const calm = matchMedia("(prefers-reduced-motion: reduce)");
    still.current = calm.matches;
    // Start paused if motion is unwelcome. After a restart, keep whatever the visitor last chose.
    if (life === 0 && calm.matches) { moving.current = false; setPlaying(false); }
    if (life > 0) { setStatus(""); setChanged(false); }
    // The setting can change while the page is open.
    const calmed = () => { still.current = calm.matches; setPlaying(!calm.matches); scene.current?.setPlaying(!calm.matches); };
    calm.addEventListener?.("change", calmed);
    cleanups.push(() => calm.removeEventListener?.("change", calmed));

    import("../lib/track/scene").then(({ createScene }) => {
      if (gone) return;
      try {
        api = createScene(canvas.current, {
          // If the browser takes the graphics away, show the still and start again on a fresh canvas.
          onStatus: (text) => { if (text !== "lost") { setStatus(text); return; } setReady(false); setTimeout(() => !gone && setLife((n) => (n < 5 ? n + 1 : n)), 800); },
          onChange: ({ changed: now }) => { setChanged(now); setSolves((n) => n + 1); },
          onDrag: (on) => { if (on) { shown = null; setInvite(null); } },
          onFrame: () => {
            const p = shown !== null && tag.current && api?.conePoint(shown);
            if (p) {
              tag.current.style.transform = `translate(${p[0]}px, ${p[1]}px)`;
              tag.current.classList.toggle(styles.flip, p[0] > window.innerWidth - 150 || covered(p, api.carPoint()));
            }
            const far = api?.rangePoint();
            if (range.current) { range.current.style.visibility = far ? "visible" : "hidden"; if (far) range.current.style.transform = `translate(${far[0]}px, ${far[1]}px)`; }
          },
        });
      } catch {
        api = null;
      }
      if (!api) return;
      scene.current = api;
      // Someone saving data gets the simple car.
      const carReady = navigator.connection?.saveData ? Promise.resolve() : api.loadCar(CAR_FILES);

      // The hero leaves a gap in its layout for the track. Later steps use a fixed part of the screen.
      const beside = matchMedia("(min-width: 900px), (min-width: 480px) and (orientation: landscape) and (max-height: 500px)");
      const aim = (step) => {
        const box = canvas.current.getBoundingClientRect();
        if (step === "hero") {
          const s = slot.current.getBoundingClientRect(), top = s.top + window.scrollY;
          api.frame({ left: s.left / box.width, right: s.right / box.width, top: top / box.height, bottom: (top + s.height) / box.height });
        } else if (beside.matches) {
          // Start where the words really end, however wide the screen is.
          const words = world.current.querySelector(`[data-step="${step}"] p`)?.getBoundingClientRect();
          api.frame({ left: Math.min(0.62, (words?.right ?? 0) / box.width + 0.075), right: 0.98, top: 0.1, bottom: 0.92 });
        } else api.frame({ left: 0.05, right: 0.95, top: 0.05, bottom: 0.6 });
      };
      let step = "hero";
      const go = (next) => {
        if (next === step) return;
        step = next;
        setLidar(true); setLink(true); setAllowed(true);
        aim(next);
        api.setStep(next);
        if (next !== "hero") { shown = null; setInvite(null); clearTimeout(inviteTimer); }
        if (!moving.current) { api.run(4); api.resize(); }
      };
      aim("hero");
      api.setNight(theme.current === "dark", true);
      if (!moving.current) { api.setPlaying(false); api.run(3.4); }
      api.resize();
      // The still behind the canvas already shows this car, so wait briefly rather than swap cars in view.
      Promise.race([carReady, new Promise((done) => setTimeout(done, 2500))]).then(() => { if (!gone) setReady(true); });
      if (!still.current) inviteTimer = setTimeout(() => { if (window.scrollY > 60) return; shown = api.invite(); setInvite(shown); }, 500);
      else { shown = api.invite(true); setInvite(shown); }

      const first = new IntersectionObserver(([e]) => setAway(e.boundingClientRect.bottom < 0));
      first.observe(controls.current);
      cleanups.push(() => first.disconnect());
      const steps = [...world.current.querySelectorAll("[data-step]")];
      const line = new IntersectionObserver((entries) => entries.forEach((e) => e.isIntersecting && go(e.target.dataset.step)), { rootMargin: "-62% 0px -37% 0px" });
      steps.forEach((s) => line.observe(s));
      const open = new Set();
      const windowed = new IntersectionObserver((entries) => {
        entries.forEach((e) => (e.isIntersecting ? open.add(e.target) : open.delete(e.target)));
        api.setVisible(open.size > 0 && !document.hidden);
      });
      steps.forEach((s) => windowed.observe(s));
      const scrolled = () => { if (window.scrollY > 60 && shown !== null) { shown = null; setInvite(null); api.endInvite(); } };
      window.addEventListener("scroll", scrolled, { passive: true });
      const hidden = () => api.setVisible(open.size > 0 && !document.hidden);
      document.addEventListener("visibilitychange", hidden);
      const fit = new ResizeObserver(() => { if (api.dragging()) return; aim(step); api.resize(); });
      fit.observe(canvas.current); fit.observe(slot.current);
      cleanups.push(() => { line.disconnect(); windowed.disconnect(); fit.disconnect(); document.removeEventListener("visibilitychange", hidden); window.removeEventListener("scroll", scrolled); });
      if (process.env.NODE_ENV !== "production") window.__scene = api;
    });

    return () => { gone = true; clearTimeout(inviteTimer); cleanups.forEach((f) => f()); api?.destroy(); scene.current = null; };
  }, [life]);

  useEffect(() => { if (resolvedTheme) scene.current?.setNight(resolvedTheme === "dark", still.current); }, [resolvedTheme, ready]);

  // Hold back messages while a cone is moving, so a screen reader hears the outcome and not every step.
  useEffect(() => { const t = setTimeout(() => (status || changed) && setSpoken(status || "The line is solved again."), 400); return () => clearTimeout(t); }, [status, changed, solves, setSpoken]);

  // The words of a step fade as it leaves its resting place and the next one's fade in, tied to the scroll
  // itself so they can't lag behind it.
  useEffect(() => {
    const panels = [...world.current.querySelectorAll(`.${styles.step}`)].map((step) => [step, step.firstElementChild]);
    let due = 0;
    const settle = () => {
      due = 0;
      const tall = window.innerHeight;
      let most = 0, words = null;
      for (const [step, panel] of panels) {
        const box = step.getBoundingClientRect(), high = panel.offsetHeight;
        if (box.bottom < -tall || box.top > 2 * tall) continue;
        const left = (tall - box.bottom) / tall, short = (box.top + high - tall) / tall; // past its rest, and still to come
        const show = Math.max(0, Math.min(1, 1 - (left - 0.02) / 0.2, 1 - (short - 0.02) / 0.2));
        panel.style.opacity = show;
        panel.classList.toggle(styles.gone, show < 0.3);
        if (show > most) { most = show; words = high; }
      }
      if (words) shade.current.style.setProperty("--words", `${words}px`);
    };
    const soon = () => { if (!due) due = requestAnimationFrame(settle); };
    const sizes = typeof ResizeObserver === "undefined" ? null : new ResizeObserver(soon);
    panels.forEach(([, panel]) => sizes?.observe(panel));
    window.addEventListener("scroll", soon, { passive: true });
    window.addEventListener("resize", soon);
    settle();
    return () => { cancelAnimationFrame(due); sizes?.disconnect(); window.removeEventListener("scroll", soon); window.removeEventListener("resize", soon); };
  }, []);

  const toggle = useCallback(() => setPlaying((on) => { scene.current?.setPlaying(!on); return !on; }), []);

  const keys = (e) => {
    const api = scene.current;
    if (!api || e.ctrlKey || e.metaKey || e.altKey) return;
    const key = e.key.length === 1 ? e.key.toLowerCase() : e.key;
    // Arrows only move a cone once one is chosen. Until then they stay free for scrolling and TV remotes.
    if (NUDGE[key]) { if (api.chosen() < 0) return; api.nudge(...NUDGE[key]); }
    else if (key === "Escape") api.unchoose();
    else if (key === "n" || key === "p") { const c = api.choose(key === "n" ? 1 : -1); setSpoken(`Gate ${c.number} of ${c.total}, ${c.left ? "left" : "right"} cone`); }
    else if (key === "r") { api.reset(); setSpoken("The cones are back in place."); }
    else if (key === " ") { toggle(); setSpoken(playing ? "Motion paused" : "Motion playing"); }
    else return;
    setInvite(null);
    e.preventDefault();
  };

  return (
    <div ref={world} className={styles.world}>
      <div className={`${styles.stage} ${ready ? styles.ready : ""}`} aria-hidden="true"><canvas key={life} ref={canvas} /></div>

      <section className={styles.hero} data-step="hero">
        <div className={styles.opening}>
          <h1>{hero.headline}</h1>
          <p className={styles.lead}>{hero.intro.split(/(part-time)/).map((bit) => (bit === "part-time" ? <span key={bit} className={styles.whole}>{bit}</span> : bit))}</p>
        </div>
        <div
          ref={slot}
          className={styles.slot}
          tabIndex={ready ? 0 : undefined}
          role={ready ? "application" : undefined}
          aria-label={ready ? "Track. Press N or P to choose a cone, arrow keys to move it, Escape to let go, R to put the cones back, and space to pause the car." : undefined}
          onKeyDown={keys}
          onBlur={() => scene.current?.unchoose()}
        >
          <p className={styles.keys} aria-hidden="true">N and P choose a cone, arrows move it, R resets, space pauses</p>
        </div>
        <div className={styles.closing}>
          <div ref={controls} className={styles.controls}>
            <p className={styles.note} aria-hidden="true">{status}</p>
            {ready && (
              <div className={styles.buttons}>
                {changed && <button type="button" onClick={() => { scene.current?.reset(); setSpoken("The cones are back in place."); slot.current?.focus({ preventScroll: true }); }}>Reset cones</button>}
                <Motion playing={playing} onClick={toggle} />
              </div>
            )}
          </div>
          <div className={styles.offer}>
            <div className="actions">
              <a className="button button-main" href={userData.resumeUrl}>View résumé</a>
              <Link className="button" href="/contact">Get in touch</Link>
            </div>
          </div>
        </div>
      </section>

      {/* The car and the clips keep moving further down, so the pause button comes along. */}
      {ready && away && <div className={`${styles.buttons} ${styles.along}`}><Motion playing={playing} onClick={toggle} /></div>}
      {invite !== null && <p ref={tag} className={styles.tag} aria-hidden="true"><span>Drag a cone</span></p>}
      <p ref={range} className={styles.range} aria-hidden="true"><span>30 m</span></p>
      <p className="visually-hidden" role="status"><span key={spoken.n}>{spoken.text}</span></p>

      <section className={styles.breadth}>
        {media?.hero && <CarMedia item={media.hero} playing={playing} fill className={styles.real} />}
        <div className={styles.overview}>
          <p>{overview}</p>
        </div>
      </section>

      <div className={styles.stack}>
        {stack.map((item) => (
          <section key={item.id} id={item.id} className={styles.step} data-step={item.id}>
            <div className={styles.panel}>
              <h2>{item.title}</h2>
              <p>{item.text}</p>
              {ready && item.id === "mapping" && <button type="button" className="button" onClick={() => { setLidar(!lidar); scene.current?.setLidar(!lidar); setSpoken(lidar ? "" : "The LiDAR is back, so it finds its place on the map again."); }}>{lidar ? "Turn off the LiDAR" : "Turn the LiDAR back on"}</button>}
              {ready && item.id === "actuation" && <button type="button" className="button" onClick={() => { setLink(!link); scene.current?.setLink(!link); setSpoken(link ? "" : "The pose is back, so the car drives on."); }}>{link ? "Lose the pose" : "Get the pose back"}</button>}
              {ready && item.id === "firmware" && <button type="button" className="button" onClick={() => { setAllowed(!allowed); scene.current?.setAllowed(!allowed); setSpoken(allowed ? "" : "The car has been reset, so it drives again."); }}>{allowed ? "Stop the car" : "Reset"}</button>}
              {status && <p className={styles.outcome} aria-hidden="true">{status}</p>}
            </div>
          </section>
        ))}
        <div className={styles.under} aria-hidden="true"><div ref={shade} className={styles.shade} /></div>
      </div>

      {(media?.wide || media?.strip?.length > 0) && (
        <div className={styles.photos}>
          {media.wide && <CarMedia item={media.wide} fill sizes="(min-width: 900px) max(100vw, 132vh), max(100vw, 93vh)" className={styles.wide} />}
          {media.strip?.length > 0 && <div className={styles.strip}>{media.strip.map((item) => <CarMedia key={item.src} item={item} playing={playing} fill />)}</div>}
        </div>
      )}

      <section className={styles.around} data-step="around">
        <div className={styles.aroundInner}>
          <div className={styles.items}>
            <h2>Around the car</h2>
            {work.map((item) => (
              <article key={item.title}>
                <h3>{item.title}</h3>
                <p>{item.description}</p>
                {item.link && <a className="link" href={item.link} aria-label={`View on GitHub: ${item.title}`}>View on GitHub</a>}
              </article>
            ))}
          </div>
          {media?.detail && <CarMedia item={media.detail} fill sizes="(min-width: 900px) 58vw, 100vw" className={styles.detail} />}
          <div className={styles.ask}>
            <p>{about.opportunities}</p>
            <div className="actions">
              <a className="button button-main" href={userData.resumeUrl}>View résumé</a>
              <Link className="button" href="/contact">Get in touch</Link>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
