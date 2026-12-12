import { Link, useNavigate } from "react-router-dom";
import { ArrowRight, CalendarCheck } from "lucide-react";
import { isJobBoardUnlocked, JOB_BOARD_PATH, openJobBoardModal } from "@/lib/jobBoardGate";
import { useJobBoardUnlocked } from "@/hooks/useJobBoardUnlocked";

const HeroSection = () => {
  const navigate = useNavigate();
  const unlocked = useJobBoardUnlocked();

  return (
    <section className="volumetric-glass rounded-3xl p-5 md:p-12 mb-0 md:mb-8 hero-bokeh relative overflow-hidden mx-2 md:mx-0">
      {/* Bokeh orbs layer */}
      <div className="bokeh-orbs" aria-hidden="true">
        <div className="bokeh-orb bokeh-orb-1"></div>
        <div className="bokeh-orb bokeh-orb-2"></div>
        <div className="bokeh-orb bokeh-orb-3"></div>
        <div className="bokeh-orb bokeh-orb-4"></div>
        <div className="bokeh-orb bokeh-orb-5"></div>
      </div>

      <div className="max-w-4xl mx-auto relative z-10 flex flex-col items-center gap-4 md:gap-6">
        {/* Main Headline */}
        <h1 className="text-2xl sm:text-3xl md:text-4xl lg:text-5xl font-bold text-white leading-tight animate-fade-in text-center tracking-tight">
          Zero-To-<span className="text-[#F2C94C]">PM</span>-Consultant
        </h1>

        {/* Subheadline */}
        <p className="text-base sm:text-lg md:text-xl lg:text-2xl text-white/95 font-medium text-center">
          Data &amp; <span className="text-[#F2C94C]">AI Orchestration PM Consulting</span>
          <br />
          <span className="text-sky-200/80">90 Day PM Consultant Accelerator - Guaranteed Placement</span>
        </p>

        {/* Gift strip */}
        <div className="w-full max-w-2xl mt-2 rounded-xl border border-sky-300/25 bg-[#0d233a]/70 px-3.5 py-3.5 sm:px-5 md:px-6 md:py-4 flex flex-row items-center justify-between gap-3 sm:gap-4 shadow-sm">
          <div className="min-w-0 flex-1">
            <p className="text-xs sm:text-sm md:text-base font-bold text-[#F2C94C]">
              Open PM Consulting Contracts
            </p>
            <p className="text-[11px] sm:text-xs md:text-sm text-slate-200/85 leading-snug">
              Live recruiter-sourced Data &amp; AI Orchestration PM contracts.
            </p>
          </div>
          <div className="flex flex-col items-end gap-1.5 shrink-0">
            <svg
              className="h-[26px] w-[74px] sm:h-[34px] sm:w-24 rounded-[6px] border border-sky-300/30 bg-[#0b1d32] shadow-sm"
              viewBox="0 0 96 34"
              aria-hidden="true"
            >
              {/* panels */}
              <rect x="3" y="3" width="28" height="28" rx="3" fill="#122b47" />
              <rect x="34" y="3" width="28" height="28" rx="3" fill="#122b47" />
              <rect x="65" y="3" width="28" height="28" rx="3" fill="#122b47" />

              {/* left: pie chart */}
              <g stroke="#122b47" strokeWidth="0.6">
                <path d="M17,17 L17,8 A9,9 0 1 1 11.71,24.28 Z" fill="#F2C94C" />
                <path d="M17,17 L11.71,24.28 A9,9 0 0 1 9.72,11.71 Z" fill="#94A3B8" />
                <path d="M17,17 L9.72,11.71 A9,9 0 0 1 11.71,9.72 Z" fill="#34D399" />
                <path d="M17,17 L11.71,9.72 A9,9 0 0 1 17,8 Z" fill="#38BDF8" />
              </g>

              {/* middle: bar chart */}
              <g stroke="#1e3d63" strokeWidth="0.5">
                <line x1="36" y1="10" x2="60" y2="10" />
                <line x1="36" y1="17" x2="60" y2="17" />
                <line x1="36" y1="24" x2="60" y2="24" />
              </g>
              <rect x="38" y="15" width="5.5" height="12" rx="1" fill="#38BDF8" />
              <rect x="45.5" y="8" width="5.5" height="19" rx="1" fill="#F2C94C" />
              <rect x="53" y="20" width="5.5" height="7" rx="1" fill="#34D399" />

              {/* right: line / area chart */}
              <g stroke="#1e3d63" strokeWidth="0.5">
                <line x1="67" y1="10" x2="91" y2="10" />
                <line x1="67" y1="17" x2="91" y2="17" />
                <line x1="67" y1="24" x2="91" y2="24" />
              </g>
              <polygon
                points="67,26 71,21 75,23 80,16 84,11 88,15 91,20 91,29 67,29"
                fill="#38BDF8"
                opacity="0.22"
              />
              <polyline
                points="67,26 71,21 75,23 80,16 84,11 88,15 91,20"
                fill="none"
                stroke="#38BDF8"
                strokeWidth="1.5"
              />
              <g fill="#F2C94C">
                <circle cx="67" cy="26" r="1.3" />
                <circle cx="71" cy="21" r="1.3" />
                <circle cx="75" cy="23" r="1.3" />
                <circle cx="80" cy="16" r="1.3" />
                <circle cx="84" cy="11" r="1.3" />
                <circle cx="88" cy="15" r="1.3" />
                <circle cx="91" cy="20" r="1.3" />
              </g>
            </svg>
            <a
              href={JOB_BOARD_PATH}
              onClick={(e) => {
                e.preventDefault();
                if (isJobBoardUnlocked()) {
                  navigate(JOB_BOARD_PATH);
                } else {
                  openJobBoardModal();
                }
              }}
              data-unlocked={unlocked ? "true" : "false"}
              className="flex items-center gap-1 text-xs sm:text-sm md:text-base font-semibold text-sky-200 hover:text-[#F2C94C] whitespace-nowrap cursor-pointer transition-colors"
            >
              Browse open contracts <ArrowRight className="w-3.5 h-3.5 sm:w-4 sm:h-4" />
            </a>
          </div>
        </div>

        {/* Primary hero CTA */}
        <div className="w-full max-w-2xl flex flex-col items-center gap-4 md:gap-5 mt-2 md:mt-3">
          <Link
            to="/free-workshop"
            className="hero-card-beam group flex flex-col justify-center gap-2.5 px-5 py-6 md:px-7 md:py-7 text-center items-center cursor-pointer w-full"
            style={{
              background:
                "linear-gradient(145deg, rgba(17, 44, 73, 0.86) 0%, rgba(11, 30, 52, 0.92) 100%)",
              backdropFilter: "blur(14px) saturate(145%)",
              WebkitBackdropFilter: "blur(14px) saturate(145%)",
            }}
          >
            <span className="inline-flex items-center gap-2 text-lg sm:text-xl md:text-2xl font-bold text-[#F2C94C] group-hover:brightness-110 transition-all">
              Reserve My Free Workshop Spot
              <ArrowRight className="w-5 h-5 transition-transform group-hover:translate-x-1" />
            </span>
            <span className="text-sm md:text-base font-bold text-white">
              How Pros (3+ Yrs Exp) Land $10k-$18k/mo Data &amp; AI Orchestration PM Contracts in 90 Days
            </span>
            <span className="text-xs sm:text-sm md:text-base text-slate-200/90 leading-relaxed">
              Without starting over - by projectizing your past experience, building a live Power BI/PPM portfolio, and getting triple-certified.
            </span>
            <span className="text-xs md:text-sm text-sky-200/75 font-medium">
              Includes the 90-day roadmap when you register.
            </span>
          </Link>

          <Link
            to="/book-session"
            className="btn-executive-cyan w-full sm:w-auto px-6 py-3.5 text-sm md:text-base cursor-pointer group"
          >
            <CalendarCheck className="w-4 h-4 md:w-5 md:h-5 shrink-0 mr-2" />
            <span>3+ Yrs Exp? Book a Free 15-Min 1-on-1 Strategy Session</span>
            <ArrowRight className="w-4 h-4 md:w-5 md:h-5 shrink-0 ml-2 transition-transform group-hover:translate-x-1" />
          </Link>

          <Link
            to="/are-you-ready-to-pivot-to-pm-consulting"
            className="inline-flex items-center gap-1.5 text-base md:text-lg font-semibold text-[#F2C94C] underline underline-offset-4 decoration-[#F2C94C]/75 hover:text-white hover:decoration-white transition-colors group cursor-pointer"
          >
            <span>Take the PM Consulting Readiness Quiz</span>
            <ArrowRight className="w-4 h-4 md:w-5 md:h-5 transition-transform group-hover:translate-x-1" />
          </Link>
        </div>

        {/* Supporting List */}
        <ul className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-x-6 md:gap-x-8 gap-y-2.5 md:gap-y-3 text-sm sm:text-base md:text-lg text-slate-100/90 w-full max-w-4xl mt-2">
          <li className="flex items-start gap-2">
            <span className="text-[#F2C94C]">•</span>
            <span>
              Escape AI job <span className="text-[#F2C94C] font-semibold">vaporization</span>.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-[#F2C94C]">•</span>
            <span>
              Master <span className="text-[#F2C94C] font-semibold">PMP/PSM/CPMAI</span> trifecta.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-[#F2C94C]">•</span>
            <span>
              Build <span className="text-[#F2C94C] font-semibold">$60k PPM BI tools</span> for your portfolio.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-[#F2C94C]">•</span>
            <span>
              Orchestrate AI Deployment/BI projects. Learn{" "}
              <span className="text-[#F2C94C] font-semibold">front-line PM consulting</span> skills.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-[#F2C94C]">•</span>
            <span>
              Land <span className="text-[#F2C94C] font-semibold">$10k/mo+</span> gigs - faster, easier.
            </span>
          </li>
          <li className="flex items-start gap-2">
            <span className="text-[#F2C94C]">•</span>
            <span>
              Become a <span className="text-[#F2C94C] font-semibold">Certified Professional</span> in Project Management &amp; AI Deployment Projects.
            </span>
          </li>
        </ul>
      </div>
    </section>
  );
};

export default HeroSection;
