import { Search, Menu, ArrowRight, X } from "lucide-react";
import { useState, useRef, useEffect } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import { isJobBoardUnlocked, JOB_BOARD_PATH, openJobBoardModal } from "@/lib/jobBoardGate";
import { useJobBoardUnlocked } from "@/hooks/useJobBoardUnlocked";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";

export const WORKSHOP_REGISTER_URL = "https://www.zerotopmconsultant.com/free-workshop";

interface TopNavProps {
  onSearchChange?: (query: string) => void;
  onToggleSidebar?: () => void;
}

const NAV_LINKS = [
  { label: "Student Results", to: "/proof" },
  { label: "Book a Session", to: "/book-session" },
  { label: "Quizzes", to: "/quizzes" },
  { label: "About", to: "/about-post" },
] as const;

export const TopNav = ({ onSearchChange }: TopNavProps) => {
  const [searchQuery, setSearchQuery] = useState("");
  const [isSearchExpanded, setIsSearchExpanded] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);
  const searchInputRef = useRef<HTMLInputElement>(null);
  const location = useLocation();
  const navigate = useNavigate();
  const boardUnlocked = useJobBoardUnlocked();

  useEffect(() => {
    if (isSearchExpanded && searchInputRef.current) {
      searchInputRef.current.focus();
    }
  }, [isSearchExpanded]);

  const handleSearchChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const value = e.target.value;
    setSearchQuery(value);
    onSearchChange?.(value);
  };

  const closeMobileMenu = () => setIsMobileMenuOpen(false);

  const handleContractsClick = (e: React.MouseEvent<HTMLAnchorElement>) => {
    e.preventDefault();
    e.stopPropagation();
    if (isJobBoardUnlocked()) {
      navigate(JOB_BOARD_PATH);
      return;
    }
    openJobBoardModal();
  };

  const isContractsActive = location.pathname === JOB_BOARD_PATH;

  return (
    <nav className="fixed top-0 left-0 right-0 z-50 topnav-surface">
      <div className="mx-auto flex h-16 w-full max-w-[1600px] items-center justify-between gap-3 px-4 sm:px-6">
        {/* Left: Mobile Drawer Trigger + Brand + Desktop Nav */}
        <div className="flex min-w-0 items-center gap-3">
          <Sheet open={isMobileMenuOpen} onOpenChange={setIsMobileMenuOpen}>
            <SheetTrigger asChild>
              <button
                className="topnav-menu-btn lg:hidden inline-flex items-center justify-center border border-white/15 bg-white/[0.05] p-2 text-slate-100 hover:bg-white/[0.1] hover:border-white/25 transition-colors shrink-0"
                aria-label="Toggle menu"
              >
                <Menu className="w-5 h-5" />
              </button>
            </SheetTrigger>
            <SheetContent
              side="left"
              className="w-[300px] bg-[#081226] border-r border-slate-800/90 p-0 text-slate-100"
            >
              <SheetHeader className="px-5 py-4 border-b border-slate-800/80 text-left">
                <SheetTitle className="text-base font-bold tracking-tight text-white">
                  Zero-To-<span className="text-[#F2C94C]">PM</span>-Consultant
                </SheetTitle>
                <p className="text-[11px] font-medium text-slate-400">
                  By Hassan &ldquo;Hammer&rdquo; Khan B.Eng., PMP
                </p>
              </SheetHeader>

              <div className="flex flex-col px-4 py-4 gap-1.5">
                {onSearchChange && (
                  <div className="pb-3">
                    <div className="relative w-full">
                      <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-cyan-400" />
                      <input
                        type="text"
                        placeholder="Search articles..."
                        value={searchQuery}
                        onChange={handleSearchChange}
                        className="w-full rounded-md border border-slate-700/80 bg-slate-900/90 pl-9 pr-3 py-2 text-sm text-white placeholder:text-slate-400 focus:border-cyan-400/70 focus:outline-none"
                      />
                    </div>
                  </div>
                )}

                <a
                  href={JOB_BOARD_PATH}
                  onClick={(e) => {
                    closeMobileMenu();
                    handleContractsClick(e);
                  }}
                  className="topnav-contracts-btn flex items-center justify-between rounded-md px-3.5 py-2.5 text-sm font-semibold"
                >
                  <span className="flex items-center gap-2">
                    <span
                      className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.75)]"
                      aria-hidden="true"
                    />
                    Open PM Contracts
                  </span>
                  {boardUnlocked && (
                    <span className="text-[10px] font-semibold uppercase tracking-wider text-cyan-300">
                      Live
                    </span>
                  )}
                </a>

                {NAV_LINKS.map((item) => {
                  const active = location.pathname === item.to;
                  return (
                    <Link
                      key={item.to}
                      to={item.to}
                      onClick={closeMobileMenu}
                      className={`rounded-md px-3.5 py-2.5 text-sm font-medium transition-colors ${
                        active
                          ? "bg-cyan-400/10 text-cyan-300 border-l-2 border-cyan-400"
                          : "text-slate-200 hover:bg-white/[0.06] hover:text-white"
                      }`}
                    >
                      {item.label}
                    </Link>
                  );
                })}

                <div className="pt-3 mt-2 border-t border-slate-800/80">
                  <Link
                    to="/free-workshop"
                    onClick={closeMobileMenu}
                    className="topnav-primary-cta flex w-full items-center justify-center gap-2 rounded-md px-4 py-2.5 text-sm font-bold"
                  >
                    Reserve My Free Workshop
                    <ArrowRight className="w-4 h-4 stroke-[2.5]" />
                  </Link>
                </div>
              </div>
            </SheetContent>
          </Sheet>

          {/* Brand Wordmark */}
          <Link to="/" className="group flex flex-col justify-center shrink-0">
            <span className="text-[15px] sm:text-[17px] lg:text-[18px] font-bold tracking-tight text-white whitespace-nowrap leading-none">
              Zero-To-<span className="text-[#F2C94C]">PM</span>-Consultant
            </span>
            <span className="hidden sm:block mt-1 text-[10px] lg:text-[10.5px] font-medium tracking-wide text-slate-400 group-hover:text-slate-300 transition-colors whitespace-nowrap leading-none">
              By Hassan &ldquo;Hammer&rdquo; Khan B.Eng., PMP
            </span>
          </Link>

          {/* Desktop Navigation Items */}
          <div className="hidden lg:flex items-center gap-1.5 ml-4 xl:ml-6 min-w-0">
            <a
              href={JOB_BOARD_PATH}
              onClick={handleContractsClick}
              className={`topnav-contracts-btn inline-flex items-center gap-2 rounded-md px-3 py-1.5 text-[12.5px] xl:text-[13px] font-semibold tracking-tight whitespace-nowrap shrink-0 ${
                isContractsActive ? "border-cyan-300/80 bg-cyan-500/20" : ""
              }`}
            >
              <span
                className="h-2 w-2 rounded-full bg-emerald-400 shadow-[0_0_8px_rgba(52,211,153,0.75)]"
                aria-hidden="true"
              />
              <span>Open PM Contracts</span>
            </a>

            {NAV_LINKS.map((item) => {
              const active = location.pathname === item.to;
              return (
                <Link
                  key={item.to}
                  to={item.to}
                  className={`topnav-nav-link px-2.5 xl:px-3 py-1.5 text-[12.5px] xl:text-[13px] font-medium tracking-tight whitespace-nowrap transition-colors shrink-0 ${
                    active
                      ? "text-cyan-300 bg-cyan-400/[0.08] shadow-[inset_0_-2px_0_0_rgba(56,189,248,0.85)]"
                      : "text-slate-300 hover:text-white hover:bg-white/[0.06]"
                  }`}
                >
                  {item.label}
                </Link>
              );
            })}
          </div>
        </div>

        {/* Right: Search + Executive Primary CTA */}
        <div className="flex shrink-0 items-center gap-2.5">
          {onSearchChange && (
            <div className="hidden lg:flex items-center">
              {isSearchExpanded ? (
                <div className="relative flex items-center">
                  <Search className="pointer-events-none absolute left-2.5 w-3.5 h-3.5 text-cyan-400" />
                  <input
                    ref={searchInputRef}
                    type="text"
                    value={searchQuery}
                    onChange={handleSearchChange}
                    onBlur={() => {
                      if (!searchQuery) setIsSearchExpanded(false);
                    }}
                    placeholder="Search articles..."
                    aria-label="Search articles"
                    className="w-40 xl:w-52 rounded-md border border-slate-700/80 bg-slate-900/90 pl-8 pr-7 py-1.5 text-[12.5px] text-white placeholder:text-slate-400 focus:border-cyan-400/70 focus:outline-none"
                  />
                  <button
                    type="button"
                    onClick={() => {
                      setSearchQuery("");
                      onSearchChange?.("");
                      setIsSearchExpanded(false);
                    }}
                    aria-label="Close search"
                    className="absolute right-2 text-slate-400 hover:text-white"
                  >
                    <X className="w-3.5 h-3.5" />
                  </button>
                </div>
              ) : (
                <button
                  type="button"
                  onClick={() => setIsSearchExpanded(true)}
                  aria-label="Search articles"
                  className="inline-flex items-center justify-center rounded-md p-2 text-slate-300 hover:bg-white/[0.06] hover:text-white transition-colors"
                >
                  <Search className="w-4 h-4" />
                </button>
              )}
            </div>
          )}

          <Link
            to="/free-workshop"
            className="topnav-primary-cta inline-flex items-center gap-1.5 rounded-md px-3 sm:px-4 py-2 text-[12px] sm:text-[13px] font-bold tracking-tight whitespace-nowrap shrink-0"
          >
            <span className="sm:hidden">Free Workshop</span>
            <span className="hidden sm:inline">Reserve My Free Workshop</span>
            <ArrowRight className="w-3.5 h-3.5 stroke-[2.5] shrink-0" />
          </Link>
        </div>
      </div>
    </nav>
  );
};

export default TopNav;
