"use client";

import React, { useCallback, useEffect, useRef } from "react";
import userData from "@constants/data";
import { useReCaptcha } from "next-recaptcha-v3";
import { useState } from "react";
import ConfirmationPopup from "./ConfirmationPopup";
import styles from "./Contact.module.css";

export default function Contact() {
  const [formData, setFormData] = useState({
    name: "",
    email: "",
    message: "",
  });

  const [sending, setSending] = useState(false);
  // The button waits for this page's script, or the browser would try to send the form by itself.
  // Anything typed before then is kept.
  const [ready, setReady] = useState(false);
  const form = useRef(null);
  useEffect(() => {
    const { name, email, message } = form.current.elements;
    setFormData({ name: name.value, email: email.value, message: message.value });
    setReady(true);
  }, []);
  const busy = useRef(false); // blocks a second click before the button has had time to turn off
  const { executeRecaptcha } = useReCaptcha();
  const closeConfirmation = () => {
    // Keep the words and colour while it fades out.
    setConfirmationData((shown) => ({ ...shown, open: false }));
  };

  const [confirmationData, setConfirmationData] = useState({
    open: false,
    message: "",
    success: false,
  });

  const handleSubmit = useCallback(
    async (e) => {
      e.preventDefault();
      if (busy.current) return;
      busy.current = true;
      setSending(true);
      try {
        const token = await executeRecaptcha("form_submit");

        const validation_result = await fetch("/api/validate_recaptcha", {
          method: "POST",
          body: JSON.stringify({
            data: formData,
            token,
          }),
        });
        const valid = await validation_result.json();
        const success =
          validation_result.status >= 200 && validation_result.status < 300;
        setConfirmationData({
          open: true,
          message: valid.message,
          success: success,
        });
        if (success) {
          setFormData({
            name: "",
            email: "",
            message: "",
          });
        }
      } catch {
        setConfirmationData({ open: true, success: false, message: "The form is unavailable. Please email me directly." });
      } finally {
        busy.current = false;
        setSending(false);
      }
    },
    [executeRecaptcha, formData],
  );
  return (
    <>
      <div className={styles.world}>
        <div className={styles.scene} aria-hidden="true" />
        <div className={styles.layout}>
        <div className={styles.words}>
          <h1>Get in touch, let&apos;s talk</h1>
          <p className={styles.lead}>
            Fill in the details and I&apos;ll get back to you as soon as I can.
          </p>
          <ul className={styles.details}>
            <li className={styles.email}><a className="link" href={`mailto:${userData.email}`}>{userData.email}</a></li>
            <li><a className="link" href={`tel:${userData.phone.replace(/\s/g, "")}`}>{userData.phone}</a></li>
            <li>{userData.address}</li>
          </ul>
        </div>
        <div className={styles.form}>
          <noscript><p>The form needs JavaScript. Please email me instead.</p></noscript>
          <form
            ref={form}
            id="contact_form"
            className="form rounded-lg bg-white p-4 flex flex-col"
            onSubmit={handleSubmit}
          >
            <label htmlFor="name" className="text-sm text-gray-600 mx-4">
              {" "}
              Your Name
            </label>
            <input
              id="name"
              type="text"
              autoComplete="name"
              required
              minLength={2}
              maxLength={100}
              className="font-light rounded-md border focus:outline-none py-2 mt-2 px-1 mx-4 focus:ring-2 focus:border-none ring-blue-500"
              name="name"
              value={formData.name}
              onChange={(e) =>
                setFormData({ ...formData, name: e.target.value })
              }
            />
            <label htmlFor="email" className="text-sm text-gray-600 mx-4 mt-4">
              Email
            </label>
            <input
              id="email"
              type="email"
              autoComplete="email"
              required
              maxLength={200}
              pattern="[^\s@]+@[^\s@]+\.[^\s@]+"
              title="An email address, like name@example.com"
              className="font-light rounded-md border focus:outline-none py-2 mt-2 px-1 mx-4 focus:ring-2 focus:border-none ring-blue-500"
              name="email"
              value={formData.email}
              onChange={(e) =>
                setFormData({ ...formData, email: e.target.value })
              }
            />
            <label
              htmlFor="message"
              className="text-sm text-gray-600 mx-4 mt-4"
            >
              Message
            </label>
            <textarea
              id="message"
              required
              minLength={10}
              rows="4"
              className="font-light rounded-md border focus:outline-none py-2 mt-2 px-1 mx-4 focus:ring-2 focus:border-none ring-blue-500"
              maxLength="1500"
              name="message"
              value={formData.message}
              onChange={(e) =>
                setFormData({ ...formData, message: e.target.value })
              }
            ></textarea>
            <button
              type="submit"
              disabled={!ready || sending}
              className="bg-blue-500 rounded-md w-1/2 mx-4 mt-8 py-2 text-gray-50 text-xs font-bold"
            >
              {sending ? "Sending" : "Send Message"}
            </button>
          </form>
          <ConfirmationPopup
            isOpen={confirmationData.open}
            onClose={closeConfirmation}
            message={confirmationData.message}
            success={confirmationData.success}
          />
        </div>
        </div>
      </div>
    </>
  );
}
