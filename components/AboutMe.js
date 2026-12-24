import React from "react";
import Link from "next/link";
import userData from "@constants/data";
import CarMedia from "./CarMedia";
import styles from "./AboutMe.module.css";

const Rows = ({ items }) => items.map(({ title, text }) => (
  <section key={title} className={styles.row}>
    <h2>{title}</h2>
    <p>{text}</p>
  </section>
));

export default function AboutMe({ photo }) {
  const { about, skills } = userData;

  return (
    <>
      <div className={styles.opening}>
        {photo && <CarMedia item={photo} fill first sizes="(min-width: 900px) max(50vw, 133vh), min(144vw, 75vh)" className={styles.photo} />}
        <div className={styles.words}>
          <h1>{about.title}</h1>
          <p>{about.opportunities} Available with two weeks&apos; notice.</p>
          <div className="actions">
            <a className="button button-main" href={userData.resumeUrl}>View résumé</a>
            <Link className="button" href="/contact">Get in touch</Link>
          </div>
        </div>
      </div>

      <div className={styles.rows}><Rows items={about.sections} /></div>

      {/* The picture is the page's own SLAM with its LiDAR off: red is where it thinks the car is. */}
      <div className={styles.moment}><p>{about.highlight}</p></div>

      <div className={styles.rows}>
        <Rows items={about.more} />
        <section className={styles.row}>
          <h2>Tools I use</h2>
          <ul className={styles.tools}>{skills.map((skill) => <li key={skill}>{skill}</li>)}</ul>
        </section>
        <div className={styles.next}><Link className="button button-main" href="/experience">See my experience</Link></div>
      </div>
    </>
  );
}
