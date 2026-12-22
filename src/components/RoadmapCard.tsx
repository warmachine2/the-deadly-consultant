import { ArrowRight } from "lucide-react";
import { Link } from "react-router-dom";
import { useState, useEffect } from "react";
import { fetchPageBySlug } from "@/lib/ghostApi";
import { GhostPost } from "@/lib/ghostApi";
import fallbackRoadmapThumb from "@/assets/roadmap-tile.png";

const RoadmapCard = ({ className }: { className?: string }) => {
  const [pageContent, setPageContent] = useState<GhostPost | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const loadPage = async () => {
      setLoading(true);
      try {
        const content = await fetchPageBySlug("2026-bi-fintech-consulting-roadmap-pdf-unlock");
        setPageContent(content);
      } catch (error) {
        console.error("Error loading roadmap teaser:", error);
      } finally {
        setLoading(false);
      }
    };
    loadPage();
  }, []);

  const extractYoutubeUrl = (html: string): string | null => {
    const iframeMatch = html.match(/<iframe[^>]+src="([^"]+youtube[^"]+)"/i);
    return iframeMatch ? iframeMatch[1] : null;
  };

  const getYoutubeThumbnail = (url: string): string => {
    const videoIdMatch = url.match(/(?:\/embed\/|v=)([^&\n?#]+)/);
    const videoId = videoIdMatch ? videoIdMatch[1] : null;
    return videoId ? `https://img.youtube.com/vi/${videoId}/0.jpg` : "";
  };

  const youtubeUrl = pageContent?.html ? extractYoutubeUrl(pageContent.html) : null;
  const thumbnail = youtubeUrl
    ? getYoutubeThumbnail(youtubeUrl)
    : pageContent?.feature_image || fallbackRoadmapThumb;

  const teaser = {
    title:
      pageContent?.title || "2026 Data & AI Orchestration PM Roadmap - Unlock Your $10k/mo Pivot",
    excerpt:
      pageContent?.excerpt ||
      "Stuck grinding $3k-$4k/mo despite your engineering skills? AI is reshaping jobs - pivot to Data & AI Orchestration PM roles for $17k/mo+ remote freedom. Get the blueprint: mindset, hybrid PM, vendor-grade tools, and certs (PMP, PSM, CPMAI).",
  };

  if (loading) {
    return (
      <article
        className={`volumetric-glass rounded-2xl overflow-hidden hover-lift col-span-full md:col-span-1 animate-pulse ${className || ""}`}
      >
        <div className="h-72 bg-muted" />
        <div className="p-5 space-y-2">
          <div className="h-6 bg-muted rounded" />
          <div className="h-4 bg-muted rounded w-3/4" />
          <div className="h-10 bg-muted rounded" />
        </div>
      </article>
    );
  }

  return (
    <Link to="/2026-bi-fintech-consulting-roadmap-pdf-unlock" className="block">
      <article
        className={`volumetric-glass rounded-2xl overflow-hidden hover-lift cursor-pointer group col-span-full md:col-span-1 ${className || ""}`}
      >
        {thumbnail ? (
          <div className="relative h-72 overflow-hidden bg-[#06101c]">
            <img
              src={thumbnail}
              alt={teaser.title}
              loading="lazy"
              decoding="async"
              className="w-full h-full object-cover object-[50%_20%] transition-transform duration-300 group-hover:scale-[1.02]"
            />
            <div className="absolute inset-0 bg-gradient-to-t from-[#0b1f34]/50 to-transparent" />
          </div>
        ) : (
          <div className="h-72 bg-gradient-to-br from-primary/30 to-accent/30 flex items-center justify-center">
            <span className="text-4xl">🚀</span>
          </div>
        )}

        <div className="p-5">
          <h3 className="text-xl font-bold text-white mb-2 line-clamp-1 transition-colors">
            {teaser.title}
          </h3>

          <p className="text-sm mb-6 line-clamp-3 text-slate-100/90">{teaser.excerpt}</p>

          <span className="btn-executive-cyan w-full flex items-center justify-center gap-2 px-6 py-3 font-bold text-sm">
            Unlock Full Roadmap
            <ArrowRight className="w-4 h-4 transition-transform group-hover:translate-x-0.5" />
          </span>
        </div>
      </article>
    </Link>
  );
};

export default RoadmapCard;
