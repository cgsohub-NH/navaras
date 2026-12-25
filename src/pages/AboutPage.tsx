import { motion } from 'framer-motion';
import { ArrowRight, Compass, Eye, HeartHandshake, Target, Zap } from 'lucide-react';
import { TricolorDivider } from '../components/TricolorDivider';
import { MEDIA_ASSETS } from '../lib/constants';
import type { PageRoute } from '../types';

export function AboutPage({ onNavigate }: { onNavigate: (route: PageRoute) => void }) {
  const coreValues = [
    {
      title: 'Curiosity First',
      desc: 'We reward students who ask sharp questions and test assumptions with working prototypes.',
    },
    {
      title: 'Open Collaboration',
      desc: 'Ideas multiply across departments. Engineers, designers, researchers, and writers build side by side.',
    },
    {
      title: 'Craft & Reliability',
      desc: 'Whether writing firmware or designing an exhibition poster, details matter.',
    },
    {
      title: 'Inclusive Mentorship',
      desc: 'First-year explorers receive the same workshop access and encouragement as senior leads.',
    },
  ];

  const objectives = [
    'Run hands-on workshops, hackathons, and technical clinics throughout every academic term.',
    'Maintain an accessible project showcase documenting real student engineering and design outcomes.',
    'Connect promising teams with faculty mentors, alumni founders, and seed prototyping resources.',
    'Cultivate responsible leadership and practical problem-solving habits across campus.',
  ];

  const pillars = [
    {
      title: 'Our Mission',
      icon: Target,
      accent: 'from-[#FF9933] to-[#F57C00]',
      text: 'To provide students with a collaborative environment, practical opportunities, mentorship, and resources to transform innovative ideas into meaningful solutions.',
    },
    {
      title: 'Our Vision',
      icon: Eye,
      accent: 'from-[#000080] to-[#1E3A8A]',
      text: 'To create a generation of innovative thinkers, responsible leaders, and creative problem-solvers who shape India’s future through technology and teamwork.',
    },
    {
      title: 'Our Purpose',
      icon: Compass,
      accent: 'from-[#138808] to-[#0D6B05]',
      text: 'To bridge academic curiosity with real-world creation—giving every branch and year a respectful space to experiment, lead, fail safely, and ship lasting impact.',
    },
  ];

  return (
    <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 py-14 lg:py-20 space-y-20">
      {/* Intro Split */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-10 items-stretch">
        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-6 space-y-5 rounded-3xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-7 sm:p-10 shadow-xl flex flex-col justify-center"
        >
          <TricolorDivider className="w-20 rounded-full h-[3px]" />
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#C96400] dark:text-[#FF9933]">
            About NAVARAS
          </p>
          <h1 className="text-4xl sm:text-5xl font-extrabold tracking-tight text-[#080B16] dark:text-white leading-[1.08]">
            Where campus curiosity becomes real-world impact
          </h1>
          <p className="text-base text-slate-700 dark:text-slate-300 leading-relaxed">
            NAVARAS – Campus Innovators is an open Indian student community dedicated to creativity, collaboration, entrepreneurship, technology, leadership, and problem-solving.
          </p>
          <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">
            What started as a small weekend reading and hardware table grew into a multi-disciplinary platform where students launch prototypes, organize hackathons, share research, and build friendships around making things that matter.
          </p>
          <div className="pt-2 flex flex-wrap gap-3">
            <button
              onClick={() => onNavigate('/team')}
              className="btn-navaras btn-navaras-primary px-6 py-3 text-sm group"
            >
              Meet Our Team
              <ArrowRight className="w-4 h-4 transition-transform duration-200 group-hover:translate-x-1" />
            </button>
            <button
              onClick={() => onNavigate('/contact')}
              className="btn-navaras btn-navaras-outline px-6 py-3 text-sm"
            >
              Get in Touch
            </button>
          </div>
        </motion.div>

        <motion.div
          initial={{ opacity: 0, y: 16 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.5, delay: 0.08, ease: [0.16, 1, 0.3, 1] }}
          className="lg:col-span-6"
        >
          <div className="h-full min-h-[280px] rounded-3xl overflow-hidden border border-white/75 dark:border-slate-700/70 shadow-xl">
            <img
              src={MEDIA_ASSETS.hackathon}
              alt="NAVARAS students collaborating in a modern design studio"
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover"
            />
          </div>
        </motion.div>
      </section>

      {/* Mission, Vision & Purpose */}
      <section className="grid grid-cols-1 md:grid-cols-3 gap-6">
        {pillars.map((item, idx) => {
          const Icon = item.icon;
          return (
            <motion.article
              key={item.title}
              initial={{ opacity: 0, y: 16 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.42, delay: idx * 0.07 }}
              className="navaras-card-interactive rounded-2xl navaras-flag-card border border-white/75 dark:border-slate-700/70 overflow-hidden shadow-xl flex flex-col"
            >
              <div className={`h-1.5 w-full bg-gradient-to-r ${item.accent}`} aria-hidden="true" />
              <div className="p-8 flex-1 flex flex-col">
                <span className={`inline-flex h-11 w-11 items-center justify-center rounded-xl bg-gradient-to-br ${item.accent} text-white mb-5 shadow-md`}>
                  <Icon className="w-5 h-5" />
                </span>
                <h2 className="text-xl font-bold text-[#080B16] dark:text-white mb-3">{item.title}</h2>
                <p className="text-sm sm:text-[15px] text-slate-700 dark:text-slate-300 leading-relaxed flex-1">
                  {item.text}
                </p>
              </div>
            </motion.article>
          );
        })}
      </section>

      {/* Core Values */}
      <section>
        <div className="mb-8 rounded-2xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-6 sm:p-8 shadow-lg">
          <p className="text-xs font-semibold uppercase tracking-[0.08em] text-[#000080] dark:text-[#FF9933] mb-2">
            Core Values
          </p>
          <h2 className="text-3xl font-bold tracking-tight text-[#080B16] dark:text-white">
            Principles that guide our studio
          </h2>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-5">
          {coreValues.map((v, i) => (
            <div
              key={v.title}
              className="navaras-card-interactive rounded-2xl border border-white/75 dark:border-slate-700/70 navaras-flag-card p-6 shadow-lg"
            >
              <span className="font-mono tabular-nums text-xs font-bold text-[#C96400] dark:text-[#FF9933]">
                0{i + 1}
              </span>
              <h3 className="text-base font-bold text-[#080B16] dark:text-white mt-3 mb-2">{v.title}</h3>
              <p className="text-sm text-slate-600 dark:text-slate-300 leading-relaxed">{v.desc}</p>
            </div>
          ))}
        </div>
      </section>

      {/* What Makes Us Different + Objectives */}
      <section className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        <div className="lg:col-span-5 rounded-2xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-7 sm:p-8 shadow-xl space-y-4">
          <div className="inline-flex items-center gap-2 text-xs font-semibold uppercase tracking-[0.08em] text-[#138808] dark:text-emerald-400">
            <Zap className="w-4 h-4" />
            What Makes NAVARAS Different
          </div>
          <h2 className="text-3xl font-bold tracking-tight text-[#080B16] dark:text-white">
            Built for momentum, not just membership lists
          </h2>
          <p className="text-sm text-slate-700 dark:text-slate-300 leading-relaxed">
            Instead of passive lecture clubs, every NAVARAS semester centers on concrete build cohorts, documented demos, and peer-reviewed launches. Anyone with a curious mind can join a track and ship something tangible before finals.
          </p>
          <div className="flex flex-wrap items-center gap-6 pt-3 text-sm font-medium text-[#080B16] dark:text-slate-200">
            <span className="inline-flex items-center gap-2">
              <HeartHandshake className="w-4 h-4 text-[#C96400] dark:text-[#FF9933]" /> Peer-led
            </span>
            <span className="inline-flex items-center gap-2">
              <Compass className="w-4 h-4 text-[#138808] dark:text-emerald-400" /> Cross-discipline
            </span>
          </div>
        </div>

        <div className="lg:col-span-7 rounded-2xl navaras-flag-card border border-white/75 dark:border-slate-700/70 p-7 sm:p-8 shadow-xl">
          <h3 className="text-lg font-bold text-[#080B16] dark:text-white mb-5">Our Objectives</h3>
          <ul className="divide-y divide-slate-200/80 dark:divide-slate-800 border-y border-slate-200/80 dark:border-slate-800">
            {objectives.map((obj, idx) => (
              <li key={idx} className="py-4 flex items-start gap-4 text-sm text-slate-700 dark:text-slate-300">
                <span className="font-mono text-xs font-bold text-[#000080] dark:text-[#FF9933] pt-0.5 tabular-nums">
                  0{idx + 1}
                </span>
                <span className="leading-relaxed">{obj}</span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
}
