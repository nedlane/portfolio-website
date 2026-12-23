import React from "react";
import Link from "next/link";
import { RoughNotationGroup } from "react-rough-notation";
import { RainbowHighlight } from "./RainbowHighlight";
import userData from "@constants/data";

export default function Hero() {
  const { headline, highlight, highlightColor, intro } = userData.hero;

  return (
    <section className="max-w-6xl mx-auto px-6 pt-4 pb-20 md:pb-28">
      <RoughNotationGroup show={true}>
        <h1 className="text-[1.625rem] min-[400px]:text-3xl sm:text-5xl md:text-6xl lg:text-7xl xl:text-8xl font-bold text-gray-700 dark:text-white leading-tight sm:leading-tight md:leading-tight lg:leading-tight xl:leading-tight">
          {headline}{" "}
          <RainbowHighlight color={highlightColor}>{highlight}</RainbowHighlight>
        </h1>
      </RoughNotationGroup>
      <p className="max-w-3xl text-lg md:text-xl leading-relaxed text-gray-700 dark:text-gray-300 mt-8">{intro}</p>
      <div className="flex flex-wrap gap-4 mt-8">
        <a href={userData.resumeUrl} className="px-5 sm:px-6 py-3 rounded-md border border-purple-500 bg-purple-500 text-white font-semibold">View résumé</a>
        <Link href="/contact" className="px-5 sm:px-6 py-3 rounded-md border border-purple-500 text-gray-700 dark:text-gray-200 font-semibold">Get in touch</Link>
      </div>
    </section>
  );
}
