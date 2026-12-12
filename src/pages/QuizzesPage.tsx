import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  ArrowLeft,
  ArrowRight,
  Award,
  BookOpen,
  CheckCircle2,
  ClipboardCheck,
  Loader2,
  Lock,
  MailCheck,
  RotateCcw,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import TopNav from "@/components/TopNav";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import {
  buildBelowMasteryCopy,
  computeModuleQuizScore,
  drawShuffledQuizAttempt,
  matchesQuizzesPassphrase,
  MODULE_QUIZ_BANKS,
  QUIZZES_EMAIL_CONSISTENCY_NOTE,
  QUIZZES_GATE_COPY,
  splitExplanationParts,
  studentQuizIdentitySchema,
  submitStudentQuizScore,
  type ComputedQuizScore,
  type ModuleQuizBank,
  type PreparedQuizQuestion,
  type QuizScoreSubmissionResponse,
  type StudentQuizIdentity,
} from "@/lib/moduleQuizzes";

const GATE_SESSION_KEY = "quizzes_hub_gate_unlocked_v1";

type QuizFlowStage = "hub" | "identity" | "question" | "results";

const EMPTY_IDENTITY: StudentQuizIdentity = {
  firstName: "",
  lastName: "",
  email: "",
  confirmEmail: "",
};

