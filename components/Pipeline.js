import React from "react";
import Link from "next/link";
import userData from "@constants/data";
import styles from "./Pipeline.module.css";

const SENSORS = ["LiDAR", "IMU", "GNSS"];
const [localisation, vehicleControl] = userData.work;

// Filled labels are software, outlined labels are hardware.
const Node = ({ as: Tag = "p", hardware = false, className = "", children }) => (
  <Tag className={`${styles.node} ${hardware ? styles.hardware : styles.software} ${className}`}>{children}</Tag>
);

const Wires = () => SENSORS.map((name, index) => (
  <span key={name} className={styles.wire} style={{ "--c": `var(--${name.toLowerCase()})`, "--i": index }} />
));

const WorkText = ({ item }) => (
  <div className={styles.text}>
    <h2>{item.title}</h2>
    <p>{item.description}</p>
  </div>
);

export default function Pipeline() {
  return (
    <>
      <section className={styles.opening}>
        <div>
          <h1 className={styles.headline}>{userData.hero.headline}</h1>
          <p className={styles.intro}>{userData.hero.intro}</p>
          <div className={`actions ${styles.actions}`}>
            <a className="button button-main" href={userData.resumeUrl}>View résumé</a>
            <Link className="button" href="/contact">Get in touch</Link>
          </div>
        </div>
        <div className={styles.sensors}>
          <Wires />
          <ul>
            {SENSORS.map((name) => <li key={name}><Node as="span" hardware>{name}</Node></li>)}
          </ul>
        </div>
      </section>

      <div className={styles.ribbon} aria-hidden="true"><Wires /></div>

      <section className={`${styles.stage} ${styles.bendsLeft} ${styles.estimator}`}>
        <Node className={`${styles.onRun} ${styles.fromRight}`}>Position estimator</Node>
        <WorkText item={localisation} />
      </section>

      <div className={styles.control}>
        <div className={`${styles.stage} ${styles.bendsRight} ${styles.planning}`}>
          <Node className={`${styles.onRun} ${styles.fromLeft}`}>Planning</Node>
        </div>
        <section className={`${styles.stage} ${styles.bendsLeft} ${styles.following}`}>
          <Node className={`${styles.onRun} ${styles.fromRight} ${styles.fromLeftWide}`}>Path following</Node>
          <WorkText item={vehicleControl} />
        </section>
        <div className={`${styles.stage} ${styles.can}`}>
          <Node className={`${styles.onRun} ${styles.fromLeft}`}>CAN interface</Node>
          <span className={styles.bus} />
          <span className={styles.tee} />
          <ul>
            {["Steering motor", "ECU"].map((name) => (
              <li key={name}><Node as="span" hardware className={`${styles.fromRight} ${styles.fromLeftWide}`}>{name}</Node></li>
            ))}
          </ul>
        </div>
      </div>
    </>
  );
}
