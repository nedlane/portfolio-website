const userData = {
  githubUsername: "nedlane",
  name: "Ned Lane",
  designation: "Software engineering student",
  avatarUrl: "/avatar.jpg",
  email: "ned@nedlane.com",
  phone: "+61 473 005 455",
  address: "Brisbane, Queensland, Australia",
  siteUrl: "https://www.nedlane.com",
  hero: {
    headline: "I build software for",
    highlight: "autonomous race cars",
    highlightColor: "#049EBD",
    intro: "Software engineering student at UQ and incoming Autonomous Vehicle Technical Director at UQ Racing. Looking for part-time or internship work in robotics, autonomy or embedded software in Brisbane.",
  },
  skills: ["C++", "Python", "Rust", "TypeScript", "ROS 2", "CUDA", "CAN", "MoTeC M1", "Linux", "Docker", "Git"],
  work: [
    { title: "Localisation", description: "A C++ and CUDA estimator that works out where the car is by fusing LiDAR, IMU and dual-antenna GNSS. It replaced an open-source system as the car's default." },
    { title: "Vehicle control", description: "Path following and the CAN interface to the steering motor and ECU, in C++ and ROS 2." },
    { title: "MoTeC M1 developer tools", description: "An open-source language server, linter, type checker and formatter in Rust, plus a VS Code extension. Co-developed with Christian Nucifora.", link: "https://github.com/nedlane/m1-vscode" },
    { title: "Team infrastructure", description: "The Linux router that gives car telemetry priority in the workshop, the team's CI runner and its vehicle recording archive." },
  ],
  about: {
    title:
      "I'm a software engineering student at UQ who builds the software that drives an autonomous race car",
    description: [
      "I study a Bachelor of Engineering (Software) and Master of Engineering (Software) at the University of Queensland, and expect to graduate in July 2029.",
      "At UQ Racing, the university's Formula SAE team, I work on localisation, path following, the CAN interface and the car's ECU firmware. In 2027 I take over as Autonomous Vehicle Technical Director. The part I like best is working out why a robot is wrong about the world.",
      "I also build tools for the team's engineers: an open-source toolchain for MoTeC M1 scripts, the workshop network, the CI runner and the team website.",
      "I've been the team's Occupational Health and Safety Lead since 2025 and Business Lead in 2026, so I own most of its risk assessments and manage sponsorship and events.",
    ],
    music: "Outside engineering, I play saxophone.",
    opportunities: "I'm looking for part-time or internship work in Brisbane in robotics, autonomy or embedded software. I'm available two days a week during semester, with up to three by arrangement.",
    currentProject: "autonomous race cars 🏎️",
    currentProjectUrl: "https://uqracing.com",
  },
  experience: [
    {
      title: "Autonomous Vehicle Software",
      company: "UQ Racing",
      year: "2025 to present",
      companyLink: "https://uqracing.com",
      desc: "Built the car's position estimator in C++ and CUDA, fusing LiDAR, IMU and GNSS. Main contributor to path planning and following, building on earlier members' work, and to the car's ECU firmware since June 2026. Rebuilt the ROS 2 node that commands the steering motor and ECU over CAN.",
    },
    {
      title: "Incoming Autonomous Vehicle Technical Director",
      company: "UQ Racing",
      year: "2027",
      companyLink: "https://uqracing.com",
      desc: "Appointed for 2027.",
    },
    {
      title: "Business Lead and OHS Lead",
      company: "UQ Racing",
      year: "2025 to 2026",
      companyLink: "https://uqracing.com",
      desc: "OHS Lead since 2025 and Business Lead in 2026. Own most of the team's risk assessments, write safe work procedures, and manage sponsorship and events.",
    },
    {
      title: "Team Member",
      company: "Officeworks",
      year: "2024 to present",
      companyLink: "https://www.officeworks.com.au",
      desc: "Help customers choose technology products and troubleshoot enquiries, and support checkout and online order fulfilment.",
    },
    {
      title: "Ensemble Technician",
      company: "St Joseph's College, Gregory Terrace",
      year: "2024 to October 2026",
      companyLink: "https://www.terrace.qld.edu.au/",
      desc: "Helped students learn repertoire and techniques during ensemble rehearsals, including students with diverse learning needs.",
    },
  ],
  resumeUrl: "/resume.pdf",
  socialLinks: {
    instagram: "https://instagram.com/nedlane.06",
    linkedin: "https://www.linkedin.com/in/nedlane/",
    github: "https://github.com/nedlane",
    facebook: "https://facebook.com/nedlane.06",
  },
};

export default userData;
