const userData = {
  githubUsername: "nedlane",
  name: "Ned Lane",
  designation: "Software engineering student",
  email: "ned@nedlane.com",
  phone: "+61 473 005 455",
  address: "Brisbane, Queensland, Australia",
  siteUrl: "https://www.nedlane.com",
  description:
    "Brisbane software engineering student working across the software for UQ Racing's autonomous car, from path planning to ECU firmware. Looking for part-time or internship work in robotics.",
  hero: {
    headline: "I build software for autonomous race cars",
    intro: "Software engineering student at UQ and Autonomous Vehicle Technical Director at UQ Racing. Looking for part-time or internship work in Brisbane.",
  },
  skills: ["C++", "Python", "Rust", "TypeScript", "ROS 2", "CUDA", "CAN", "MoTeC M1", "Linux", "Docker", "Git"],
  overview:
    "To drive a track it has never seen, a car has to find the cones, build a map, plan a path, solve for a faster line, steer it, and know when to stop. I'm the Autonomous Vehicle Technical Director at UQ Racing, and I work with the team on every one of those layers. I've led the planner, the racing line optimiser, the path follower and our custom SLAM.",
  // The car's software, in the order the data moves through it.
  stack: [
    { id: "perception", title: "Perception", text: "A forward-facing LiDAR scans the track, and the detector picks out cones more than 30 m ahead. It runs in C++ and CUDA." },
    {
      id: "mapping",
      title: "Custom SLAM",
      text: "Our own SLAM, in C++ and CUDA, replaced an open-source system and tracks the car down to 2 cm. An error-state Kalman filter fuses LiDAR, IMU and dual-antenna GNSS, so it finds its place on the map while it's still drawing it.",
    },
    {
      id: "planner",
      title: "Planner",
      text: "On the first lap the car hasn't seen the track yet. The planner finds a drivable path through the cones it has found so far. Skidpad and acceleration have their own planners.",
    },
    {
      id: "optimiser",
      title: "Optimiser",
      text: "Once the first lap closes the map, the optimiser solves for the racing line and speed. It checks that the car clears every cone, and falls back to a checked centreline if it runs out of time.",
    },
    {
      id: "follower",
      title: "Follower",
      text: "The follower steers with pure pursuit, limits speed and torque at each wheel, and learns the car's understeer as it drives. The control loop moved from Python to C++.",
    },
    { id: "actuation", title: "Actuation", text: "A rebuilt ROS 2 node turns the follower's commands into CAN messages for the steering motor and ECU. It stops the car if a link or pose is lost." },
    { id: "firmware", title: "Firmware", text: "MoTeC M1 code on the ECU has the final say on whether the car can move." },
  ],
  work: [
    { title: "Simulator", description: "A rewrite of the team's simulator, based on the open-source EUFS one. It runs the driving stack in closed loop." },
    { title: "MoTeC M1 developer tools", description: "An open-source language server, linter, type checker and formatter in Rust, plus a VS Code extension. Co-developed with Christian Nucifora.", link: "https://github.com/nedlane/m1-vscode" },
    { title: "Team infrastructure", description: "The Linux router that gives car telemetry priority in the workshop, the team's CI runner and its vehicle recording archive." },
    { title: "Electronics", description: "I help with wiring harnesses, board design and electrical integration on the autonomous car." },
  ],
  about: {
    title: "I'm a software engineering student at UQ who works on autonomous race cars",
    sections: [
      { title: "Study", text: "I study a Bachelor of Engineering (Software) and Master of Engineering (Software) at the University of Queensland, and expect to graduate in July 2029." },
      { title: "On the car", text: "I'm the Autonomous Vehicle Technical Director at UQ Racing, the university's Formula SAE team, and I work across the software that drives the car. I've led the design of the planner and racing line optimiser, the path follower, our custom SLAM, and the rebuild of the steering and ECU interface. I also work with teammates on LiDAR cone detection and the ECU firmware." },
    ],
    highlight: "The part I like best is working out why a robot is wrong about the world.",
    more: [
      { title: "For the team", text: "I also led a rewrite of the team's simulator, and I build tools for its engineers: an open-source toolchain for MoTeC M1 scripts, the workshop network, the CI runner and the team website. I help with the car's wiring harnesses, board design and electrical integration too." },
      { title: "Safety and business", text: "I've been the team's Occupational Health and Safety Lead since 2025 and Business Lead in 2026, so I look after risk assessments, sponsorship and events." },
    ],
    opportunities: "I'm looking for part-time or internship work in Brisbane in robotics, autonomy or embedded software. I'm available two days a week during semester, with up to three by arrangement.",
  },
  // Grouped by where, newest first.
  experience: [
    {
      place: "UQ Racing",
      link: "https://uqracing.com",
      roles: [
        { title: "Autonomous Vehicle Technical Director", year: "2027 to present" },
        {
          title: "Autonomous Vehicle Software",
          year: "2025 to present",
          text: "Work across the software for the team's autonomous car. Led the design of:",
          led: ["The planner and racing line optimiser", "The path follower", "Our custom SLAM", "The rebuild of the steering and ECU interface", "A rewrite of the simulator"],
          more: "Work with teammates on LiDAR cone detection and, since June 2026, the car's ECU firmware. Also help with wiring harnesses, board design and electrical integration.",
        },
        { title: "Business Lead and OHS Lead", year: "2025 to 2026", text: "OHS Lead since 2025 and Business Lead in 2026. Look after risk assessments and safe work procedures, and manage sponsorship and events." },
      ],
    },
    {
      place: "Officeworks",
      link: "https://www.officeworks.com.au",
      roles: [{ title: "Team Member", year: "2024 to present", text: "Help customers choose technology products and troubleshoot enquiries, and support checkout and online order fulfilment." }],
    },
    {
      place: "The University of Queensland",
      link: "https://www.uq.edu.au",
      roles: [{ title: "Bachelor of Engineering (Software) and Master of Engineering (Software)", year: "2024 to July 2029 (expected)" }],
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
