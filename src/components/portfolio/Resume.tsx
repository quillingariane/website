import React, { useRef } from 'react';
import { 
  Briefcase, 
  GraduationCap, 
  MapPin, 
  Mail, 
  Phone, 
  User,
  Heart,
  Code,
  Terminal,
  Download,
  Globe,
  Github,
  Linkedin,
  FolderGit2,
  Star,
  Sparkles,
  LucideIcon
} from 'lucide-react';
import { useReactToPrint } from 'react-to-print';

// --- Types ---
type Language = 'en' | 'fr';

interface ResumeProps {
  lang: Language;
}

interface TimelineEntry {
  role: string;
  company: string;
  period: string;
  location?: string;
  description?: string;
  bullets?: string[];
  tags?: string[];
}

// --- Helper Components ---
const KeywordTag = ({ text }: { text: string }) => (
  <span className="px-2.5 py-0.5 text-xs font-semibold rounded-full bg-primary/10 text-primary border border-primary/20 inline-block print:px-2 print:py-0.5 print:text-[10px]">
    #{text}
  </span>
);

const SectionTitle = ({ icon: Icon, title }: { icon: LucideIcon; title: string }) => (
  <div className="flex items-center gap-3 px-3.5 py-2 mb-5 rounded-r-xl border-l-4 border-primary bg-primary/[0.07] print:gap-2 print:px-2.5 print:py-1 print:mb-2.5 website-font">
    <div className="p-1.5 rounded-lg bg-primary text-primary-foreground shadow-sm print:p-1 flex-shrink-0">
      <Icon className="w-4 h-4 print:w-3.5 print:h-3.5" />
    </div>
    <h2 className="text-lg font-black uppercase tracking-wider text-foreground print:text-[13.5px]">
      {title}
    </h2>
  </div>
);

const SidebarTitle = ({ icon: Icon, title }: { icon: LucideIcon; title: string }) => (
  <h3 className="text-xs font-black uppercase tracking-wider text-primary pb-1.5 mb-3 border-b-2 border-primary/25 flex items-center gap-2 print:mb-1.5 print:pb-1 print:text-[11px]">
    <Icon className="text-primary w-4 h-4 print:w-3.5 print:h-3.5 flex-shrink-0" />
    <span>{title}</span>
  </h3>
);

const TimelineItem = ({ 
  role, company, period, location, description, bullets, tags 
}: TimelineEntry) => (
  <div className="relative pl-8 pb-7 print:pl-5 print:pb-3 print:break-inside-avoid border-l-2 border-muted last:pb-0 last:border-l-0">
    <div className="absolute -left-[9px] top-0.5 w-4 h-4 rounded-full bg-primary border-4 border-card print:w-3 print:h-3 print:-left-[7px] print:border-2"></div>
    
    <div className="flex flex-col sm:flex-row sm:justify-between sm:items-baseline mb-1 print:flex-row print:justify-between print:items-baseline print:mb-0.5 gap-1">
      <h4 className="text-base font-bold text-card-foreground print:text-[12.5px]">{role}</h4>
      <span className="text-xs font-semibold text-primary bg-primary/10 px-2.5 py-0.5 rounded-md print:text-[10px] print:px-1.5 print:py-0.5 whitespace-nowrap self-start sm:self-auto">
        {period}
      </span>
    </div>
    
    <div className="text-sm text-muted-foreground font-semibold mb-2.5 print:text-[11.5px] print:mb-1">
      {company} {location && `• ${location}`}
    </div>
    
    {description && (
      <p className="text-sm text-muted-foreground leading-relaxed print:text-[11.5px] print:leading-[1.35] mb-2.5 print:mb-1.5">
        {description}
      </p>
    )}

    {bullets && bullets.length > 0 && (
      <ul className="list-disc pl-4 space-y-1.5 text-sm text-muted-foreground leading-relaxed marker:text-primary print:pl-3.5 print:text-[11.5px] print:leading-[1.35] print:space-y-0.5 mb-3 print:mb-1.5">
        {bullets.map((bullet, idx) => (
          <li key={idx}>{bullet}</li>
        ))}
      </ul>
    )}

    {tags && tags.length > 0 && (
      <div className="flex flex-wrap gap-1.5 mt-1 print:gap-1 print:mt-0.5">
        {tags.map((tag, idx) => (
          <KeywordTag key={idx} text={tag} />
        ))}
      </div>
    )}
  </div>
);

