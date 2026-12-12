import { X, ChevronDown, Calendar } from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { useIsMobile } from "@/hooks/use-mobile";
import TestimonialsCarousel from "@/components/TestimonialsCarousel";

interface SidebarProps {
  isOpen: boolean;
  onClose: () => void;
  selectedTags: string[];
  onTagToggle: (tag: string) => void;
  availableTags: string[];
}

const Sidebar = ({ isOpen, onClose, selectedTags, onTagToggle, availableTags }: SidebarProps) => {
  const [showTags, setShowTags] = useState(false);
  const isMobile = useIsMobile();
  const sidebarRef = useRef<HTMLElement>(null);

  const visibleTags = availableTags.filter((t) => {
    const normalized = t.trim().toLowerCase();
    return (
      normalized !== "#featured-static" &&
      normalized !== "featured-static" &&
      normalized !== "#no-hero" &&
      normalized !== "no-hero"
    );
  });

  useEffect(() => {
    if (!isOpen || !isMobile) return;
    sidebarRef.current?.scrollTo({ top: 0, behavior: "instant" });
    setShowTags(true);
  }, [isOpen, isMobile]);

  useEffect(() => {
    if (isOpen && isMobile) {
      document.body.style.overflow = "hidden";
    } else {
      document.body.style.overflow = "";
    }
    return () => {
      document.body.style.overflow = "";
    };
  }, [isOpen, isMobile]);

  const clearAllFilters = () => selectedTags.forEach((tag) => onTagToggle(tag));

  const filterTitle = (extraClass: string) => (
    <h2
      className={`text-lg font-bold text-white tracking-wide hover:text-[#F2C94C] transition-colors cursor-default ${extraClass}`}
    >
      Filter by Tags
    </h2>
  );

  const tagsSection = (
    <div>
      <button
        onClick={() => setShowTags(!showTags)}
        className="flex items-center justify-between w-full mb-3 text-sm font-bold text-slate-100 tracking-wide hover:text-[#F2C94C] transition-colors"
      >
        Tags
        <ChevronDown
          className={`w-4 h-4 transition-transform text-sky-300 ${showTags ? "rotate-180" : ""}`}
        />
      </button>
      {showTags && (
        <div className="flex flex-wrap gap-2">
          {visibleTags.length === 0 ? (
            <p className="text-slate-300/70 text-sm">No tags available</p>
          ) : (
            visibleTags.map((tag) => (
              <button
                key={tag}
                onClick={() => onTagToggle(tag)}
                className={`px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                  selectedTags.includes(tag)
                    ? "volumetric-glass-active text-sky-200 font-bold"
                    : "volumetric-glass-button text-slate-200 hover:text-white"
                }`}
              >
                {tag}
              </button>
            ))
          )}
        </div>
      )}
    </div>
  );

  const strategyCta = (
    <>
      <a
        href="/book-session"
        className="btn-executive-cyan flex items-center justify-center gap-2 w-full px-4 py-3 text-center"
      >
        <Calendar className="w-4 h-4 text-white shrink-0" />
        <span className="text-sm font-bold text-white">Free 10-Min $10k/mo Path Call</span>
      </a>
      <div className="mt-3 px-3 py-2.5 rounded-lg border border-sky-300/20 bg-[#0d233a]/65">
        <p className="text-[11.5px] text-slate-200/90 leading-snug text-center">
          Map your career pivot and discover if my 90-Day PM Accelerator can help you land these roles
        </p>
      </div>
    </>
  );

  return (
    <>
      {isOpen && isMobile && (
        <div className="fixed inset-0 z-40 bg-black/60 backdrop-blur-sm" onClick={onClose} />
      )}

      <aside
        ref={sidebarRef}
        className={`
          md:sticky top-0 md:top-0 left-0
          w-full md:w-64 md:rounded-2xl
          transition-transform duration-300 overflow-y-auto touch-scroll
          [scrollbar-width:none] [-ms-overflow-style:none] [&::-webkit-scrollbar]:hidden
          ${
            isOpen
              ? isMobile
                ? "fixed inset-0 z-50 h-[100dvh] bg-[#0c2036]/96 backdrop-blur-md p-6 pb-16 translate-x-0"
                : "volumetric-glass p-6 z-40 md:top-20 max-h-[calc(100vh-5rem)] h-fit translate-x-0"
              : isMobile
                ? "fixed -translate-x-full hidden"
                : "volumetric-glass p-6 z-40 md:top-20 max-h-[calc(100vh-5rem)] h-fit translate-x-0 max-md:hidden"
          }
        `}
      >
        {isMobile ? (
          <>
            <div className="flex items-start justify-between gap-3 mb-4">
              {filterTitle("")}
              <button
                onClick={onClose}
                aria-label="Close sidebar"
                className="shrink-0 -mt-1 text-white/70 hover:text-white transition"
              >
                <X className="w-7 h-7" />
              </button>
            </div>

            {selectedTags.length > 0 && (
              <button
                onClick={clearAllFilters}
                className="mb-4 w-full px-4 py-2.5 rounded-lg text-sm font-semibold text-sky-200 volumetric-glass-active transition-all"
              >
                Clear all filters
              </button>
            )}

            {tagsSection}

            <div className="border-t border-sky-200/15 mt-6 pt-6">
              <TestimonialsCarousel />
              <div className="mt-6">{strategyCta}</div>
            </div>
          </>
        ) : (
          <>
            <TestimonialsCarousel />

            <div className="border-t border-sky-200/15 pt-4 mb-4">{strategyCta}</div>

            <div className="border-t border-sky-200/15 pt-4">{filterTitle("mb-4 pr-16")}</div>

            {tagsSection}

            {selectedTags.length > 0 && (
              <button
                onClick={clearAllFilters}
                className="mt-6 w-full px-4 py-2.5 rounded-lg text-sm font-medium volumetric-glass-button text-slate-200 hover:text-white transition-all"
              >
                Clear All Filters
              </button>
            )}
          </>
        )}
      </aside>
    </>
  );
};

export default Sidebar;
