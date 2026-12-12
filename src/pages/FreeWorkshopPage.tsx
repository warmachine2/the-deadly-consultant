import { useState, useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { useNavigate, useSearchParams, Link } from "react-router-dom";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
import { Input } from "@/components/ui/input";
import { RadioGroup, RadioGroupItem } from "@/components/ui/radio-group";

import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import TopNav from "@/components/TopNav";
import { Loader2, ArrowRight } from "lucide-react";

const QUALIFIER_OPTIONS = [
  "Professional with 3+ years experience, currently under-earning, want $10k/mo+ PM contracts",
  "Already in PM / consulting and looking for better contracts",
  "Less than 3 years of professional experience",
  "Just researching / not sure yet",
] as const;

const formSchema = z.object({
  firstName: z.string().trim().min(1, "First name is required").max(100),
  email: z.string().trim().email("Invalid email address").max(255),
  phone: z.string().trim().max(30).optional().or(z.literal("")),
  qualifier: z.enum(QUALIFIER_OPTIONS, {
    required_error: "Please select the option that best describes you",
  }),
});

type FormData = z.infer<typeof formSchema>;

const TZ = "America/Toronto";

const tzOffsetMs = (date: Date) => {
  const asTz = new Date(date.toLocaleString("en-US", { timeZone: TZ }));
  const asUtc = new Date(date.toLocaleString("en-US", { timeZone: "UTC" }));
  return asTz.getTime() - asUtc.getTime();
};

const getNextSession = (now: Date = new Date()): Date => {
  const parts = new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    weekday: "short",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
  }).formatToParts(now);
  const get = (t: string) => parts.find((p) => p.type === t)?.value ?? "";
  const weekdayMap: Record<string, number> = {
    Sun: 0,
    Mon: 1,
    Tue: 2,
    Wed: 3,
    Thu: 4,
    Fri: 5,
    Sat: 6,
  };
  const dow = weekdayMap[get("weekday")] ?? 0;
  const hour = parseInt(get("hour"), 10) % 24;
  const minute = parseInt(get("minute"), 10) % 60;

  const y = parseInt(get("year"), 10);
  const m = parseInt(get("month"), 10);
  const d = parseInt(get("day"), 10);

  const schedule: Array<[number, number, number]> = [
    [1, 12, 0],
    [3, 12, 0],
    [6, 11, 0],
  ];

  let best: Date | null = null;
  for (const [targetDow, targetHour, targetMinute] of schedule) {
    let daysAhead = (targetDow - dow + 7) % 7;
    if (daysAhead === 0 && (hour > targetHour || (hour === targetHour && minute >= targetMinute))) {
      daysAhead = 7;
    }

    const naiveUtc = Date.UTC(y, m - 1, d + daysAhead, targetHour, targetMinute, 0);
    const guess = new Date(naiveUtc - tzOffsetMs(new Date(naiveUtc)));
    const sessionDate = new Date(naiveUtc - tzOffsetMs(guess));

    if (!best || sessionDate.getTime() < best.getTime()) {
      best = sessionDate;
    }
  }

  return best ?? new Date();
};

const formatSessionDate = (date: Date) =>
  new Intl.DateTimeFormat("en-US", {
    timeZone: TZ,
    weekday: "long",
    month: "long",
    day: "numeric",
    year: "numeric",
  }).format(date);