const SkillBar = ({ label, level, width }: { label: string; level?: string; width?: number }) => (
  <div className="mb-2.5 print:mb-1.5">
    <div className="flex justify-between mb-1 print:mb-0.5">
      <span className="text-sm font-medium text-card-foreground print:text-[11.5px]">{label}</span>
      {level && <span className="text-xs text-muted-foreground print:text-[10px]">{level}</span>}
    </div>
    <div className="w-full bg-muted rounded-full h-1.5 print:h-1">
      <div className="bg-primary h-1.5 print:h-1 rounded-full opacity-85" style={{ width: width ? `${width}%` : '50%' }}></div>
    </div>
  </div>
);

// --- Data & Translations ---
const resumeData = {
  fr: {
    titles: {
      main: "Curriculum Vitae",
      subtitle: "Développement logiciel, intégration API et architecture full-stack.",
      download: "Télécharger PDF",
      summary: "Profil Développeur",
      languages: "Langues",
      softSkills: "Savoir-être",
      software: "Outils & Environnements",
      experience: "Expérience Professionnelle",
      projects: "Projets Techniques",
      personalProject: "Projet Personnel",
      education: "Formation Académique",
      programming: "Langages & Technologies",
      interests: "Centres d'intérêt"
    },
    profile: {
      role: "Développeur Full-Stack & Intégration API • Alternance",
      location: "Nantes / Montpellier, France",
    },
    summary: "Passionné par la conception d'architectures logicielles fiables et l'automatisation des flux métier. Habitué à concevoir et livrer des outils de production robustes, je souhaite mettre ma rigueur technique et ma polyvalence au service d'une équipe produit dès maintenant.",
    languages: [
      { name: "Français", level: "Natif" },
      { name: "Anglais", level: "Courant" }
    ],
    softSkills: ["Curiosité intellectuelle", "Sens de l'écoute", "Capacité d'adaptation", "Créativité", "Travail d'équipe"],
    software: [
      { name: "VSCode", detail: "Configuration avancée" },
      { name: "GIMP", detail: "Création graphique" },
      { name: "Suite Office", detail: "Excel, Word, PowerPoint" },
      { name: "Godot", detail: "Moteur de jeu" }
    ],
    experience: [
      {
        role: "Développeur Intégration API",
        company: "Synergie",
        location: "Orvault, France",
        period: "Avril 2026 - Juillet 2026",
        bullets: [
          "Conception et développement d'une application intégrée à Microsoft Teams (Teams Tab) reliant une base de données clients interne à RingCentral.",
          "Intégration des API existantes pour afficher automatiquement les fiches clients dans Teams lors des appels entrants.",
          "Développement d'un script AutoHotkey automatisant le déploiement de la solution sur les postes utilisateurs."
        ],
        tags: ["API", "Microsoft Teams", "RingCentral", "AutoHotkey", "Intégration"]
      },
      {
        role: "Développeur Full-Stack React & Node.js",
        company: "Synergie",
        location: "Orvault, France",
        period: "Juin 2025 - Août 2025",
        bullets: [
          "Développement d'une plateforme métier (React Admin, Node.js, WhatsApp API) pour accélérer le placement des intérimaires de la branche Care.",
          "Co-construction des fonctionnalités avec deux agences pilotes afin d'automatiser la prise de contact avec les candidats.",
          "Réduction significative des délais de réponse et de la perte de contrats face à la concurrence sur les missions urgentes."
        ],
        tags: ["React Admin", "Node.js", "WhatsApp API", "Full-Stack", "Automatisation"]
      }
    ],
    projects: [
      {
        name: "Crux - Table Virtuelle Modulaire (VTT)",
        period: "2026",
        bullets: [
          "Refonte d'un prototype sans sauvegarde vers une plateforme persistante intégrant comptes utilisateurs sécurisés et synchronisation de base de données.",
          "Implémentation de widgets modulaires : moteur de lancer de dés multi-systèmes, tirages de Tarot personnalisables et générateurs procéduraux (PNJ, quêtes).",
          "Conception d'un client de bureau doté d'une base de connaissances type Obsidian avec vue en graphe interactive."
        ],
        tags: ["VTT", "Modulaire", "Base de Données", "Client de Bureau", "Comptes Utilisateurs"]
      },
      {
        name: "Super Tic-Tac-Toe & Intelligence Artificielle",
        period: "Fin 2023 - Début 2024",
        bullets: [
          "Conception d'un moteur de jeu performant en langage C pour un Morpion récursif jouable dans le terminal.",
          "Implémentation d'une Intelligence Artificielle à 3 niveaux de difficulté (aléatoire, blocage stratégique, équilibrage dynamique).",
          "Création d'une interface en ASCII Art optimisée pour la lisibilité."
        ],
        tags: ["Optimisation", "Langage C", "Algorithmique", "Intelligence Artificielle", "Git/GitHub"]
      }
    ],
    education: [
      {
        role: "Master Informatique - Développement Logiciel (Bac +5)",
        company: "IRIS",
        location: "Montpellier, France",
        period: "Septembre 2026 - Septembre 2028",
        description: "Formation d'Expert en Informatique et Développement Logiciel en alternance : architecture logicielle, management agile et technologies full-stack avancées.",
        tags: ["Architecture Logicielle", "Management de Projet", "Agile", "Full-Stack"]
      },
      {
        role: "BUT Informatique",
        company: "IUT Lannion",
        location: "Lannion, France",
        period: "Septembre 2023 - Août 2026",
        description: "Parcours Réalisation d'applications : conception, développement, validation.",
        tags: ["Conception", "Développement", "Validation", "Algorithmique"]
      },
      {
        role: "Baccalauréat Général",
        company: "Blanche de Castille",
        location: "Nantes, France",
        period: "Obtenu en Juillet 2023",
        description: "Spécialités : Mathématiques et NSI (Numérique et Sciences Informatiques).",
        tags: ["Mathématiques", "NSI", "Algorithmique"]
      }
    ],
    skillLevels: {
      advanced: "Avancé",
      intermediate: "Intermédiaire",
      beginner: "Débutant"
    },
    interests: <>Passionné par le <strong>développement de jeux vidéo</strong> (Godot). Pratique de l'<strong>origami</strong> (patience, précision et géométrie). Intérêt pour la <strong>création graphique</strong> et le design UI.</>
  },
  en: {
    titles: {
      main: "Curriculum Vitae",
      subtitle: "Software engineering, API integration, and full-stack architecture.",
      download: "Download PDF",
      summary: "Developer Profile",
      languages: "Languages",
      softSkills: "Core Strengths",
      software: "Tools & Environments",
      experience: "Professional Experience",
      projects: "Technical Projects",
      personalProject: "Personal Project",
      education: "Academic Background",
      programming: "Tech Stack & Languages",
      interests: "Interests"
    },
    profile: {
      role: "Full-Stack & API Integration Developer • Apprenticeship",
      location: "Nantes / Montpellier, France",
    },
    summary: "Driven by building reliable software architectures and automating business workflows. Experienced in shipping pragmatic, end-to-end production tools, I am looking to bring technical rigor and versatility to a product engineering team immediately.",
    languages: [
      { name: "French", level: "Native" },
      { name: "English", level: "Fluent" }
    ],
    softSkills: ["Intellectual Curiosity", "Active Listening", "Adaptability", "Creativity", "Teamwork"],
    software: [
      { name: "VSCode", detail: "Advanced Configuration" },
      { name: "GIMP", detail: "Graphic Creation" },
      { name: "Office", detail: "Excel, Word, PowerPoint" },
      { name: "Godot", detail: "Game Engine" }
    ],
    experience: [
      {
        role: "API Integration Developer",
        company: "Synergie",
        location: "Orvault, France",
        period: "April 2026 - July 2026",
        bullets: [
          "Architected and developed a Microsoft Teams Tab application integrating an internal client database with RingCentral.",
          "Connected existing REST APIs to automatically display client records inside Teams during incoming calls.",
          "Created an AutoHotkey script to automate deployment across user workstations."
        ],
        tags: ["API", "Microsoft Teams", "RingCentral", "AutoHotkey", "Integration"]
      },
      {
        role: "Full-Stack React & Node.js Developer",
        company: "Synergie",
        location: "Orvault, France",
        period: "June 2025 - Aug 2025",
        bullets: [
          "Built a business platform (React Admin, Node.js, WhatsApp API) to accelerate temporary worker placement for the Care branch.",
          "Co-designed features with two pilot agencies to automate candidate outreach workflows.",
          "Reduced response times and prevented contract losses against competitors on urgent staffing missions."
        ],
        tags: ["React Admin", "Node.js", "WhatsApp API", "Full-Stack", "Automation"]
      }
    ],
    projects: [
      {
        name: "Crux - Modular Virtual Tabletop (VTT)",
        period: "2026",
        bullets: [
          "Migrated an ephemeral prototype into a persistent Virtual Tabletop (VTT) platform with secure user accounts and database synchronization.",
          "Implemented modular widgets including a multi-system dice roller, customizable Tarot draws, and procedural generators (NPCs, quests).",
          "Built a desktop client featuring an Obsidian-style knowledge base with an interactive graph view."
        ],
        tags: ["VTT", "Modular", "Database", "Desktop Client", "User Accounts"]
      },
      {
        name: "Super Tic-Tac-Toe & Artificial Intelligence",
        period: "Late 2023 - Early 2024",
        bullets: [
          "Designed a high-performance C game engine for a recursive terminal-based Tic-Tac-Toe.",
          "Implemented a 3-tier Artificial Intelligence featuring RNG, strategic blocking, and dynamic difficulty balancing.",
          "Created an optimized ASCII Art interface for terminal readability."
        ],
        tags: ["Optimization", "C Language", "Algorithms", "Artificial Intelligence", "Git/GitHub"]
      }
    ],
    education: [
      {
        role: "Master's Degree in Software Development (Bac +5)",
        company: "IRIS",
        location: "Montpellier, France",
        period: "Sept 2026 - Sept 2028",
        description: "Work-study Master's program focusing on software architecture, agile project management, and advanced full-stack technologies.",
        tags: ["Software Architecture", "Project Management", "Agile", "Full-Stack"]
      },
      {
        role: "BUT Computer Science",
        company: "IUT Lannion",
        location: "Lannion, France",
        period: "Sept 2023 - Aug 2026",
        description: "Application Development Track: software design, development, and validation.",
        tags: ["Design", "Development", "Validation", "Algorithms"]
      },
      {
        role: "General Baccalaureate",
        company: "Blanche de Castille",
        location: "Nantes, France",
        period: "Obtained July 2023",
        description: "Specialties: Mathematics and Computer Science (NSI).",
        tags: ["Mathematics", "Computer Science", "Algorithms"]
      }
    ],
    skillLevels: {
      advanced: "Advanced",
      intermediate: "Intermediate",
      beginner: "Beginner"
    },
    interests: <>Passionate about <strong>video game development</strong> (Godot). I practice <strong>origami</strong> (patience, precision, and geometry). Interest in <strong>graphic creation</strong> and UI design.</>
  }
};

