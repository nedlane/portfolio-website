import React from "react";
import userData from "@constants/data";
import styles from "./Experience.module.css";

export default function Experience() {
  return (
    <>
      <h1 className="page-title">Experience</h1>
      <ol className={styles.list}>
        {userData.experience.map((item) => (
          <li key={`${item.company}-${item.title}`} className={item.year === "2027" ? styles.upcoming : undefined}>
            <p className={styles.year}>{item.year}</p>
            <div>
              <h2>{item.title}</h2>
              <p className={styles.company}><a className="link" href={item.companyLink}>{item.company}</a></p>
              <p className={styles.description}>{item.desc}</p>
            </div>
          </li>
        ))}
      </ol>
      <section className={styles.education}>
        <h2>Education</h2>
        <div>
          <h3 className="section-title">Bachelor of Engineering (Software) / Master of Engineering (Software)</h3>
          <p>The University of Queensland, 2024 to July 2029 (expected)</p>
        </div>
      </section>
    </>
  );
}
