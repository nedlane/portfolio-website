import React from "react";
import ContainerBlock from "../components/ContainerBlock";
import AboutMe from "../components/AboutMe";
import { getMedia } from "../lib/media";

export default function About({ media = null }) {
  return (
    <ContainerBlock title="About - Ned Lane" wide>
      <AboutMe photo={media?.about} />
    </ContainerBlock>
  );
}

export function getStaticProps() {
  return { props: { media: getMedia() } };
}
