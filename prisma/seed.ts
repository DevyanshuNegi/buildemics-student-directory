/**
 * Seeds DEMO data so the directory is not empty.
 * Every seeded student is fictional and flagged isSample=true (shown as "Demo" in the UI).
 *
 *   npm run seed          add/refresh demo students + a test login
 *   npm run seed:clear    remove all demo students
 */
import { PrismaClient } from "@prisma/client";
import bcrypt from "bcryptjs";

const db = new PrismaClient();

const DEMO_PASSWORD = "Demo-Pass-123";

type Seed = {
  slug: string;
  name: string;
  school: string;
  grade: string;
  headline: string;
  bio: string;
  skills: string[];
  subjects: string[];
  research: { title: string; description: string; role: string }[];
  projects: { title: string; description: string; url: string }[];
  links: { label: string; url: string }[];
  isResearcher: boolean;
  hideSchool?: boolean;
};

const students: Seed[] = [
  {
    slug: "aanya-sharma-demo",
    name: "Aanya Sharma",
    school: "Delhi Public School, Bangalore",
    grade: "Grade 12",
    headline: "Modelling urban heat islands with satellite data",
    bio: "Aanya studies how city layouts change local temperatures. She completed a mentored research project with a climate scientist and presented her findings at a regional science fair.",
    skills: ["Python", "GIS", "Data Analysis", "Matplotlib", "Remote Sensing"],
    subjects: ["Climate Science", "Environmental Science"],
    research: [
      { title: "Urban heat islands in Bengaluru", description: "Combined Landsat surface-temperature data with land-use maps to find which neighbourhoods run hottest and why. Suggested tree-cover targets per ward.", role: "Lead researcher, mentored by a PhD in atmospheric science" },
    ],
    projects: [{ title: "Heat map explorer", description: "A small web app that overlays surface temperature on a city map.", url: "https://example.com/heat-map" }],
    links: [{ label: "GitHub", url: "https://github.com/example" }],
    isResearcher: true,
  },
  {
    slug: "rohan-mehta-demo",
    name: "Rohan Mehta",
    school: "The International School, Pune",
    grade: "Grade 11",
    headline: "Building small language models that run on a phone",
    bio: "Rohan is interested in making machine learning efficient enough to run offline. He worked with a PhD mentor on compressing text classifiers.",
    skills: ["Python", "PyTorch", "Machine Learning", "NLP", "Git"],
    subjects: ["Machine Learning", "Computer Science"],
    research: [
      { title: "Quantising text classifiers for low-end phones", description: "Compared 8-bit and 4-bit quantisation on a sentiment model and measured accuracy against size and latency.", role: "Researcher" },
    ],
    projects: [{ title: "Offline spam filter", description: "Android app that filters SMS spam fully on-device.", url: "" }],
    links: [{ label: "Portfolio", url: "https://example.com/rohan" }],
    isResearcher: true,
  },
  {
    slug: "meera-iyer-demo",
    name: "Meera Iyer",
    school: "Kodaikanal International School",
    grade: "Grade 10",
    headline: "Studying how soil microbes affect crop yield",
    bio: "Meera runs small greenhouse experiments comparing soil treatments. She likes turning messy field data into clear charts.",
    skills: ["Lab Techniques", "R", "Statistics", "Scientific Writing"],
    subjects: ["Biology", "Agriculture"],
    research: [
      { title: "Soil microbiome and tomato yield", description: "Grew 120 plants across four soil treatments and tested whether compost tea changed yield and disease rate.", role: "Lead researcher" },
    ],
    projects: [],
    links: [],
    isResearcher: true,
    hideSchool: true,
  },
  {
    slug: "kabir-singh-demo",
    name: "Kabir Singh",
    school: "Mayo College, Ajmer",
    grade: "Grade 12",
    headline: "Low-cost solar tracker built from scrap parts",
    bio: "Kabir builds hardware projects with a focus on cheap renewable energy. His tracker raised panel output in his own tests.",
    skills: ["Arduino", "Electronics", "C++", "3D Printing", "CAD"],
    subjects: ["Renewable Energy", "Robotics"],
    research: [],
    projects: [
      { title: "Scrap-part solar tracker", description: "Two-axis tracker using a microcontroller and light sensors. Gained about 28% more energy than a fixed panel over a week.", url: "https://example.com/tracker" },
      { title: "Smart water tank monitor", description: "Ultrasonic sensor and phone alerts for rooftop tanks.", url: "" },
    ],
    links: [{ label: "GitHub", url: "https://github.com/example" }],
    isResearcher: false,
  },
  {
    slug: "ishita-rao-demo",
    name: "Ishita Rao",
    school: "National Public School, Indiranagar",
    grade: "Grade 11",
    headline: "Web developer making tools for local libraries",
    bio: "Ishita builds simple, accessible web apps. She volunteers with a community library to digitise its catalogue.",
    skills: ["React", "TypeScript", "Node.js", "Accessibility", "Figma"],
    subjects: ["Computer Science", "Design"],
    research: [],
    projects: [
      { title: "Community library catalogue", description: "Search and lending tracker used by a library with 4,000 books.", url: "https://example.com/library" },
    ],
    links: [{ label: "Portfolio", url: "https://example.com/ishita" }],
    isResearcher: false,
  },
  {
    slug: "arjun-nair-demo",
    name: "Arjun Nair",
    school: "Choice School, Kochi",
    grade: "Grade 12",
    headline: "Exploring exoplanet transits with public telescope data",
    bio: "Arjun analyses light curves from public missions to detect planet-like dips. He is learning to separate real signals from noise.",
    skills: ["Python", "NumPy", "Astropy", "Statistics"],
    subjects: ["Astrophysics", "Physics"],
    research: [
      { title: "Detecting transit candidates in archival light curves", description: "Built a pipeline that flattens stellar variability and flags periodic dips, then vetted candidates by hand.", role: "Researcher" },
    ],
    projects: [],
    links: [],
    isResearcher: true,
  },
  {
    slug: "sana-khan-demo",
    name: "Sana Khan",
    school: "Oakridge International School, Hyderabad",
    grade: "Grade 10",
    headline: "Behavioural economics of student spending",
    bio: "Sana surveyed classmates on how they spend and save pocket money, and tested which nudges changed behaviour.",
    skills: ["Survey Design", "Excel", "Statistics", "Public Speaking"],
    subjects: ["Economics", "Psychology"],
    research: [
      { title: "Do reminders change saving habits?", description: "Ran a four-week experiment with 60 students comparing two reminder styles.", role: "Lead researcher" },
    ],
    projects: [],
    links: [],
    isResearcher: false,
  },
  {
    slug: "dev-patel-demo",
    name: "Dev Patel",
    school: "Podar International School, Mumbai",
    grade: "Grade 11",
    headline: "Cryptography hobbyist and maths olympiad finalist",
    bio: "Dev enjoys number theory and has implemented several classic ciphers from scratch to understand how they break.",
    skills: ["Number Theory", "Python", "Rust", "Problem Solving"],
    subjects: ["Mathematics", "Computer Science"],
    research: [],
    projects: [
      { title: "Cipher lab", description: "Interactive demos of Caesar, Vigenere and RSA with step-by-step attacks.", url: "https://example.com/cipher-lab" },
    ],
    links: [{ label: "GitHub", url: "https://github.com/example" }],
    isResearcher: false,
  },
  {
    slug: "tara-menon-demo",
    name: "Tara Menon",
    school: "Bishop Cotton Girls' School",
    grade: "Grade 12",
    headline: "Biochemistry of low-cost water purification",
    bio: "Tara tested natural coagulants for cleaning turbid water and compared them with alum on cost and effectiveness.",
    skills: ["Chemistry", "Lab Techniques", "Data Analysis", "Scientific Writing"],
    subjects: ["Chemistry", "Environmental Science"],
    research: [
      { title: "Moringa seed extract as a coagulant", description: "Measured turbidity reduction across doses and water sources and fitted a dose-response curve.", role: "Lead researcher, mentored by a PhD in chemical engineering" },
    ],
    projects: [],
    links: [],
    isResearcher: true,
  },
  {
    slug: "neel-joshi-demo",
    name: "Neel Joshi",
    school: "Ahmedabad International School",
    grade: "Grade 9",
    headline: "Robotics club captain building a line-following rover",
    bio: "Neel leads a school robotics club and enjoys making robots that solve a concrete task.",
    skills: ["Arduino", "C++", "Robotics", "Teamwork"],
    subjects: ["Robotics"],
    research: [],
    projects: [
      { title: "Line-following rover", description: "PID-controlled rover that finished a school maze in under 40 seconds.", url: "" },
    ],
    links: [],
    isResearcher: false,
  },
];