const QuizzesPage = () => {
  const [gateUnlocked, setGateUnlocked] = useState(
    () =>
      typeof window !== "undefined" &&
      sessionStorage.getItem(GATE_SESSION_KEY) === "true",
  );
  const [passphrase, setPassphrase] = useState("");
  const [passphraseError, setPassphraseError] = useState("");
  const [checkingPassphrase, setCheckingPassphrase] = useState(false);

  const [stage, setStage] = useState<QuizFlowStage>("hub");
  const [activeBank, setActiveBank] = useState<ModuleQuizBank | null>(null);
  const [activeIdentity, setActiveIdentity] =
    useState<StudentQuizIdentity | null>(null);
  const [questions, setQuestions] = useState<PreparedQuizQuestion[]>([]);
  const [currentIndex, setCurrentIndex] = useState(0);
  const [pendingOptionIndex, setPendingOptionIndex] = useState<number | null>(
    null,
  );
  const [lockedAnswers, setLockedAnswers] = useState<Record<string, number>>(
    {},
  );

  const [finalScore, setFinalScore] = useState<ComputedQuizScore | null>(null);
  const [deliveryState, setDeliveryState] = useState<
    "idle" | "sending" | "sent" | "error"
  >("idle");
  const [deliveryData, setDeliveryData] =
    useState<QuizScoreSubmissionResponse | null>(null);

  // Fresh blank identity form on EVERY attempt - never cached in session or localStorage.
  const identityForm = useForm<StudentQuizIdentity>({
    resolver: zodResolver(studentQuizIdentitySchema),
    defaultValues: EMPTY_IDENTITY,
  });

  useEffect(() => {
    const prevTitle = document.title;
    document.title = "Student Module Quizzes | Zero to PM Consultant";
    let meta = document.querySelector<HTMLMetaElement>('meta[name="robots"]');
    const prevContent = meta?.getAttribute("content") ?? null;
    if (!meta) {
      meta = document.createElement("meta");
      meta.setAttribute("name", "robots");
      document.head.appendChild(meta);
    }
    meta.setAttribute("content", "noindex, nofollow");
    return () => {
      document.title = prevTitle;
      if (prevContent === null) meta?.remove();
      else meta?.setAttribute("content", prevContent);
    };
  }, []);

  const handleGateSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setCheckingPassphrase(true);
    try {
      const ok = await matchesQuizzesPassphrase(passphrase);
      if (ok) {
        sessionStorage.setItem(GATE_SESSION_KEY, "true");
        setGateUnlocked(true);
        setPassphrase("");
        setPassphraseError("");
      } else {
        setPassphraseError(
          "Incorrect passphrase. Please enter the student passphrase provided in the Academy.",
        );
      }
    } finally {
      setCheckingPassphrase(false);
    }
  };

  const openQuizIdentityForm = (bank: ModuleQuizBank) => {
    setActiveBank(bank);
    setActiveIdentity(null);
    setQuestions([]);
    setCurrentIndex(0);
    setPendingOptionIndex(null);
    setLockedAnswers({});
    setFinalScore(null);
    setDeliveryState("idle");
    setDeliveryData(null);
    identityForm.reset(EMPTY_IDENTITY);
    setStage("identity");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const returnToHub = () => {
    setActiveBank(null);
    setActiveIdentity(null);
    setQuestions([]);
    setCurrentIndex(0);
    setPendingOptionIndex(null);
    setLockedAnswers({});
    setFinalScore(null);
    setDeliveryState("idle");
    setDeliveryData(null);
    identityForm.reset(EMPTY_IDENTITY);
    setStage("hub");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleStartAttempt = (identity: StudentQuizIdentity) => {
    if (!activeBank) return;
    const drawn = drawShuffledQuizAttempt(activeBank);
    setActiveIdentity({
      firstName: identity.firstName.trim(),
      lastName: identity.lastName.trim(),
      email: identity.email.trim().toLowerCase(),
      confirmEmail: identity.confirmEmail.trim().toLowerCase(),
    });
    setQuestions(drawn);
    setCurrentIndex(0);
    setPendingOptionIndex(null);
    setLockedAnswers({});
    setFinalScore(null);
    setDeliveryState("idle");
    setDeliveryData(null);
    setStage("question");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const currentQuestion = questions[currentIndex];
  const isCurrentLocked =
    currentQuestion !== undefined &&
    Object.prototype.hasOwnProperty.call(lockedAnswers, currentQuestion.id);
  const lockedChoiceIndex = isCurrentLocked
    ? lockedAnswers[currentQuestion.id]
    : null;

  const handleLockAnswer = () => {
    if (!currentQuestion || isCurrentLocked || pendingOptionIndex === null) {
      return;
    }
    setLockedAnswers((prev) => ({
      ...prev,
      [currentQuestion.id]: pendingOptionIndex,
    }));
  };

  const handleAdvanceQuestion = async () => {
    if (!currentQuestion || !isCurrentLocked || !activeBank || !activeIdentity) {
      return;
    }

    if (currentIndex + 1 < questions.length) {
      setCurrentIndex((prev) => prev + 1);
      setPendingOptionIndex(null);
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }

    // Final question completed: compute mastery score and record attempt.
    const computed = computeModuleQuizScore(
      questions,
      lockedAnswers,
      activeBank.masteryThresholdPercent,
    );
    setFinalScore(computed);
    setStage("results");
    setDeliveryState("sending");
    window.scrollTo({ top: 0, behavior: "smooth" });

    const res = await submitStudentQuizScore({
      firstName: activeIdentity.firstName,
      lastName: activeIdentity.lastName,
      email: activeIdentity.email,
      quizId: activeBank.quizId,
      quizTitle: activeBank.quizTitle,
      correctCount: computed.correctCount,
      totalQuestions: computed.totalQuestions,
      scorePercent: computed.scorePercent,
      passed: computed.passed,
    });

    if (res.ok) {
      setDeliveryData(res);
      setDeliveryState("sent");
    } else {
      setDeliveryState("error");
    }
  };

  const handleRetryDelivery = async () => {
    if (!activeBank || !activeIdentity || !finalScore) return;
    setDeliveryState("sending");
    const res = await submitStudentQuizScore({
      firstName: activeIdentity.firstName,
      lastName: activeIdentity.lastName,
      email: activeIdentity.email,
      quizId: activeBank.quizId,
      quizTitle: activeBank.quizTitle,
      correctCount: finalScore.correctCount,
      totalQuestions: finalScore.totalQuestions,
      scorePercent: finalScore.scorePercent,
      passed: finalScore.passed,
    });
    if (res.ok) {
      setDeliveryData(res);
      setDeliveryState("sent");
    } else {
      setDeliveryState("error");
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <TopNav />

      <main className="flex-1 container mx-auto px-4 py-8 pt-24 pb-16">
        {!gateUnlocked ? (
          <div className="max-w-xl mx-auto">
            <div className="volumetric-glass rounded-2xl p-6 sm:p-8 md:p-10 text-center">
              <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl border border-[#F4C903]/40 bg-[#F4C903]/10">
                <Lock className="h-7 w-7 text-[#F4C903]" />
              </div>
              <p className="text-xs font-bold uppercase tracking-widest text-cyan-300 mb-2">
                Academy Student Portal
              </p>
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-[#FFE361] mb-3">
                Module Retention Quizzes
              </h1>
              <p className="text-sm sm:text-base text-white/85 leading-relaxed mb-6">
                {QUIZZES_GATE_COPY}
              </p>

              <form onSubmit={handleGateSubmit} className="space-y-4 text-left">
                <div>
                  <label
                    htmlFor="quizzes-passphrase"
                    className="block text-sm font-semibold text-white mb-1.5"
                  >
                    Student Passphrase
                  </label>
                  <Input
                    id="quizzes-passphrase"
                    type="password"
                    value={passphrase}
                    onChange={(e) => {
                      setPassphrase(e.target.value);
                      if (passphraseError) setPassphraseError("");
                    }}
                    placeholder="Enter student passphrase"
                    autoComplete="off"
                    maxLength={80}
                    className="bg-input border-white/25 text-white placeholder:text-white/50 h-12"
                  />
                </div>

                {passphraseError && (
                  <p
                    role="alert"
                    className="text-sm font-medium text-red-400 bg-red-950/40 border border-red-500/40 rounded-xl px-3.5 py-2.5"
                  >
                    {passphraseError}
                  </p>
                )}

                <Button
                  type="submit"
                  disabled={checkingPassphrase}
                  className="cta-red h-auto w-full px-6 py-3.5 font-bold text-white text-base tracking-wide shadow-none"
                >
                  {checkingPassphrase ? (
                    <>
                      <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                      Verifying...
                    </>
                  ) : (
                    "Unlock Quizzes Hub"
                  )}
                </Button>
              </form>
            </div>
          </div>
        ) : stage === "hub" ? (
          <div className="max-w-4xl mx-auto space-y-6">
            <div className="volumetric-glass rounded-2xl p-6 sm:p-8 text-center">
              <p className="text-xs font-bold uppercase tracking-widest text-cyan-300 mb-2">
                90% Mastery Standard
              </p>
              <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold text-[#FFE361] mb-3">
                Student Module Quizzes Hub
              </h1>
              <p className="text-sm sm:text-base text-white/85 max-w-2xl mx-auto leading-relaxed">
                {QUIZZES_GATE_COPY} Every attempt draws a fresh randomized set of
                questions and shuffled answer choices, locks each answer with an
                instant explanation, and logs your official score at a{" "}
                <span className="font-bold text-[#F4C903]">90% mastery bar</span>.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {MODULE_QUIZ_BANKS.map((bank, idx) => {
                const requiredToPass = Math.ceil(
                  (bank.masteryThresholdPercent / 100) *
                    bank.questionsPerAttempt,
                );
                return (
                  <div
                    key={bank.quizId}
                    className="volumetric-glass rounded-2xl p-6 sm:p-7 flex flex-col justify-between gap-5"
                  >
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 rounded-lg border border-cyan-400/40 bg-cyan-500/10 px-2.5 py-1 text-xs font-semibold text-cyan-300">
                          <BookOpen className="h-3.5 w-3.5" />
                          {bank.module}
                        </span>
                        <span className="inline-flex items-center gap-1 rounded-lg border border-[#F4C903]/40 bg-[#F4C903]/10 px-2.5 py-1 text-xs font-bold text-[#F4C903]">
                          Quiz #{idx + 1}
                        </span>
                      </div>

                      <h2 className="text-lg sm:text-xl font-bold text-white leading-snug">
                        {bank.quizTitle}
                      </h2>

                      <div className="grid grid-cols-2 gap-2.5 pt-1 text-xs sm:text-sm">
                        <div className="rounded-xl border border-sky-200/20 bg-[#0d233a]/70 px-3 py-2.5">
                          <p className="text-slate-300/75 text-xs">Questions Drawn</p>
                          <p className="font-bold text-white mt-0.5">
                            {bank.questionsPerAttempt} of {bank.totalPoolSize} Pool
                          </p>
                        </div>
                        <div className="rounded-xl border border-[#F2C94C]/35 bg-[#0d233a]/70 px-3 py-2.5">
                          <p className="text-slate-300/75 text-xs">Mastery Bar</p>
                          <p className="font-bold text-[#F2C94C] mt-0.5">
                            {bank.masteryThresholdPercent}% ({requiredToPass}/
                            {bank.questionsPerAttempt} to Pass)
                          </p>
                        </div>
                      </div>

                      <p className="text-xs text-white/70 leading-relaxed">
                        Randomized draw + shuffled A/B/C/D options on every attempt,
                        with locked per-question explanations and emailed score
                        confirmation.
                      </p>
                    </div>

                    <Button
                      type="button"
                      onClick={() => openQuizIdentityForm(bank)}
                      className="cta-red h-auto w-full px-5 py-3.5 font-bold text-white text-sm sm:text-base shadow-none"
                    >
                      <span>Start Quiz Attempt</span>
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Button>
                  </div>
                );
              })}
            </div>
          </div>
        ) : stage === "identity" && activeBank ? (
          <div className="max-w-2xl mx-auto">
            <div className="volumetric-glass rounded-2xl p-6 sm:p-8 md:p-10">
              <button
                type="button"
                onClick={returnToHub}
                className="inline-flex items-center gap-1.5 text-xs sm:text-sm font-semibold text-cyan-300 hover:text-white transition-colors mb-5"
              >
                <ArrowLeft className="h-4 w-4" />
                Back to Quizzes Hub
              </button>

              <p className="text-xs font-bold uppercase tracking-widest text-cyan-300 mb-1.5">
                {activeBank.module}
              </p>
              <h1 className="text-xl sm:text-2xl md:text-3xl font-bold text-[#FFE361] mb-3">
                {activeBank.quizTitle}
              </h1>

              <div className="rounded-xl border border-[#F4C903]/45 bg-[#F4C903]/10 p-3.5 sm:p-4 mb-6">
                <p className="text-xs sm:text-sm font-semibold text-[#FFE361] leading-relaxed">
                  {QUIZZES_EMAIL_CONSISTENCY_NOTE}
                </p>
                <p className="text-xs text-white/75 mt-1">
                  This attempt will randomly draw{" "}
                  <strong className="text-white">
                    {activeBank.questionsPerAttempt} questions
                  </strong>{" "}
                  from the {activeBank.totalPoolSize}-question pool. Mastery
                  requires{" "}
                  <strong className="text-[#F4C903]">
                    {activeBank.masteryThresholdPercent}%+ (
                    {Math.ceil(
                      (activeBank.masteryThresholdPercent / 100) *
                        activeBank.questionsPerAttempt,
                    )}
                    /{activeBank.questionsPerAttempt})
                  </strong>
                  .
                </p>
              </div>

              <Form {...identityForm}>
                <form
                  onSubmit={identityForm.handleSubmit(handleStartAttempt)}
                  className="space-y-4"
                  autoComplete="off"
                >
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <FormField
                      control={identityForm.control}
                      name="firstName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-white font-semibold">
                            First Name
                          </FormLabel>
                          <FormControl>
                            <Input
                              placeholder="Enter first name"
                              autoComplete="off"
                              className="bg-input border-white/25 text-white placeholder:text-white/45 h-11"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />

                    <FormField
                      control={identityForm.control}
                      name="lastName"
                      render={({ field }) => (
                        <FormItem>
                          <FormLabel className="text-white font-semibold">
                            Last Name
                          </FormLabel>
                          <FormControl>
                            <Input
                              placeholder="Enter last name"
                              autoComplete="off"
                              className="bg-input border-white/25 text-white placeholder:text-white/45 h-11"
                              {...field}
                            />
                          </FormControl>
                          <FormMessage />
                        </FormItem>
                      )}
                    />
                  </div>

                  <FormField
                    control={identityForm.control}
                    name="email"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-white font-semibold">
                          Email Address
                        </FormLabel>
                        <FormControl>
                          <Input
                            type="email"
                            placeholder="you@example.com"
                            autoComplete="off"
                            className="bg-input border-white/25 text-white placeholder:text-white/45 h-11"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <FormField
                    control={identityForm.control}
                    name="confirmEmail"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel className="text-white font-semibold">
                          Confirm Email Address
                        </FormLabel>
                        <FormControl>
                          <Input
                            type="email"
                            placeholder="Re-enter the exact same email address"
                            autoComplete="off"
                            className="bg-input border-white/25 text-white placeholder:text-white/45 h-11"
                            {...field}
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />

                  <div className="pt-2">
                    <Button
                      type="submit"
                      className="cta-red h-auto w-full px-6 py-3.5 font-bold text-white text-base tracking-wide shadow-none"
                    >
                      <span>Begin Shuffled Quiz Attempt</span>
                      <ArrowRight className="ml-2 h-4 w-4" />
                    </Button>
                  </div>
                </form>
              </Form>
            </div>
          </div>
        ) : stage === "question" && activeBank && currentQuestion ? (
          <div className="max-w-3xl mx-auto">
            <div className="volumetric-glass rounded-2xl p-5 sm:p-8 md:p-10 space-y-6">
              {/* Header & progress */}
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs sm:text-sm">
                  <span className="font-bold text-[#F4C903]">
                    Question {currentIndex + 1} of {questions.length}
                  </span>
                  <span className="rounded-lg border border-cyan-400/35 bg-cyan-500/10 px-2.5 py-1 text-xs font-semibold text-cyan-300">
                    {currentQuestion.pillar}
                  </span>
                </div>

                <div className="w-full h-2.5 rounded-full bg-white/10 overflow-hidden">
                  <div
                    className="h-full bg-gradient-to-r from-cyan-400 to-[#F4C903] transition-all duration-300"
                    style={{
                      width: `${Math.round(
                        ((currentIndex + (isCurrentLocked ? 1 : 0)) /
                          questions.length) *
                          100,
                      )}%`,
                    }}
                  />
                </div>
              </div>

              {/* Question stem */}
              <h2 className="text-lg sm:text-xl md:text-2xl font-bold text-white leading-snug">
                {currentQuestion.question}
              </h2>

              {/* Shuffled options */}
              <div className="space-y-3">
                {currentQuestion.options.map((opt, idx) => {
                  const isSelectedPending =
                    !isCurrentLocked && pendingOptionIndex === idx;
                  const isChosenLocked =
                    isCurrentLocked && lockedChoiceIndex === idx;
                  const isCorrectOption =
                    idx === currentQuestion.correctOptionIndex;

                  let cardClasses =
                    "border-sky-200/20 bg-[#0d233a]/65 hover:bg-[#143352]/80 hover:border-sky-300/45 text-white";
                  let badgeClasses =
                    "border-white/30 bg-white/10 text-white";

                  if (!isCurrentLocked && isSelectedPending) {
                    cardClasses =
                      "border-[#F4C903] bg-[#F4C903]/15 text-white shadow-[0_0_16px_rgba(244,201,3,0.25)]";
                    badgeClasses =
                      "border-[#F4C903] bg-[#F4C903] text-black font-bold";
                  } else if (isCurrentLocked) {
                    if (isCorrectOption) {
                      cardClasses =
                        "border-emerald-400 bg-emerald-950/55 text-white shadow-[0_0_18px_rgba(16,185,129,0.25)]";
                      badgeClasses =
                        "border-emerald-400 bg-emerald-500 text-black font-bold";
                    } else if (isChosenLocked && !isCorrectOption) {
                      cardClasses =
                        "border-red-400 bg-red-950/55 text-white";
                      badgeClasses =
                        "border-red-400 bg-red-500 text-white font-bold";
                    } else {
                      cardClasses =
                        "border-white/10 bg-black/25 text-white/60 opacity-80";
                      badgeClasses =
                        "border-white/15 bg-white/5 text-white/60";
                    }
                  }

                  return (
                    <button
                      key={`${currentQuestion.id}-${opt.label}`}
                      type="button"
                      disabled={isCurrentLocked}
                      onClick={() => setPendingOptionIndex(idx)}
                      className={`w-full text-left rounded-xl border-2 p-3.5 sm:p-4 transition-all flex items-start gap-3 ${cardClasses} ${
                        isCurrentLocked ? "cursor-default" : "cursor-pointer"
                      }`}
                    >
                      <span
                        className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-[6px] border text-xs sm:text-sm font-semibold mt-0.5 ${badgeClasses}`}
                      >
                        {opt.label}
                      </span>
                      <span className="flex-1 text-sm sm:text-base leading-relaxed">
                        {opt.text}
                      </span>
                      {isCurrentLocked && isCorrectOption && (
                        <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0 mt-0.5" />
                      )}
                      {isCurrentLocked && isChosenLocked && !isCorrectOption && (
                        <XCircle className="h-5 w-5 text-red-400 shrink-0 mt-0.5" />
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Lock action OR Instant Explanation + Next Question */}
              {!isCurrentLocked ? (
                <div className="pt-2">
                  <Button
                    type="button"
                    disabled={pendingOptionIndex === null}
                    onClick={handleLockAnswer}
                    className="cta-red h-auto w-full px-6 py-3.5 font-bold text-white text-base shadow-none disabled:opacity-45"
                  >
                    <ClipboardCheck className="mr-2 h-5 w-5" />
                    Lock &amp; Check Answer
                  </Button>
                </div>
              ) : (
                <div className="space-y-4 pt-1">
                  {(() => {
                    const answeredCorrectly =
                      lockedChoiceIndex === currentQuestion.correctOptionIndex;
                    const correctLetter =
                      currentQuestion.options[currentQuestion.correctOptionIndex]
                        ?.label ?? "A";
                    const parts = splitExplanationParts(
                      currentQuestion.explanation,
                    );

                    return (
                      <div
                        role="status"
                        className={`rounded-xl border-2 p-4 sm:p-5 space-y-3 ${
                          answeredCorrectly
                            ? "border-emerald-400/70 bg-emerald-950/45"
                            : "border-amber-400/70 bg-amber-950/45"
                        }`}
                      >
                        <div className="flex items-center gap-2">
                          {answeredCorrectly ? (
                            <>
                              <CheckCircle2 className="h-5 w-5 text-emerald-400 shrink-0" />
                              <p className="text-sm sm:text-base font-bold text-emerald-300">
                                Correct - Answer Locked (Option {correctLetter})
                              </p>
                            </>
                          ) : (
                            <>
                              <XCircle className="h-5 w-5 text-red-400 shrink-0" />
                              <p className="text-sm sm:text-base font-bold text-amber-300">
                                Incorrect - Correct Answer is Option{" "}
                                {correctLetter}
                              </p>
                            </>
                          )}
                        </div>

                        <div className="space-y-2.5 text-xs sm:text-sm leading-relaxed text-white/90">
                          <p>
                            <strong className="text-emerald-300">
                              WHY RIGHT IS RIGHT:{" "}
                            </strong>
                            {parts.whyRight}
                          </p>
                          {parts.whyWrong && (
                            <p>
                              <strong className="text-amber-300">
                                WHY WRONG OPTIONS FAIL:{" "}
                              </strong>
                              {parts.whyWrong}
                            </p>
                          )}
                        </div>
                      </div>
                    );
                  })()}

                  <Button
                    type="button"
                    onClick={handleAdvanceQuestion}
                    className="cta-red h-auto w-full px-6 py-3.5 font-bold text-white text-base shadow-none"
                  >
                    <span>
                      {currentIndex + 1 < questions.length
                        ? "Next Question"
                        : "Finish & View Mastery Score"}
                    </span>
                    <ArrowRight className="ml-2 h-5 w-5" />
                  </Button>
                </div>
              )}
            </div>
          </div>
        ) : stage === "results" && activeBank && activeIdentity && finalScore ? (
          <div className="max-w-2xl mx-auto">
            <div className="volumetric-glass rounded-2xl p-6 sm:p-8 md:p-10 space-y-6 text-center">
              {finalScore.passed ? (
                <>
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-emerald-400 bg-emerald-500/20">
                    <Award className="h-9 w-9 text-emerald-300" />
                  </div>
                  <div className="space-y-2">
                    <span className="inline-block rounded-full border border-emerald-400/50 bg-emerald-500/15 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-emerald-300">
                      Mastery Passed (90%+ Achieved)
                    </span>
                    <h1 className="text-3xl sm:text-4xl font-bold text-white">
                      {finalScore.scorePercent}% ({finalScore.correctCount}/
                      {finalScore.totalQuestions})
                    </h1>
                    <p className="text-sm sm:text-base text-white/85 font-medium">
                      {activeBank.quizTitle}
                    </p>
                  </div>
                  <div className="rounded-xl border border-emerald-400/45 bg-emerald-950/45 p-4 text-sm sm:text-base text-emerald-100 leading-relaxed text-left">
                    Excellent work,{" "}
                    <strong>
                      {activeIdentity.firstName} {activeIdentity.lastName}
                    </strong>
                    . You met the 90% mastery threshold on this module, and your
                    official score has been recorded for your Accelerator
                    progress tracker.
                  </div>
                </>
              ) : (
                <>
                  <div className="mx-auto flex h-16 w-16 items-center justify-center rounded-2xl border-2 border-amber-400 bg-amber-500/20">
                    <ShieldAlert className="h-9 w-9 text-amber-300" />
                  </div>
                  <div className="space-y-2">
                    <span className="inline-block rounded-full border border-amber-400/50 bg-amber-500/15 px-3.5 py-1 text-xs font-bold uppercase tracking-wider text-amber-300">
                      Below 90% Mastery Bar - Retake Required
                    </span>
                    <h1 className="text-3xl sm:text-4xl font-bold text-white">
                      {finalScore.scorePercent}% ({finalScore.correctCount}/
                      {finalScore.totalQuestions})
                    </h1>
                    <p className="text-sm sm:text-base text-white/85 font-medium">
                      {activeBank.quizTitle}
                    </p>
                  </div>
                  <div
                    role="alert"
                    className="rounded-xl border-2 border-amber-400/70 bg-amber-950/50 p-4 sm:p-5 text-sm sm:text-base text-white leading-relaxed text-left font-medium"
                  >
                    {buildBelowMasteryCopy(
                      finalScore.scorePercent,
                      finalScore.correctCount,
                      finalScore.totalQuestions,
                    )}
                  </div>
                </>
              )}

              {/* Score recording & email status */}
              <div className="rounded-xl border border-white/15 bg-black/35 px-4 py-3 text-xs sm:text-sm text-left">
                {deliveryState === "sending" && (
                  <div className="flex items-center gap-2.5 text-cyan-300">
                    <Loader2 className="h-4 w-4 animate-spin shrink-0" />
                    <span>
                      Logging official attempt &amp; emailing score copy to{" "}
                      <strong>{activeIdentity.email}</strong>...
                    </span>
                  </div>
                )}
                {deliveryState === "sent" && (
                  <div className="flex items-start gap-2.5 text-emerald-300">
                    <MailCheck className="h-4 w-4 shrink-0 mt-0.5" />
                    <div>
                      <p className="font-semibold">
                        {deliveryData?.attemptNumber
                          ? `Attempt #${deliveryData.attemptNumber} logged`
                          : "Attempt logged"}{" "}
                        &amp; score confirmation emailed to{" "}
                        <span className="text-white">
                          {activeIdentity.email}
                        </span>{" "}
                        and Hassan.
                      </p>
                      {deliveryData?.timestampEt && (
                        <p className="text-xs text-white/65 mt-0.5">
                          Recorded at {deliveryData.timestampEt}
                        </p>
                      )}
                    </div>
                  </div>
                )}
                {deliveryState === "error" && (
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 text-amber-300">
                    <span>
                      Could not confirm score email delivery automatically.
                    </span>
                    <Button
                      type="button"
                      variant="outline"
                      size="sm"
                      onClick={handleRetryDelivery}
                      className="border-amber-400/60 text-amber-200 hover:bg-amber-500/20"
                    >
                      Retry Score Sync
                    </Button>
                  </div>
                )}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-2">
                <Button
                  type="button"
                  onClick={() => openQuizIdentityForm(activeBank)}
                  className="cta-red h-auto w-full px-5 py-3.5 font-bold text-white text-sm sm:text-base shadow-none"
                >
                  <RotateCcw className="mr-2 h-4 w-4" />
                  Retake Quiz (Fresh Draw)
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  onClick={returnToHub}
                  className="h-auto w-full px-5 py-3.5 rounded-[10px] font-bold text-sm sm:text-base volumetric-glass-button text-slate-100 hover:text-white border-sky-200/30"
                >
                  Back to Quizzes Hub
                </Button>
              </div>
            </div>
          </div>
        ) : null}
      </main>
    </div>
  );
};

export default QuizzesPage;
