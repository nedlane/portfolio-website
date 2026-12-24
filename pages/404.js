import React from "react";
import Link from "next/link";
import ContainerBlock from "../components/ContainerBlock";

export default function NotFound() {
  return (
    <ContainerBlock title="Page not found - Ned Lane">
      <h1 className="page-title">This page doesn&apos;t exist</h1>
      <div className="actions" style={{ marginTop: 32 }}>
        <Link className="button button-main" href="/">Back to the track</Link>
        <Link className="button" href="/contact">Get in touch</Link>
      </div>
    </ContainerBlock>
  );
}
