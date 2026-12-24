import React from "react";
import { ReCaptchaProvider } from "next-recaptcha-v3";
import ContainerBlock from "../components/ContainerBlock";
import Contact from "../components/Contact";

export default function contact() {
  return (
    <ContainerBlock title="Contact - Ned Lane" wide scene>
      {/* Only the form needs reCAPTCHA, and its badge covers the buttons on other pages. */}
      <ReCaptchaProvider>
        <Contact />
      </ReCaptchaProvider>
    </ContainerBlock>
  );
}