const CountdownCard = () => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const id = setInterval(() => setNow(new Date()), 1000);
    return () => clearInterval(id);
  }, []);

  const session = useMemo(() => getNextSession(now), [now]);
  const diff = Math.max(0, session.getTime() - now.getTime());
  const days = Math.floor(diff / 86400000);
  const hours = Math.floor((diff % 86400000) / 3600000);
  const mins = Math.floor((diff % 3600000) / 60000);
  const secs = Math.floor((diff % 60000) / 1000);

  const units: Array<[string, number]> = [
    ["Days", days],
    ["Hours", hours],
    ["Mins", mins],
    ["Secs", secs],
  ];

  return (
    <div className="liquid-glass-subcard rounded-xl p-5 sm:p-6 mb-8 text-center">
      <span className="inline-block text-xs md:text-sm font-bold tracking-widest mb-2 text-[#F2C94C]">
        NEXT LIVE SESSION
      </span>
      <p className="text-white text-sm md:text-base font-medium mb-5">
        {formatSessionDate(session)} &bull;{" "}
        {session.getDay() === 6 ? "11:00 AM - 12:00 PM EST" : "12:00 PM - 1:00 PM EST"}
      </p>
      <div className="grid grid-cols-4 gap-2 md:gap-3">
        {units.map(([label, value]) => (
          <div
            key={label}
            className="rounded-lg px-2 py-3 border border-white/25 bg-white/[0.08] backdrop-blur-sm shadow-[inset_0_1.5px_0.5px_rgba(255,255,255,0.42),0_8px_18px_-6px_rgba(0,0,0,0.45)]"
          >
            <div className="text-2xl md:text-3xl font-bold text-[#F2C94C]">
              {String(value).padStart(2, "0")}
            </div>
            <div className="text-[10px] md:text-xs uppercase tracking-wider text-slate-200/85">
              {label}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

const FreeWorkshopPage = () => {
  const { toast } = useToast();
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      firstName: "",
      email: "",
      phone: "",
    },
  });

  const onSubmit = async (data: FormData) => {
    setIsSubmitting(true);
    try {
      const rawSource = searchParams.get("source");
      const source = rawSource && rawSource.trim().length > 0 ? rawSource.trim() : "direct";

      const { error } = await supabase.functions.invoke("send-webinar-registrant", {
        body: {
          firstName: data.firstName,
          email: data.email,
          phone: data.phone,
          qualifier: data.qualifier,
          source,
        },
      });

      if (error) {
        throw new Error(error.message || "Submission failed");
      }

      navigate("/free-workshop/thank-you");
    } catch (error) {
      toast({
        title: "Error",
        description:
          error instanceof Error ? error.message : "Something went wrong. Please try again.",
        variant: "destructive",
      });
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-screen">
      <TopNav />
      <main className="container mx-auto px-4 py-8 pt-24">
        <div className="max-w-2xl mx-auto">
          {/* Direct Meeting Callout: Skip Webinar Wait */}
          <div className="mb-8 volumetric-glass rounded-2xl p-6 md:p-8 text-center">
            <h2 className="text-xl md:text-2xl font-bold mb-3 text-[#F2C94C]">
              Have 3+ Years of Professional Experience? Skip the 48-Hour Webinar Wait.
            </h2>
            <p className="text-slate-200/90 text-sm md:text-base leading-relaxed mb-6 max-w-xl mx-auto">
              Book your private{" "}
              <strong className="text-white font-semibold">
                15-Minute Experience Diagnostic &amp; Resume Audit
              </strong>{" "}
              directly with Hassan below. We will pull up your LinkedIn live, match your background to active $85-$120/hr contracts on the board, and check if you qualify for one of our{" "}
              <strong className="text-white font-semibold">
                10 Founding Case-Study Scholarships (50% Off)
              </strong>
              .
            </p>
            <Link to="/book-session">
              <button
                type="button"
                className="btn-executive-cyan px-6 py-3 font-bold text-sm md:text-base whitespace-nowrap cursor-pointer"
              >
                <span>Book Private 15-Min Diagnostic Call</span>
                <ArrowRight className="ml-2 h-4 w-4" />
              </button>
            </Link>
          </div>

          <div className="volumetric-glass rounded-2xl p-6 sm:p-9 md:p-12">
            <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold mb-4 text-center text-[#F2C94C] leading-tight">
              Free Live Workshop: How to Land $10k-$18k/mo Data &amp; AI Orchestration PM
              Consulting Contracts
            </h1>
            <p className="text-slate-100 text-center mb-8 text-base md:text-lg">
              I&rsquo;ll show you the exact roadmap + the hidden job board I used to go from
              $3.5k/mo to $18k/mo take-home.
            </p>

            <CountdownCard />

            <div className="mb-6">
              <button
                type="button"
                disabled={isSubmitting}
                className="btn-executive-gold w-full px-6 py-4 font-bold text-base md:text-lg tracking-wide cursor-pointer"
                onClick={form.handleSubmit(onSubmit)}
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="inline mr-2 h-5 w-5 animate-spin" />
                    Reserving...
                  </>
                ) : (
                  <>
                    <span>Reserve My Free Spot</span>
                    <ArrowRight className="ml-2 h-5 w-5" />
                  </>
                )}
              </button>
            </div>

            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
                <FormField
                  control={form.control}
                  name="firstName"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-slate-100 text-base font-semibold mb-1">
                        First Name (required)
                      </FormLabel>
                      <FormControl>
                        <Input
                          placeholder="First Name"
                          className="text-[17px] md:text-[15px]"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="email"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-slate-100 text-base font-semibold mb-1">
                        Email (required)
                      </FormLabel>
                      <FormControl>
                        <Input
                          type="email"
                          placeholder="you@example.com"
                          className="text-[17px] md:text-[15px]"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-slate-100 text-base font-semibold mb-1">
                        Phone/WhatsApp (For joining academy WhatsApp group later on)
                      </FormLabel>
                      <FormControl>
                        <Input
                          placeholder="+1 555 123 4567"
                          className="text-[17px] md:text-[15px]"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="qualifier"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-slate-100 text-base font-semibold mb-1">
                        Which best describes you?
                      </FormLabel>
                      <FormControl>
                        <RadioGroup
                          onValueChange={field.onChange}
                          value={field.value}
                          className="space-y-2.5 mt-2"
                        >
                          {QUALIFIER_OPTIONS.map((option) => (
                            <label
                              key={option}
                              htmlFor={option}
                              className="flex items-start gap-3 p-3.5 rounded-[10px] border border-white/20 bg-white/[0.06] backdrop-blur-sm shadow-[inset_0_1px_0_rgba(255,255,255,0.22)] cursor-pointer transition-colors hover:bg-white/[0.12] hover:border-sky-200/40 has-[:checked]:border-[#F2C94C]/75 has-[:checked]:bg-sky-400/[0.16]"
                            >
                              <RadioGroupItem
                                value={option}
                                id={option}
                                className="mt-0.5 h-5 w-5 border-sky-200/60 text-white data-[state=checked]:border-[#F2C94C] data-[state=checked]:text-[#F2C94C] data-[state=checked]:bg-[#F2C94C]/15 [&>span>svg]:h-3.5 [&>span>svg]:w-3.5 [&>span>svg]:fill-[#F2C94C]"
                              />
                              <span className="text-white text-[15px] leading-snug">{option}</span>
                            </label>
                          ))}
                        </RadioGroup>
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />
              </form>
            </Form>
          </div>
        </div>
      </main>
    </div>
  );
};

export default FreeWorkshopPage;
