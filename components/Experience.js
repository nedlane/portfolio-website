import React from "react";
import Link from "next/link";
import userData from "@constants/data";
import CarMedia from "./CarMedia";
import styles from "./Experience.module.css";

export default function Experience({ photo }) {
  return (
    <>
      <div className={styles.opening}>
        {photo && <CarMedia item={photo} fill first className={styles.photo} sizes="max(100vw, 87vh)" />}
        <h1>Experience</h1>
      </div>
      <div className={styles.places}>
        {userData.experience.map(({ place, link, roles }) => (
          <section key={place} className={styles.place}>
            <h2><a href={link}>{place}</a></h2>
            <ol>
              {roles.map(({ title, year, text, led, more }) => (
                <li key={title}>
                  <div className={styles.role}>
                    <h3>{title}</h3>
                    <p>{year}</p>
                  </div>
                  {text && <p className={styles.text}>{text}</p>}
                  {led && <ul className={styles.led}>{led.map((item) => <li key={item}>{item}</li>)}</ul>}
                  {more && <p className={styles.text}>{more}</p>}
                </li>
              ))}
            </ol>
          </section>
        ))}
        <div className={`actions ${styles.next}`}>
          <a className="button button-main" href={userData.resumeUrl}>View résumé</a>
          <Link className="button" href="/contact">Get in touch</Link>
        </div>
      </div>
    </>
  );
}
