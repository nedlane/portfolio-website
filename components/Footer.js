import React from "react";
import userData from "@constants/data";
import styles from "./Footer.module.css";

export default function Footer() {
  return (
    <footer className={styles.footer}>
      <ul>
        <li><a className="link" href={`mailto:${userData.email}`}>{userData.email}</a></li>
        <li><a className="link" href={userData.socialLinks.github}>GitHub</a></li>
        <li><a className="link" href={userData.socialLinks.linkedin}>LinkedIn</a></li>
        <li><a className="link" href={userData.socialLinks.instagram}>Instagram</a></li>
      </ul>
      <p>&copy; {userData.name} {new Date().getFullYear()}</p>
    </footer>
  );
}
