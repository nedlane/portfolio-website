import React from "react";
import Head from "next/head";
import { useRouter } from "next/router";
import Navbar from "./Navbar";
import Footer from "./Footer";
import userData from "@constants/data";

export default function ContainerBlock({ children, wide = false, scene = false, ...customMeta }) {
  const router = useRouter();
  const address = `${userData.siteUrl}${router.asPath.split(/[?#]/)[0]}`; // the page itself, without any tracking tags
  const meta = {
    title: `Ned Lane | ${userData.designation}`,
    description: userData.description,
    image: `${userData.siteUrl}/track/share.jpg?v=4`,
    type: "website",
    ...customMeta,
  };
  return (
    <>
      <Head>
        <title>{meta.title}</title>
        <meta name="robots" content="follow, index" />
        <meta content={meta.description} name="description" />
        <meta
          property="og:url"
          content={address}
        />
        <link
          rel="canonical"
          href={address}
        />
        <meta property="og:type" content={meta.type} />
        <meta property="og:site_name" content={userData.name} />
        <meta property="og:description" content={meta.description} />
        <meta property="og:title" content={meta.title} />
        <meta property="og:image" content={meta.image} />
        <meta name="twitter:card" content="summary_large_image" />
        {meta.date && (
          <meta property="article:published_time" content={meta.date} />
        )}
      </Head>
      <a className="skip-link" href="#content">Skip to content</a>
      {wide ? (
        <div className={scene ? "on-scene" : undefined}>
          <div className="page over-scene"><Navbar /></div>
          <main id="content">{children}</main>
          <div className="page above-scene"><Footer /></div>
        </div>
      ) : (
        <div className="page">
          <Navbar />
          <main id="content">{children}</main>
          <Footer />
        </div>
      )}
    </>
  );
}
