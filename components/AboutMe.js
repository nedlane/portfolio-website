import React from "react";
import Link from "next/link";
import userData from "@constants/data";
import styles from "./AboutMe.module.css";

export default function AboutMe() {
  const { about, skills } = userData;

  return (
    <>
      <h1 className="page-title">{about.title}</h1>
      <div className={styles.layout}>
        <div className={styles.story}>
          {about.description.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
        </div>
        <aside className={styles.aside}>
          <section>
            <h2 className="section-title">Job opportunities</h2>
            <p>{about.opportunities} Available with two weeks&apos; notice.</p>
            <div className="actions">
              <a className="button button-main" href={userData.resumeUrl}>View résumé</a>
              <Link className="button" href="/contact">Get in touch</Link>
            </div>
          </section>
          <section>
            <h2 className="section-title">Tools I use</h2>
            <ul className={styles.skills}>
              {skills.map((skill) => <li key={skill}>{skill}</li>)}
            </ul>
          </section>
        </aside>
      </div>
      <figure className={styles.music}>
        <img src={userData.avatarUrl} alt="Ned Lane playing a keytar on stage" width="1024" height="683" />
        <figcaption>{about.music}</figcaption>
      </figure>
    </>
  );
}
