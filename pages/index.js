import ContainerBlock from "../components/ContainerBlock";
import Hero from "../components/Hero";
import SelectedWork from "../components/SelectedWork";

export default function Home() {
  return (
    <ContainerBlock title="Ned Lane | Software engineering student" description="Brisbane software engineering student building localisation, control and firmware for an autonomous race car. Looking for part-time or internship work in robotics.">
      <Hero />
      <SelectedWork />
    </ContainerBlock>
  );
}