async function clear() {
  const res = await db.profile.deleteMany({ where: { isSample: true } });
  await db.user.deleteMany({ where: { email: { endsWith: "@demo.buildemics.invalid" } } });
  console.log(`Removed ${res.count} demo profiles.`);
}

async function seed() {
  const hash = await bcrypt.hash(DEMO_PASSWORD, 10);

  for (const s of students) {
    const email = `${s.slug}@demo.buildemics.invalid`;
    const user = await db.user.upsert({
      where: { email },
      update: {},
      create: { email, passwordHash: hash },
    });
    const data = {
      name: s.name,
      school: s.school,
      grade: s.grade,
      headline: s.headline,
      bio: s.bio,
      skills: s.skills,
      subjects: s.subjects,
      research: s.research,
      projects: s.projects,
      links: s.links,
      isResearcher: s.isResearcher,
      isSample: true,
      hideSchool: s.hideSchool ?? false,
      consent: true,
      published: true,
      publishedAt: new Date(),
      aiGenerated: true,
    };
    await db.profile.upsert({
      where: { userId: user.id },
      update: data,
      create: { ...data, userId: user.id, slug: s.slug },
    });
  }

  // A blank account reviewers can sign in with to walk through the whole flow.
  await db.user.upsert({
    where: { email: "demo.student@example.com" },
    update: { passwordHash: hash },
    create: {
      email: "demo.student@example.com",
      passwordHash: hash,
      profile: { create: { slug: "demo-student-0001" } },
    },
  });

  console.log(`Seeded ${students.length} demo students.`);
  console.log(`Test login: demo.student@example.com / ${DEMO_PASSWORD}`);
}

(process.argv.includes("--clear") ? clear() : seed())
  .catch((e) => {
    console.error(e);
    process.exit(1);
  })
  .finally(() => db.$disconnect());
