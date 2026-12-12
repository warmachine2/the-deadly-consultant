import { useEffect } from "react";
import { Link } from "react-router-dom";
import TopNav, { WORKSHOP_REGISTER_URL } from "@/components/TopNav";
import { User, ArrowRight } from "lucide-react";

const TITLE = "Student Results | Zero to PM Consultant";
const DESC =
  "Gary went from real estate administration to $11k/mo after tax. Resume first. Recruiters reached out while he was still in the program.";

const chips = [
  "3 yrs real estate admin",
  "Resume first - not studying first",
  "Recruiters while still in the program",
  "$11k/mo after tax",
];

const shivaChips = [
  "Mid-program",
  "3 PM interviews",
  "$10k/mo opportunities",
];

const ProofPage = () => {
  useEffect(() => {
    const prevTitle = document.title;
    document.title = TITLE;
    const meta = document.querySelector('meta[name="description"]');
    const prevDesc = meta?.getAttribute("content") ?? "";
    meta?.setAttribute("content", DESC);
    return () => {
      document.title = prevTitle;
      meta?.setAttribute("content", prevDesc);
    };
  }, []);

  return (
    <div className="min-h-screen">
      <TopNav />
      <main className="container mx-auto px-4 py-8 pt-24">
        <div className="max-w-5xl mx-auto space-y-10">
          <header className="text-center space-y-3">
            <p className="text-xs uppercase tracking-widest text-sky-200/80 font-semibold">
              Zero to PM Consultant &middot; Proof
            </p>
            <h1 className="text-4xl md:text-5xl font-bold text-white">Student Results</h1>
            <p className="text-slate-100 text-base md:text-lg max-w-2xl mx-auto">
              Professionals with 3+ years of experience. Same path:{" "}
              <span className="text-[#F2C94C] font-semibold">Data &amp; AI Orchestration PM</span>{" "}
              work, resume first, then the contracts.
            </p>
          </header>

          {/* Gary */}
          <section className="volumetric-glass rounded-2xl p-6 md:p-8 grid md:grid-cols-2 gap-8">
            <div>
              <div className="relative w-full aspect-video rounded-xl overflow-hidden border border-sky-200/20">
                <iframe
                  className="absolute inset-0 w-full h-full"
                  src="https://www.youtube.com/embed/h2uhvfn0PeI"
                  title="Gary - student result"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
              <p className="mt-2 text-xs text-slate-300/75">Gary</p>
            </div>
            <div className="space-y-4">
              <div>
                <h2 className="text-2xl md:text-3xl font-bold text-white">Gary</h2>
                <p className="text-sky-200/85">Real estate administration -&gt; junior PM path</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {chips.map((c) => (
                  <span
                    key={c}
                    className="text-xs text-sky-100 px-3 py-1 rounded-md border border-white/25 bg-white/[0.08] backdrop-blur-sm font-medium"
                  >
                    {c}
                  </span>
                ))}
              </div>
              <blockquote className="text-lg md:text-xl italic text-[#F2C94C] border-l-2 border-[#F2C94C] pl-4">
                &ldquo;We didn&rsquo;t start with studying. We remade my resume to how it would eventually look. Before I knew it, recruiters were reaching out - while I was still working through the program.&rdquo;
              </blockquote>
              <ul className="text-sm text-slate-100/90 space-y-1.5">
                <li>6 months in the accelerator, part-time</li>
                <li>PMP and PSM complete; CPMAI in progress</li>
                <li>Reverse learning: job skills, tools, and portfolio first; certifications after</li>
              </ul>
            </div>
          </section>

          {/* Shiva */}
          <section className="volumetric-glass rounded-2xl p-6 md:p-8 grid md:grid-cols-2 gap-8">
            <div>
              <div className="relative w-full aspect-video rounded-xl overflow-hidden border border-sky-200/20">
                <iframe
                  className="absolute inset-0 w-full h-full"
                  src="https://www.youtube-nocookie.com/embed/3nd0-AwWh2k"
                  title="Shiva - student result"
                  allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
                  allowFullScreen
                />
              </div>
              <p className="mt-2 text-xs text-slate-300/75">Shiva</p>
            </div>
            <div className="space-y-4 md:self-center">
              <div>
                <h2 className="text-2xl md:text-3xl font-bold text-white">Shiva</h2>
                <p className="text-sky-200/85">PM accelerator student -&gt; active interview pipeline</p>
              </div>
              <div className="flex flex-wrap gap-2">
                {shivaChips.map((chip) => (
                  <span
                    key={chip}
                    className="text-xs text-sky-100 px-3 py-1 rounded-md border border-white/25 bg-white/[0.08] backdrop-blur-sm font-medium"
                  >
                    {chip}
                  </span>
                ))}
              </div>
              <blockquote className="text-lg md:text-xl italic text-[#F2C94C] border-l-2 border-[#F2C94C] pl-4">
                &ldquo;Three $10k/mo PM interviews - while still mid-program.&rdquo;
              </blockquote>
            </div>
          </section>

          {/* Empty slots */}
          <section className="space-y-4">
            <h2 className="text-2xl md:text-3xl font-bold text-center text-white">
              More results coming
            </h2>
            <div className="grid md:grid-cols-2 gap-6">
              {[0].map((i) => (
                <div
                  key={i}
                  className="volumetric-glass rounded-2xl p-8 flex flex-col items-center justify-center gap-4 min-h-[220px] opacity-80"
                >
                  <div className="w-20 h-20 rounded-full bg-[#0d233a]/80 border border-sky-200/20 flex items-center justify-center">
                    <User className="w-8 h-8 text-sky-200/50" />
                  </div>
                  <p className="text-slate-300/70">Next student - slot open</p>
                </div>
              ))}
            </div>
          </section>

          {/* CTA */}
          <section className="volumetric-glass rounded-2xl p-8 text-center space-y-4">
            <h2 className="text-2xl md:text-3xl font-bold text-white">
              If you have 3+ years of professional experience
            </h2>
            <a href={WORKSHOP_REGISTER_URL} target="_blank" rel="noopener noreferrer" className="inline-block">
              <button className="btn-executive-gold px-7 py-3.5 font-bold text-base cursor-pointer">
                <span>Reserve My Free Workshop Spot</span>
                <ArrowRight className="ml-2 h-4 w-4" />
              </button>
            </a>
            <p className="text-sm text-slate-200/90 max-w-xl mx-auto">
              How experienced professionals land $10k-$18k/mo Data &amp; AI Orchestration PM contracts. Includes the 90-day roadmap when you register.
            </p>
            <div className="flex flex-col gap-2 text-sm">
              <Link to="/are-you-ready-to-pivot-to-pm-consulting" className="text-sky-300 hover:underline font-medium">
                Take the PM Consulting Readiness Quiz -&gt;
              </Link>
              <Link to="/ai-bi-fintech-pm-job-alerts-repo" className="text-slate-300 hover:text-white hover:underline">
                Browse open contracts -&gt;
              </Link>
            </div>
          </section>

          <p className="text-xs text-slate-300/60 text-center pb-8">
            One student&rsquo;s result. Your outcome depends on experience, market, and work inside the program.
          </p>
        </div>
      </main>
    </div>
  );
};

export default ProofPage;
