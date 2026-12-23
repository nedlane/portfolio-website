import React from "react";
import Link from "next/link";
import userData from "@constants/data";

export default function AboutMe() {
  return (
    <section className="bg-white dark:bg-gray-800">
      <div className="max-w-6xl mx-auto px-6 relative z-10">
        <h1 className="text-5xl md:text-8xl lg:text-9xl font-bold py-12 md:py-20">About Me.</h1>
      </div>
      <div className="bg-[#F1F1F1] dark:bg-gray-900 -mt-16 md:-mt-24 pt-24 md:pt-36 pb-24">
        <div className="max-w-6xl mx-auto px-6">
          <p className="text-2xl md:text-4xl font-semibold" style={{ lineHeight: "3rem" }}>
            {userData.about.title}. Currently working on{" "}
            <a className="bg-purple-500 rounded-md px-2 py-1 text-white inline decoration-clone" href={userData.about.currentProjectUrl}>{userData.about.currentProject}</a>
          </p>
          <div className="grid md:grid-cols-3 gap-12 md:gap-20 mt-16 md:mt-20">
            <aside>
              <h2 className="text-xl font-semibold">Contact</h2>
              <p className="text-lg text-gray-600 dark:text-gray-300 mt-4 leading-relaxed">Send me an <a className="underline font-semibold" href={`mailto:${userData.email}`}>email</a> or use the <Link className="underline" href="/contact">contact form</Link>.</p>
              <h2 className="text-xl font-semibold mt-8">Job opportunities</h2>
              <p className="text-lg text-gray-600 dark:text-gray-300 mt-4 leading-relaxed">{userData.about.opportunities} Available with two weeks’ notice.</p>
              <a className="inline-block mt-4 underline font-semibold" href={userData.resumeUrl}>View résumé</a>
              <h2 className="text-xl font-semibold mt-8">Social links</h2>
              <ul className="mt-4 space-y-4 font-mono text-gray-600 dark:text-gray-300">
                {[['GitHub', userData.socialLinks.github], ['LinkedIn', userData.socialLinks.linkedin], ['Instagram', userData.socialLinks.instagram]].map(([label, href]) => <li key={label}><a className="hover:underline" href={href}>→ {label}</a></li>)}
              </ul>
            </aside>
            <div className="md:col-span-2">
              {userData.about.description.map((paragraph) => <p key={paragraph} className="text-xl leading-relaxed text-gray-700 dark:text-gray-300 mb-6">{paragraph}</p>)}
              <div className="grid sm:grid-cols-2 gap-6 sm:gap-10 items-center mb-10">
                <p className="text-xl leading-relaxed text-gray-700 dark:text-gray-300">{userData.about.music}</p>
                <figure>
                  <img src={userData.avatarUrl} alt="Ned Lane playing music" width="1024" height="683" className="w-full h-auto shadow" />
                  <figcaption className="flex items-center gap-3 mt-4 font-mono">
                    <svg aria-hidden="true" width="16" height="16" fill="currentColor" viewBox="0 0 16 16"><path fillRule="evenodd" d="M4.854 1.146a.5.5 0 0 0-.708 0l-4 4a.5.5 0 0 0 .708.708L4 2.707V12.5A2.5 2.5 0 0 0 6.5 15h8a.5.5 0 0 0 0-1h-8A1.5 1.5 0 0 1 5 12.5V2.707l3.146 3.147a.5.5 0 0 0 .708-.708l-4-4z" /></svg>
                    Playing music
                  </figcaption>
                </figure>
              </div>
              <h2 className="bg-purple-500 text-3xl rounded-md px-2 py-1 inline-block font-bold text-white mt-4">Tools I use</h2>
              <ul className="flex flex-wrap gap-x-6 gap-y-4 mt-8 text-lg font-mono" aria-label="Technical skills">
                {userData.skills.map((skill) => <li key={skill}>{skill}</li>)}
              </ul>
            </div>
          </div>
        </div>
      </div>
    </section>
  );
}
