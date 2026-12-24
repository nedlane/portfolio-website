import ContainerBlock from "../components/ContainerBlock";
import Home from "../components/Home";
import { getMedia } from "../lib/media";

export default function HomePage({ media = null }) {
  return (
    <ContainerBlock wide scene>
      <Home media={media} />
    </ContainerBlock>
  );
}

export function getStaticProps() {
  return { props: { media: getMedia() } };
}
