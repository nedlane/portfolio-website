import React from "react";
import userData from "@constants/data";
import CarMedia from "./CarMedia";
import styles from "./Experience.module.css";

export default function Experience({ photo }) {
  return (
    <>
      <div className={styles.opening}>
        {photo && <CarMedia item={photo} fill first sizes="max(100vw, 87vh)" className={styles.photo} />}
        <h1>Experience</h1>
      </div>
      <ol className={styles.list}>
        {userData.experience.map((item) => (
          <li key={`${item.company}-${item.title}`}>
            <p className={styles.year}>{item.year}</p>
            <div>
              <h2>{item.title}</h2>
              <p className={styles.company}><a className="link" href={item.companyLink}>{item.company}</a></p>
              {item.desc && <p className={styles.description}>{item.desc}</p>}
            </div>
          </li>
        ))}
      </ol>
      <section className={styles.education}>
        <h2>Education</h2>
        <div>
          <h3>Bachelor of Engineering (Software) / Master of Engineering (Software)</h3>
          <p>The University of Queensland, 2024 to July 2029 (expected)</p>
          <div className={`actions ${styles.next}`}>
            <a className="button button-main" href={userData.resumeUrl}>View résumé</a>
          </div>
        </div>
      </section>
    </>
  );
}
