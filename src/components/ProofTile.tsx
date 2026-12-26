import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import fallbackProofThumb from "@/assets/proof-tile-shiva.png";

const ProofTile = ({ className }: { className?: string }) => {
  const teaser = {
    title: "Student Results - Real Pivots, Real Contracts",
    excerpt:
      "Shiva landed three $10k/mo PM interviews while still mid-program - plus Gary's pivot from real estate admin to $11k/mo after tax. Resume first - not studying first.",
  };

  return (
    <Link to="/proof" className="block">
      <article
        className={`volumetric-glass rounded-2xl overflow-hidden hover-lift cursor-pointer group col-span-full md:col-span-1 ${className || ""}`}
      >
        <div className="relative h-72 overflow-hidden bg-[#06101c]">
          <img
            src={fallbackProofThumb}
            alt={teaser.title}
            loading="lazy"
            decoding="async"
            className="w-full h-full object-cover object-[12%_20%] transition-transform duration-300 group-hover:scale-[1.02]"
          />
          <div className="absolute inset-0 bg-gradient-to-t from-[#0b1f34]/50 to-transparent" />
        </div>

        <div className="p-5">
          <h3 className="text-xl font-bold text-white mb-2 line-clamp-1">{teaser.title}</h3>

          <p className="text-sm mb-6 line-clamp-3 text-slate-100/90">{teaser.excerpt}</p>

          <span className="btn-executive-gold w-full flex items-center justify-center gap-2 px-6 py-3 font-bold text-sm">
            See Student Results
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
          </span>
        </div>
      </article>
    </Link>
  );
};

export default ProofTile;
