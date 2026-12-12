import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'motion/react';
import {
  ArrowRight,
  BookOpen,
  CalendarClock,
  Check,
  ChevronDown,
  GraduationCap,
  LineChart,
  ShieldCheck,
  Sparkles,
  Users,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { useAuth } from '../context/AuthContext';

const HERO_IMG = '/src/assets/images/hero_campus_architecture_1797070539184.jpg';
const COMMONS_IMG = '/src/assets/images/campus_learning_commons_1797070540274.jpg';

const SOLUTIONS = {
  students: {
    title: 'Built for Focused Academic Progress',
    summary:
      'Every course enrollment, class timetable, attendance percentage, assignment upload, fee challan, and official transcript lives in one clear student workspace.',
    points: [
      'Real-time subject-wise attendance tracking with early warning alerts before eligibility drops.',
      'One-click transcript PDF download, fee challan exports, and library book reservations.',
      'Gemini-powered AI Academic Assistant for step-by-step explanations, flashcards, and practice MCQs.',
    ],
  },
  faculty: {
    title: 'Designed to Eliminate Administrative Friction',
    summary:
      'Faculty members spend less time reconciling spreadsheets and more time mentoring students across assigned courses.',
    points: [
      'Mark attendance for entire lecture sections in seconds with instant percentage recalculation.',
      'Publish assignments, review student file uploads, assign marks, and post structured feedback.',
      'Enter examination scores with automatic grade-scale mapping and course analytics.',
    ],
  },
  administrators: {
    title: 'Institutional Control Without Rigid Silos',
    summary:
      'University registrars, deans, and finance teams operate from a single source of truth with complete audit trails.',
    points: [
      'Automated classroom and faculty conflict detection when constructing weekly timetables.',
      'Configurable grading policies, attendance thresholds, academic sessions, and CSV student imports.',
      'Comprehensive PDF and CSV institutional reporting across enrollment, fees, and library circulation.',
    ],
  },
};

const FAQS = [
  {
    q: 'How does role-based access protect student grades and financial records?',
    a: 'Every API route validates a signed JWT session and enforces server-side role and ownership rules. Students can only view their own transcripts and fee ledgers, faculty can only grade and mark attendance for assigned courses, and administrators manage institutional configuration with full audit logging.',
  },
  {
    q: 'Can our university customize GPA scales and minimum attendance thresholds?',
    a: 'Yes. University Administrators and Super Admins can modify letter-grade cutoffs, grade-point weights, and attendance warning thresholds directly inside University Settings without touching source code.',
  },
  {
    q: 'How is the AI Academic Assistant & Performance Analyzer grounded?',
    a: 'All Gemini requests run securely through the backend server. The Performance Analyzer reads only verified database records for the selected student—never inventing marks or attendance figures—and produces targeted revision schedules.',
  },
  {
    q: 'Does CAMPUS360 process live credit card transactions?',
    a: 'CAMPUS360 manages university fee structures, challans, scholarships, concessions, and verified ledger payment records. It does not process live card payments directly.',
  },
];

export default function LandingPage() {
  const { user } = useAuth();
  const [activeSolution, setActiveSolution] = useState<'students' | 'faculty' | 'administrators'>('students');
  const [openFaq, setOpenFaq] = useState<number | null>(0);
  const [contactForm, setContactForm] = useState({ name: '', email: '', institution: '', message: '' });
  const [contactSubmitted, setContactSubmitted] = useState(false);

  const handleContactSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!contactForm.name.trim() || !contactForm.email.includes('@') || contactForm.message.trim().length < 10) {
      toast.error('Please enter your name, a valid institutional email, and a short message.');
      return;
    }
    setContactSubmitted(true);
    toast.success('Inquiry received. Our academic onboarding team will respond shortly.');
  };

  const scrollToSection = (id: string) => {
    const el = document.getElementById(id);
    if (el) el.scrollIntoView({ behavior: 'smooth' });
  };

  return (
    <div id="home" className="min-h-screen bg-slate-50 text-slate-900 dark:bg-slate-950 dark:text-slate-100">
      {/* Top Bar Contract: 3 clean zones separated by gap-8 */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md dark:border-slate-800/80 dark:bg-slate-950/90">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-8 px-6 py-4">
          <Link
            to="/"
            className="font-display text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap shrink-0 dark:text-white"
          >
            CAMPUS360
          </Link>

          <nav className="hidden items-center gap-7 text-sm font-medium text-slate-600 md:flex dark:text-slate-300">
            <button
              type="button"
              onClick={() => scrollToSection('home')}
              className="hover:text-blue-700 hover:underline underline-offset-4 whitespace-nowrap shrink-0 dark:hover:text-blue-400"
            >
              Home
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('features')}
              className="hover:text-blue-700 hover:underline underline-offset-4 whitespace-nowrap shrink-0 dark:hover:text-blue-400"
            >
              Features
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('solutions')}
              className="hover:text-blue-700 hover:underline underline-offset-4 whitespace-nowrap shrink-0 dark:hover:text-blue-400"
            >
              Solutions
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('about')}
              className="hover:text-blue-700 hover:underline underline-offset-4 whitespace-nowrap shrink-0 dark:hover:text-blue-400"
            >
              About
            </button>
            <button
              type="button"
              onClick={() => scrollToSection('contact')}
              className="hover:text-blue-700 hover:underline underline-offset-4 whitespace-nowrap shrink-0 dark:hover:text-blue-400"
            >
              Contact
            </button>
            <Link
              to="/login"
              className="hover:text-blue-700 hover:underline underline-offset-4 whitespace-nowrap shrink-0 dark:hover:text-blue-400"
            >
              Login
            </Link>
          </nav>

          <div className="shrink-0">
            <Link
              to={user ? '/dashboard' : '/register'}
              className="inline-flex items-center gap-2 rounded-lg bg-slate-900 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-blue-700 whitespace-nowrap shrink-0 dark:bg-blue-600 dark:hover:bg-blue-500"
            >
              <span>{user ? 'Open Dashboard' : 'Get Started'}</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </Link>
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="mx-auto max-w-7xl px-6 pt-12 pb-16 lg:pt-20 lg:pb-20">
        <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12">
          <motion.div
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.35, ease: [0.16, 1, 0.3, 1] }}
            className="flex flex-col justify-between lg:col-span-6"
          >
            <div>
              <p className="text-xs font-semibold tracking-wide text-blue-700 dark:text-blue-400">
                One Campus · Every Connection · Smarter Education
              </p>
              <h1
                className="mt-4 font-display font-bold tracking-tight text-slate-900 dark:text-white"
                style={{ fontSize: 'clamp(2.25rem, 4vw, 3.65rem)', lineHeight: 1.08, textWrap: 'balance' }}
              >
                The Future of University Management Starts Here.
              </h1>
              <p className="mt-5 max-w-xl text-base leading-relaxed text-slate-600 dark:text-slate-300">
                CAMPUS360 unifies student records, faculty instruction, conflict-free scheduling, examinations, fee ledgers, library circulation, and Gemini-powered academic intelligence inside one coherent university operating system.
              </p>

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <Link
                  to={user ? '/dashboard' : '/login'}
                  className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-blue-800 whitespace-nowrap shrink-0"
                >
                  <span>Get Started</span>
                  <ArrowRight className="h-4 w-4" />
                </Link>
                <button
                  type="button"
                  onClick={() => scrollToSection('features')}
                  className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-6 py-3 text-sm font-semibold text-slate-800 transition-colors hover:bg-slate-100 whitespace-nowrap shrink-0 dark:border-slate-700 dark:bg-slate-900 dark:text-slate-100 dark:hover:bg-slate-800"
                >
                  <span>Explore Platform</span>
                </button>
              </div>
            </div>

            <div className="mt-10 border-t border-slate-200 pt-6 text-xs text-slate-500 dark:border-slate-800 dark:text-slate-400">
              <span>Role-isolated portals for Super Admins, Registrars, Faculty, and Students</span>
              <span className="mx-2" aria-hidden="true">·</span>
              <span>Built-in Demo Workspace Ready</span>
            </div>
          </motion.div>

          <div className="lg:col-span-6">
            <div className="relative h-full min-h-[320px] overflow-hidden rounded-2xl border border-slate-200 bg-slate-900 dark:border-slate-800">
              <img
                src={HERO_IMG}
                alt="Contemporary university campus courtyard at golden hour"
                referrerPolicy="no-referrer"
                className="h-full w-full object-cover lg:h-full"
              />
              <div className="absolute inset-0 bg-gradient-to-t from-slate-950/85 via-slate-950/20 to-transparent" />
              <div className="absolute right-5 bottom-5 left-5 rounded-xl border border-white/15 bg-slate-950/80 p-4 text-white backdrop-blur-md">
                <div className="flex items-center justify-between gap-4 border-b border-white/10 pb-2.5">
                  <span className="font-display text-sm font-semibold">Fall 2026 Academic Operations</span>
                  <span className="font-mono text-xs text-blue-300 tabular-nums">4 Active Departments</span>
                </div>
                <div className="mt-3 grid grid-cols-3 gap-4 text-xs">
                  <div>
                    <div className="text-slate-400">Attendance Avg</div>
                    <div className="mt-0.5 font-mono text-base font-semibold tabular-nums">92.4%</div>
                  </div>
                  <div>
                    <div className="text-slate-400">Conflict Check</div>
                    <div className="mt-0.5 font-mono text-base font-semibold tabular-nums">0 Clashes</div>
                  </div>
                  <div>
                    <div className="text-slate-400">AI Study Tutor</div>
                    <div className="mt-0.5 font-mono text-base font-semibold tabular-nums">Gemini 4</div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Full-width 4-column Platform Metrics Strip */}
        <div className="mt-10 grid grid-cols-2 gap-4 rounded-xl border border-slate-200 bg-white p-6 md:grid-cols-4 dark:border-slate-800 dark:bg-slate-900">
          <div>
            <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-white">20+</div>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Connected Academic & ERP Modules</div>
          </div>
          <div>
            <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-white">4 Roles</div>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Dedicated Dashboards & RBAC Permissions</div>
          </div>
          <div>
            <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-white">100%</div>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Transparent GPA & Attendance Math</div>
          </div>
          <div>
            <div className="font-mono text-2xl font-bold text-slate-900 tabular-nums dark:text-white">PDF / CSV</div>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">Instant Transcripts, IDs & Reports</div>
          </div>
        </div>
      </section>

      {/* Feature Bento Grid */}
      <section id="features" className="border-t border-slate-200 bg-white py-20 dark:border-slate-800 dark:bg-slate-900/40">
        <div className="mx-auto max-w-7xl px-6">
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white" style={{ textWrap: 'balance' }}>
              Every University Workflow, Engineered as One Connected System
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Replace disconnected spreadsheets, legacy grade portals, and manual challan books with synchronized academic, financial, and AI tools.
            </p>
          </div>

          <div className="mt-12 grid grid-cols-1 gap-5 md:grid-cols-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 md:col-span-2 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-400">01. Academic Core & Student Lifecycle</span>
                <Users className="h-4 w-4 text-slate-400" />
              </div>
              <h3 className="mt-3 font-display text-xl font-semibold text-slate-900 dark:text-white">
                Complete Student, Faculty, Department & Course Directory
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Manage admissions, CSV bulk student imports, department degree programs, credit-hour loads, faculty assignments, digital student ID cards, and full academic histories from one searchable registry.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-400">02. Conflict-Free Scheduling</span>
                <CalendarClock className="h-4 w-4 text-slate-400" />
              </div>
              <h3 className="mt-3 font-display text-lg font-semibold text-slate-900 dark:text-white">
                Timetables & Attendance
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Automatic room and instructor conflict detection on schedule creation, paired with live lecture attendance tracking and low-attendance alerts.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-400">03. Examinations & GPA</span>
                <GraduationCap className="h-4 w-4 text-slate-400" />
              </div>
              <h3 className="mt-3 font-display text-lg font-semibold text-slate-900 dark:text-white">
                Configurable Grading & Transcripts
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Schedule midterms and finals, record marks, compute semester GPA and cumulative CGPA using configurable university rules, and export official PDF transcripts.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 md:col-span-2 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-400">04. Gemini AI Academic Intelligence</span>
                <Sparkles className="h-4 w-4 text-slate-400" />
              </div>
              <h3 className="mt-3 font-display text-xl font-semibold text-slate-900 dark:text-white">
                AI Academic Assistant & Student Performance Analyzer
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Students generate study notes, flashcards, code walkthroughs, and practice MCQs tailored by subject and difficulty—while the Performance Analyzer turns verified exam and attendance records into structured weekly revision plans.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-400">05. Bursar & Fee Ledger</span>
                <LineChart className="h-4 w-4 text-slate-400" />
              </div>
              <h3 className="mt-3 font-display text-lg font-semibold text-slate-900 dark:text-white">
                Challans, Concessions & Receipts
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Track tuition, examination fees, scholarships, partial installments, overdue balances, and downloadable PDF fee challans.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-400">06. Library & LMS</span>
                <BookOpen className="h-4 w-4 text-slate-400" />
              </div>
              <h3 className="mt-3 font-display text-lg font-semibold text-slate-900 dark:text-white">
                Assignments & Catalog Circulation
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Collect student assignment files, manage grading rubrics, and oversee campus library inventory, book reservations, and overdue returns.
              </p>
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-6 dark:border-slate-800 dark:bg-slate-900">
              <div className="flex items-center justify-between">
                <span className="font-mono text-xs font-semibold text-blue-700 dark:text-blue-400">07. Governance & Audit</span>
                <ShieldCheck className="h-4 w-4 text-slate-400" />
              </div>
              <h3 className="mt-3 font-display text-lg font-semibold text-slate-900 dark:text-white">
                Enterprise Security & Reports
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                Bcrypt password hashing, server-verified JWT sessions, ownership checks, rate limiting, and institutional audit logs.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* Role Solutions & Visual Commons Section */}
      <section id="solutions" className="mx-auto max-w-7xl px-6 py-20">
        <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12">
          <div className="lg:col-span-6">
            <h2 className="font-display text-3xl font-bold tracking-tight text-slate-900 dark:text-white">
              Tailored Workflows for Every Campus Stakeholder
            </h2>
            <p className="mt-3 text-sm text-slate-600 dark:text-slate-300">
              Select a role below to inspect how CAMPUS360 streamlines daily academic and administrative work.
            </p>

            <div className="mt-6 inline-flex rounded-lg bg-slate-200/70 p-1 dark:bg-slate-800">
              {(['students', 'faculty', 'administrators'] as const).map((tab) => (
                <button
                  key={tab}
                  type="button"
                  onClick={() => setActiveSolution(tab)}
                  className={`rounded-md px-4 py-2 text-xs font-semibold capitalize transition-colors whitespace-nowrap shrink-0 ${
                    activeSolution === tab
                      ? 'bg-white text-slate-900 shadow-xs dark:bg-slate-900 dark:text-white'
                      : 'text-slate-600 hover:text-slate-900 dark:text-slate-400 dark:hover:text-white'
                  }`}
                >
                  {tab}
                </button>
              ))}
            </div>

            <div className="mt-6 rounded-xl border border-slate-200 bg-white p-6 dark:border-slate-800 dark:bg-slate-900">
              <h3 className="font-display text-xl font-semibold text-slate-900 dark:text-white">
                {SOLUTIONS[activeSolution].title}
              </h3>
              <p className="mt-2 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
                {SOLUTIONS[activeSolution].summary}
              </p>
              <ul className="mt-5 space-y-3">
                {SOLUTIONS[activeSolution].points.map((pt, i) => (
                  <li key={i} className="flex items-start gap-2.5 text-sm text-slate-700 dark:text-slate-200">
                    <Check className="mt-0.5 h-4 w-4 shrink-0 text-blue-700 dark:text-blue-400" />
                    <span>{pt}</span>
                  </li>
                ))}
              </ul>
            </div>
          </div>

          <div className="lg:col-span-6">
            <div className="h-full overflow-hidden rounded-2xl border border-slate-200 dark:border-slate-800">
              <img
                src={COMMONS_IMG}
                alt="Modern university collaborative learning commons and lecture hall"
                referrerPolicy="no-referrer"
                className="h-full min-h-[340px] w-full object-cover"
              />
            </div>
          </div>
        </div>
      </section>

      {/* How It Works + Testimonials + About */}
      <section id="about" className="border-t border-slate-200 bg-white py-20 dark:border-slate-800 dark:bg-slate-900/40">
        <div className="mx-auto max-w-7xl px-6">
          <div className="grid grid-cols-1 gap-12 lg:grid-cols-2">
            <div>
              <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                How Campus Implementation Works
              </h2>
              <div className="mt-6 space-y-6">
                {[
                  {
                    step: '01. Configure Institution & Academic Policies',
                    desc: 'Define departments, degree programs, semester dates, attendance minimums, and letter-grade scales inside University Settings.',
                  },
                  {
                    step: '02. Import Students, Faculty & Schedules',
                    desc: 'Onboard cohorts via CSV bulk import, assign instructors to courses, and verify zero room/faculty timetable clashes.',
                  },
                  {
                    step: '03. Operate Daily Academics & AI Insights',
                    desc: 'Faculty mark attendance and grade assignments while students monitor transcripts, fee challans, and Gemini study guidance.',
                  },
                ].map((item) => (
                  <div key={item.step} className="border-b border-slate-200 pb-5 last:border-b-0 dark:border-slate-800">
                    <h3 className="font-display text-base font-semibold text-slate-900 dark:text-white">{item.step}</h3>
                    <p className="mt-1.5 text-sm text-slate-600 dark:text-slate-300">{item.desc}</p>
                  </div>
                ))}
              </div>
            </div>

            <div>
              <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
                Proven Outcomes Across Academic Teams
              </h2>
              <div className="mt-6 space-y-5">
                <blockquote className="rounded-xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                    “Replacing three legacy registrar spreadsheets with CAMPUS360 cut our semester timetable conflict resolution from four days to under forty minutes.”
                  </p>
                  <footer className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                    <strong className="font-semibold text-slate-900 dark:text-white">Dr. Evelyn Mercer</strong>
                    <span className="mx-1.5">·</span>
                    <span>Vice Provost of Academic Operations, Northbridge University</span>
                  </footer>
                </blockquote>

                <blockquote className="rounded-xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-900">
                  <p className="text-sm leading-relaxed text-slate-700 dark:text-slate-200">
                    “Having attendance warnings, assignment submissions, and the AI Performance Analyzer tied directly to real course grades helped me raise my semester GPA by 0.42 points.”
                  </p>
                  <footer className="mt-3 text-xs text-slate-500 dark:text-slate-400">
                    <strong className="font-semibold text-slate-900 dark:text-white">Maya Chen</strong>
                    <span className="mx-1.5">·</span>
                    <span>BS Computer Science Candidate, Class of 2027</span>
                  </footer>
                </blockquote>
              </div>
            </div>
          </div>

          {/* FAQ */}
          <div className="mt-16 border-t border-slate-200 pt-14 dark:border-slate-800">
            <h2 className="font-display text-2xl font-bold text-slate-900 dark:text-white">
              Frequently Asked Questions
            </h2>
            <div className="mt-6 grid grid-cols-1 gap-4 md:grid-cols-2">
              {FAQS.map((item, idx) => {
                const isOpen = openFaq === idx;
                return (
                  <div
                    key={item.q}
                    className="rounded-xl border border-slate-200 bg-slate-50 p-5 dark:border-slate-800 dark:bg-slate-900"
                  >
                    <button
                      type="button"
                      onClick={() => setOpenFaq(isOpen ? null : idx)}
                      className="flex w-full items-center justify-between gap-4 text-left text-sm font-semibold text-slate-900 dark:text-white"
                    >
                      <span>{item.q}</span>
                      <ChevronDown
                        className={`h-4 w-4 shrink-0 text-slate-400 transition-transform ${isOpen ? 'rotate-180' : ''}`}
                      />
                    </button>
                    {isOpen && (
                      <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">{item.a}</p>
                    )}
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      </section>

      {/* Contact & Demo CTA */}
      <section id="contact" className="mx-auto max-w-7xl px-6 py-20">
        <div className="grid grid-cols-1 gap-10 rounded-2xl border border-slate-200 bg-white p-8 lg:grid-cols-12 lg:p-12 dark:border-slate-800 dark:bg-slate-900">
          <div className="lg:col-span-5">
            <h2 className="font-display text-3xl font-bold text-slate-900 dark:text-white">
              Ready to Unify Your University Operations?
            </h2>
            <p className="mt-3 text-sm leading-relaxed text-slate-600 dark:text-slate-300">
              Launch the interactive multi-role workspace right away using the built-in Super Admin, Registrar, Faculty, and Student demo accounts, or send an inquiry to our campus deployment team.
            </p>
            <div className="mt-6">
              <Link
                to="/login"
                className="inline-flex items-center gap-2 rounded-lg bg-blue-700 px-5 py-2.5 text-sm font-semibold text-white hover:bg-blue-800 whitespace-nowrap"
              >
                <span>Launch Demo Workspace</span>
                <ArrowRight className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div className="lg:col-span-7">
            {contactSubmitted ? (
              <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-6 text-emerald-900 dark:border-emerald-900/50 dark:bg-emerald-950/30 dark:text-emerald-200">
                <h3 className="font-display text-lg font-semibold">Thank you for reaching out</h3>
                <p className="mt-1 text-sm">
                  We have logged your institutional inquiry for {contactForm.institution || 'your campus'}. You can explore every module immediately by signing in to the live demo workspace.
                </p>
                <button
                  type="button"
                  onClick={() => {
                    setContactSubmitted(false);
                    setContactForm({ name: '', email: '', institution: '', message: '' });
                  }}
                  className="mt-4 text-xs font-semibold underline"
                >
                  Send another message
                </button>
              </div>
            ) : (
              <form onSubmit={handleContactSubmit} className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">Full Name</label>
                  <input
                    type="text"
                    required
                    value={contactForm.name}
                    onChange={(e) => setContactForm((f) => ({ ...f, name: e.target.value }))}
                    placeholder="Dr. Jordan Patel"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">Work Email</label>
                  <input
                    type="email"
                    required
                    value={contactForm.email}
                    onChange={(e) => setContactForm((f) => ({ ...f, email: e.target.value }))}
                    placeholder="j.patel@university.edu"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">University / Institution</label>
                  <input
                    type="text"
                    value={contactForm.institution}
                    onChange={(e) => setContactForm((f) => ({ ...f, institution: e.target.value }))}
                    placeholder="Northbridge University"
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="mb-1.5 block text-xs font-medium text-slate-700 dark:text-slate-300">Deployment Goals</label>
                  <textarea
                    rows={3}
                    required
                    value={contactForm.message}
                    onChange={(e) => setContactForm((f) => ({ ...f, message: e.target.value }))}
                    placeholder="Tell us about your student count, academic departments, or integration needs..."
                    className="w-full rounded-lg border border-slate-300 bg-white px-3.5 py-2.5 text-sm outline-none focus:border-blue-600 dark:border-slate-700 dark:bg-slate-950"
                  />
                </div>
                <div className="sm:col-span-2">
                  <button
                    type="submit"
                    className="rounded-lg bg-slate-900 px-6 py-2.5 text-sm font-semibold text-white hover:bg-blue-700 dark:bg-blue-600 dark:hover:bg-blue-500"
                  >
                    Request Institutional Walkthrough
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </section>

      {/* Quiet Footer */}
      <footer className="border-t border-slate-200 bg-white py-10 dark:border-slate-800 dark:bg-slate-950">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 px-6 sm:flex-row sm:items-center">
          <div>
            <div className="font-display text-base font-bold text-slate-900 dark:text-white">CAMPUS360</div>
            <div className="mt-1 text-xs text-slate-500 dark:text-slate-400">
              One Campus. Every Connection. Smarter Education.
            </div>
          </div>
          <div className="flex flex-wrap items-center gap-6 text-xs text-slate-500 dark:text-slate-400">
            <Link to="/login" className="hover:text-slate-900 dark:hover:text-white">Sign In</Link>
            <Link to="/register" className="hover:text-slate-900 dark:hover:text-white">Create Account</Link>
            <span>© 2026 CAMPUS360 University Systems</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