// --- Main Component ---
export default function Resume({ lang = 'en' }: ResumeProps) {
  const componentRef = useRef<HTMLDivElement>(null);

  const handleDownload = useReactToPrint({
    contentRef: componentRef, 
    documentTitle: 'CV_Paul-Elouan_Guyard-Lecerf',
    pageStyle: `
      @page {
        size: A4 portrait;
        margin: 6mm;
      }
      @media print {
        body {
          -webkit-print-color-adjust: exact;
          print-color-adjust: exact;
        }
      }
    `,
  });

  const content = resumeData[lang];

  return (
    <section className="py-20 max-w-6xl mx-auto px-4 print:py-0 print:px-0">
      
      <button 
        onClick={handleDownload}
        className="hidden md:flex items-center gap-2 px-5 py-2.5 bg-primary text-primary-foreground rounded-full font-medium hover:opacity-90 transition-all shadow-lg shadow-primary/20 mb-8 print:hidden"
      >
        <Download className="w-[18px] h-[18px]" />
        {content.titles.download}
      </button>

      {/* CV Paper Container */}
      <div 
        id="resume"
        ref={componentRef} 
        className="bg-card rounded-3xl shadow-xl overflow-hidden border border-border grid grid-cols-1 lg:grid-cols-12 print:grid-cols-12 min-h-[1000px] print:min-h-0 print:shadow-none print:rounded-none print:border-none print:bg-white"
      >
        
        {/* --- LEFT COLUMN (Sidebar) --- */}
        <div className="lg:col-span-4 print:col-span-4 bg-muted/30 p-8 border-r border-border print:p-4 print:bg-gray-50/60">
          
          {/* Profile Header */}
          <div className="text-center lg:text-left print:text-left mb-8 print:mb-3.5">
            <img
              src="/images/assets/pfp.avif"
              alt="Paul-Elouan Guyard-Lecerf"
              className="w-32 h-32 mx-auto lg:mx-0 print:mx-0 rounded-full bg-gradient-to-br from-primary to-purple-600 mb-5 border-4 border-card shadow-md flex items-center justify-center print:w-[84px] print:h-[84px] print:mb-2 print:border-2 object-cover"
            />
            <h1 className="text-3xl font-extrabold text-foreground leading-tight mb-2 print:text-[21px] print:mb-0.5">
              Paul-Elouan <br/>
              <span className="text-primary">Guyard-Lecerf</span>
            </h1>
            <p className="text-base font-semibold text-muted-foreground print:text-[11.5px] leading-snug">
              {content.profile.role}
            </p>
          </div>

          <div className="space-y-7 print:space-y-3">
            {/* Contact Info */}
            <div className="space-y-3 text-sm print:space-y-1.5 print:text-[11.5px]">
              <div className="flex items-center gap-3 print:gap-2 text-muted-foreground">
                <Mail className="text-primary min-w-[14px] w-4 h-4 print:w-3.5 print:h-3.5" />
                <a href="mailto:paulelouan.guyardlecerf@proton.me" className="hover:text-primary transition-colors break-all">
                  paulelouan.guyardlecerf@proton.me
                </a>
              </div>
              <div className="flex items-center gap-3 print:gap-2 text-muted-foreground">
                <MapPin className="text-primary min-w-[14px] w-4 h-4 print:w-3.5 print:h-3.5" />
                <span>{content.profile.location}</span>
              </div>
              <div className="flex items-center gap-3 print:gap-2 text-muted-foreground">
                <Phone className="text-primary min-w-[14px] w-4 h-4 print:w-3.5 print:h-3.5" />
                <span>+33 6 64 96 77 67</span>
              </div>
              <div className='flex items-center gap-3 print:gap-2 text-muted-foreground'>
                <Globe className="text-primary min-w-[14px] w-4 h-4 print:w-3.5 print:h-3.5" />
                <a href="https://qtqwill.dev" target="_blank" rel="noreferrer" className="hover:text-primary transition-colors">qtqwill.dev</a>
              </div>
              <div className='flex items-center gap-3 print:gap-2 text-muted-foreground'>
                <Linkedin className="text-primary min-w-[14px] w-4 h-4 print:w-3.5 print:h-3.5" />
                <a href="https://www.linkedin.com/in/paul-elouan-guyard-lecerf-7666692a9" target="_blank" rel="noreferrer" className="hover:text-primary transition-colors truncate">linkedin.com/in/paul-elouan-guyard-lecerf</a>
              </div>
              <div className='flex items-center gap-3 print:gap-2 text-muted-foreground'>
                <Github className="text-primary min-w-[14px] w-4 h-4 print:w-3.5 print:h-3.5" />
                <a href="https://github.com/quillingariane" target="_blank" rel="noreferrer" className="hover:text-primary transition-colors truncate">github.com/quillingariane</a>
              </div>
            </div>

            <hr className="border-border print:my-1.5" />

            {/* Programming Languages */}
            <div>
              <SidebarTitle icon={Code} title={content.titles.programming} />
              <div className="flex flex-col space-y-1.5 print:space-y-0.5">
                <SkillBar label="C / Java" level={content.skillLevels.advanced} width={75} />
                <SkillBar label="Python" level={content.skillLevels.advanced} width={85} />
                <SkillBar label="PostgreSQL" level={content.skillLevels.advanced} width={80} />
                <SkillBar label="Bash / Linux" level={content.skillLevels.advanced} width={90} />
                <SkillBar label="JavaScript / React" level={content.skillLevels.advanced} width={75} />
                <SkillBar label="HTML / CSS" level={content.skillLevels.advanced} width={75} />
                <SkillBar label="PHP" level={content.skillLevels.intermediate} width={55} />
                <SkillBar label="Prisma / MongoDB" level={content.skillLevels.beginner} width={35} />
              </div>
            </div>

            {/* Spoken Languages */}
            <div>
              <SidebarTitle icon={User} title={content.titles.languages} />
              <div className="space-y-2.5 print:space-y-1">
                {content.languages.map((l, i) => (
                  <div key={i} className="flex justify-between w-full">
                    <span className="text-sm text-muted-foreground print:text-[11.5px]">{l.name}</span>
                    <span className="text-sm font-semibold text-foreground print:text-[11.5px]">{l.level}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Soft Skills */}
            <div>
              <SidebarTitle icon={Heart} title={content.titles.softSkills} />
              <div className="flex flex-wrap gap-1.5 print:gap-1">
                {content.softSkills.map((skill) => (
                  <span key={skill} className="px-2.5 py-1 bg-card border border-border rounded-full text-xs font-medium text-muted-foreground print:px-2 print:py-0.5 print:text-[10px]">
                    {skill}
                  </span>
                ))}
              </div>
            </div>

            {/* Tools & Software */}
            <div>
              <SidebarTitle icon={Terminal} title={content.titles.software} />
              <ul className="space-y-1.5 text-sm text-muted-foreground print:text-[11.5px] print:space-y-1">
                {content.software.map((sw, i) => (
                  <li key={i}><strong className="text-foreground">{sw.name}</strong> : {sw.detail}</li>
                ))}
              </ul>
            </div>

            {/* Interests */}
            <div>
              <SidebarTitle icon={Sparkles} title={content.titles.interests} />
              <p className="text-sm text-muted-foreground leading-relaxed print:text-[11px] print:leading-[1.35]">
                {content.interests}
              </p>
            </div>
          </div>
        </div>

        {/* --- RIGHT COLUMN (Main Content) --- */}
        <div className="lg:col-span-8 print:col-span-8 p-8 md:p-10 space-y-10 bg-card print:py-3.5 print:px-6 print:space-y-3.5">
          
          {/* Summary / Profile Section */}
          <div>
            <SectionTitle icon={Star} title={content.titles.summary} />
            <div className="bg-muted/30 rounded-2xl p-5 border border-border print:rounded-xl print:p-2.5 print:bg-gray-50/70 print:border-border/60">
              <p className="text-muted-foreground text-sm leading-relaxed print:text-[11.5px] print:leading-[1.35]">
                {content.summary}
              </p>
            </div>
          </div>

          {/* Experience Section */}
          <div>
            <SectionTitle icon={Briefcase} title={content.titles.experience} />
            <div className="space-y-2 print:space-y-1">
              {content.experience.map((job, index) => (
                <TimelineItem 
                  key={index} 
                  company={job.company} 
                  bullets={job.bullets} 
                  location={job.location} 
                  period={job.period} 
                  role={job.role} 
                  tags={job.tags} 
                />
              ))}
            </div>
          </div>

          {/* Projects Section */}
          <div>
            <SectionTitle icon={FolderGit2} title={content.titles.projects} />
            <div className="space-y-2 print:space-y-1">
              {content.projects.map((project, index) => (
                <TimelineItem 
                  key={index} 
                  company={content.titles.personalProject} 
                  bullets={project.bullets} 
                  period={project.period} 
                  role={project.name} 
                  tags={project.tags}
                />
              ))}
            </div>
          </div>

          {/* Education Section */}
          <div>
            <SectionTitle icon={GraduationCap} title={content.titles.education} />
            <div className="space-y-2 print:space-y-1">
              {content.education.map((edu, index) => (
                <TimelineItem 
                  key={index} 
                  company={edu.company} 
                  description={edu.description} 
                  location={edu.location} 
                  period={edu.period} 
                  role={edu.role} 
                  tags={edu.tags} 
                />
              ))}
            </div>
          </div>

        </div>
      </div>
    </section>
  );
}