import React from "react";
import Link from "next/link";
import userData from "@constants/data";
import styles from "./TeamTools.module.css";

const tools = userData.work.slice(2);

export default function TeamTools() {
  return (
    <>
      <section className={styles.tools}>
        <h2>Tools for the team&apos;s engineers</h2>
        <div className={styles.items}>
          {tools.map((item) => (
            <div key={item.title}>
              <h3 className="section-title">{item.title}</h3>
              <p>{item.description}</p>
              {item.link && <a className="link" href={item.link} aria-label={`View on GitHub: ${item.title}`}>View on GitHub</a>}
            </div>
          ))}
        </div>
      </section>
      <section className={styles.work} aria-label="Job opportunities">
        <p>{userData.about.opportunities}</p>
        <div className="actions">
          <a className="button button-main" href={userData.resumeUrl}>View résumé</a>
          <Link className="button" href="/contact">Get in touch</Link>
        </div>
      </section>
    </>
  );
}
