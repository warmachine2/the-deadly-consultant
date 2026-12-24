import { useEffect, useRef, useState } from "react";
import { useLocation, useNavigate } from "react-router-dom";
import { Loader2, X } from "lucide-react";
import {
  isJobBoardUnlocked,
  JOB_BOARD_MODAL_DISMISSED_KEY,
  JOB_BOARD_PATH,
  markJobBoardUnlocked,
  OPEN_JOB_BOARD_MODAL_EVENT,
} from "@/lib/jobBoardGate";

const JOB_BOARD_MODAL_WEBHOOK_URL =
  "https://n8n.srv1182241.hstgr.cloud/webhook/job-board-modal-lead";

const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const JobBoardUnlockModal = () => {
  const location = useLocation();
  const navigate = useNavigate();
  const [isOpen, setIsOpen] = useState(false);
  const [email, setEmail] = useState("");
  const [firstName, setFirstName] = useState("");
  const [foundingScholarship, setFoundingScholarship] = useState(false);
  const [honeypot, setHoneypot] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const emailInputRef = useRef<HTMLInputElement>(null);
  const isOnJobBoard = location.pathname.toLowerCase().includes(JOB_BOARD_PATH);

  useEffect(() => {
    const handleOpenRequest = () => {
      if (!isOnJobBoard || isJobBoardUnlocked()) {
        return;
      }
      setErrorMessage(null);
      setIsOpen(true);
    };

    window.addEventListener(OPEN_JOB_BOARD_MODAL_EVENT, handleOpenRequest);
    return () => {
      window.removeEventListener(OPEN_JOB_BOARD_MODAL_EVENT, handleOpenRequest);
    };
  }, [isOnJobBoard]);

  useEffect(() => {
    if (!isOpen) return;
    const focusTimer = window.setTimeout(() => {
      emailInputRef.current?.focus();
    }, 50);

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        handleDismiss();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => {
      window.clearTimeout(focusTimer);
      window.removeEventListener("keydown", handleKeyDown);
    };
  }, [isOpen]);

  const handleDismiss = () => {
    try {
      sessionStorage.setItem(JOB_BOARD_MODAL_DISMISSED_KEY, "1");
    } catch {
      // Ignore storage access errors.
    }
    setIsOpen(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSubmitting) return;

    const cleanEmail = email.trim();
    const cleanFirstName = firstName.trim();

    if (!emailRegex.test(cleanEmail)) {
      setErrorMessage("Please enter a valid email address.");
      return;
    }
    if (!cleanFirstName) {
      setErrorMessage("Please enter your first name.");
      return;
    }

    setErrorMessage(null);
    setIsSubmitting(true);

    const controller = new AbortController();
    const timeoutId = window.setTimeout(() => controller.abort(), 8000);

    try {
      const response = await fetch(JOB_BOARD_MODAL_WEBHOOK_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        signal: controller.signal,
        body: JSON.stringify({
          firstName: cleanFirstName,
          email: cleanEmail,
          foundingScholarship,
          source: "Job Board Modal",
          pagePath: location.pathname,
          b_url: honeypot,
        }),
      });
      if (!response.ok) {
        console.warn("Job board lead webhook returned non-200 status:", response.status);
      }
    } catch (err) {
      console.warn("Job board lead webhook unavailable; unlocking board cleanly:", err);
    } finally {
      window.clearTimeout(timeoutId);
      markJobBoardUnlocked(true);
      setIsSubmitting(false);
      setIsOpen(false);
      if (!isOnJobBoard) {
        navigate(JOB_BOARD_PATH);
      }
    }
  };

  if (!isOpen || !isOnJobBoard) return null;

  return (
    <div
      data-testid="job-board-unlock-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Unlock Private PM Contract Pipeline"
      className="fixed inset-0 z-[100] bg-black/75 backdrop-blur-sm flex items-center justify-center p-3 sm:p-4 overflow-y-auto"
      onClick={(e) => {
        if (e.target === e.currentTarget) handleDismiss();
      }}
    >
      <div className="relative w-full max-w-[740px] rounded-3xl bg-white text-gray-900 shadow-2xl overflow-hidden my-auto">
        <button
          type="button"
          onClick={handleDismiss}
          aria-label="Close modal"
          className="absolute top-2.5 right-2.5 sm:top-3 sm:right-3 z-20 flex h-8 w-8 sm:h-9 sm:w-9 items-center justify-center rounded-full bg-black/60 text-white hover:bg-black/85 transition-colors cursor-pointer"
        >
          <X className="h-5 w-5" />
        </button>

        <div className="w-full bg-[#071936]">
          <img
            src="/images/job-board-modal-desktop.png"
            alt="Get Instant Free Access to the PM Contract Pipeline - 19+ sources"
            className="hidden sm:block w-full h-auto object-cover"
          />
          <div
            className="relative block sm:hidden w-full overflow-hidden bg-[#071936]"
            style={{ aspectRatio: "1.13 / 1" }}
          >
            <img
              src="/images/job-board-modal-mobile.jpg"
              alt="Get Instant Free Access to the PM Contract Pipeline - 19+ sources"
              className="absolute bottom-0 left-1/2 max-w-none h-auto select-none pointer-events-none"
              style={{ width: "186%", transform: "translateX(-48.36%)" }}
            />
          </div>
        </div>

        <form onSubmit={handleSubmit} noValidate className="p-4 sm:p-7 space-y-3 sm:space-y-4">
          <div className="text-center pb-1">
            <p className="text-base sm:text-lg font-extrabold text-gray-900">
              Unlock all live &lt;48hr contracts + direct recruiter links
            </p>
            <p className="text-xs sm:text-sm text-gray-600 mt-0.5">
              Instant free access to every North American PM contract and Hassan&rsquo;s Recruiter Network.
            </p>
          </div>
          {errorMessage && (
            <div
              role="alert"
              className="rounded-lg border border-red-300 bg-red-50 px-3.5 py-2.5 text-sm font-medium text-red-800"
            >
              {errorMessage}
            </div>
          )}

          <input
            type="text"
            name="b_url"
            tabIndex={-1}
            autoComplete="off"
            value={honeypot}
            onChange={(e) => setHoneypot(e.target.value)}
            className="sr-only"
            aria-hidden="true"
          />

          <div>
            <input
              ref={emailInputRef}
              type="email"
              name="email"
              required
              autoComplete="email"
              placeholder="Email Address"
              aria-label="Email Address"
              disabled={isSubmitting}
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full border border-gray-300 bg-white px-4 py-2.5 sm:py-3 text-base font-semibold text-gray-800 placeholder:text-gray-400 focus:border-black focus:outline-none rounded-md"
            />
          </div>

          <div>
            <input
              type="text"
              name="firstName"
              required
              autoComplete="given-name"
              placeholder="First Name"
              aria-label="First Name"
              disabled={isSubmitting}
              value={firstName}
              onChange={(e) => setFirstName(e.target.value)}
              className="w-full border border-gray-300 bg-white px-4 py-2.5 sm:py-3 text-base font-semibold text-gray-800 placeholder:text-gray-400 focus:border-black focus:outline-none rounded-md"
            />
          </div>

          <label
            htmlFor="founding-scholarship-optin"
            className={`flex items-start gap-3 rounded-xl border-2 p-3 sm:p-4 cursor-pointer transition-colors ${
              foundingScholarship
                ? "border-amber-400 bg-amber-50/90"
                : "border-gray-200 bg-gray-50 hover:border-amber-300"
            }`}
          >
            <input
              id="founding-scholarship-optin"
              type="checkbox"
              name="foundingScholarship"
              disabled={isSubmitting}
              checked={foundingScholarship}
              onChange={(e) => setFoundingScholarship(e.target.checked)}
              className="mt-1 h-4 w-4 shrink-0 rounded border-gray-400 accent-amber-600 cursor-pointer"
            />
            <span className="text-xs sm:text-sm leading-relaxed text-gray-800">
              <strong className="block font-bold text-gray-900 mb-1">
                Yes - send me details on a Founding Case-Study Scholarship ($2,500 - 50% off the $5,000 Accelerator).
              </strong>
              <span className="text-gray-700">
                Upfront transparency: the job board is 100% free forever. How we make money: if you have 3+ years of experience and want hands-on coaching to land a $10k-$18k/mo PM consulting contract in 90 days (backed by a 100% contract-or-refund guarantee), check this box and Hassan will send you scholarship eligibility details.
              </span>
            </span>
          </label>

          <div className="rounded-lg border border-amber-300 bg-[#FEF9C3] px-4 py-2.5 text-center text-xs sm:text-sm font-bold text-amber-950">
            100% Free Access - No Credit Card or Payment Required Ever.
          </div>

          <div>
            <button
              type="submit"
              disabled={isSubmitting}
              className="btn-executive-gold w-full sm:w-auto min-w-[300px] inline-flex items-center justify-center gap-2 font-bold px-7 py-3.5 text-sm sm:text-base disabled:opacity-60 cursor-pointer"
            >
              {isSubmitting ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  <span>Unlocking Pipeline...</span>
                </>
              ) : (
                <span>Unlock All Live Contracts (Instant!)</span>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};

export default JobBoardUnlockModal;
