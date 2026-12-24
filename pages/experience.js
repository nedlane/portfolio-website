import React from "react";
import ContainerBlock from "../components/ContainerBlock";
import Experience from "../components/Experience";
import { getMedia } from "../lib/media";

export default function ExperiencePage({ media = null }) {
  return (
    <ContainerBlock title="Experience - Ned Lane" wide>
      <Experience photo={media?.wide} />
    </ContainerBlock>
  );
}

export function getStaticProps() {
  return { props: { media: getMedia() } };
}
