import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { supabase } from "@/integrations/supabase/client";
import { useToast } from "@/hooks/use-toast";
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
import TopNav from "@/components/TopNav";
import { Loader2, ArrowRight, CalendarCheck } from "lucide-react";

const formSchema = z.object({
  name: z.string().trim().min(1, "Name is required").max(100),
  email: z.string().trim().email("Invalid email address").max(255),
  role_current: z.string().trim().min(1, "Current role is required").max(200),
  years_experience: z.coerce.number().min(0, "Must be 0 or greater").max(100),
  whatsapp_number: z.string().trim().max(20).optional(),
});

type FormData = z.infer<typeof formSchema>;

const BookSessionPage = () => {
  const { toast } = useToast();
  const navigate = useNavigate();
  const [isSubmitting, setIsSubmitting] = useState(false);

  const form = useForm<FormData>({
    resolver: zodResolver(formSchema),
    defaultValues: {
      name: "",
      email: "",
      role_current: "",
      years_experience: 0,
      whatsapp_number: "",
    },
  });

  const onSubmit = async (data: FormData) => {
    setIsSubmitting(true);
    toast({
      title: "Submitting...",
      description: "Please wait while we process your request.",
    });

    try {
      const response = await fetch(
        "https://n8n.srv1182241.hstgr.cloud/webhook/book-session",
        {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            firstName: data.name,
            email: data.email,
            currentRole: data.role_current,
            yearsOfExperience: data.years_experience,
            whatsAppNumber: data.whatsapp_number || "",
          }),
        }
      );

      if (!response.ok) {
        throw new Error(`Webhook error: ${response.status}`);
      }

      try {
        await supabase.from("strategy_sessions").insert({
          name: data.name,
          email: data.email,
          role_current: data.role_current,
          years_experience: data.years_experience,
          biggest_pain_point: "N/A",
          whatsapp_number: data.whatsapp_number || null,
        });
      } catch (supabaseError) {
        console.error("Supabase backup error:", supabaseError);
      }

      toast({
        title: "Booking Submitted!",
        description: "Taking you to select your strategy session time slot...",
      });
      navigate("/book-session/thank-you");
    } catch (error) {
      toast({
        title: "Error",
        description: error instanceof Error ? error.message : "Something went wrong. Please try again.",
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
          <div className="volumetric-glass rounded-2xl p-6 sm:p-9 md:p-12">
            <div className="flex justify-center mb-4">
              <span className="inline-flex items-center gap-2 rounded-lg border border-sky-300/30 bg-[#0d233a]/70 px-3.5 py-1.5 text-xs font-bold uppercase tracking-wider text-sky-200">
                <CalendarCheck className="w-4 h-4 text-[#F2C94C]" />
                1-on-1 Experience Diagnostic
              </span>
            </div>

            <h1 className="text-2xl sm:text-3xl md:text-4xl font-bold mb-4 text-center text-[#F2C94C] leading-tight">
              Have 3+ Years of Professional Experience? Skip the 48-Hour Webinar Wait.
            </h1>
            <p className="text-slate-200/90 text-center mb-8 max-w-xl mx-auto leading-relaxed">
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

            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5">
                <FormField
                  control={form.control}
                  name="name"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-slate-100 text-sm sm:text-base font-semibold mb-1">
                        First Name (required)
                      </FormLabel>
                      <FormControl>
                        <Input placeholder="First Name" {...field} />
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
                      <FormLabel className="text-slate-100 text-sm sm:text-base font-semibold mb-1">
                        Email Address (required)
                      </FormLabel>
                      <FormControl>
                        <Input type="email" placeholder="you@example.com" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="role_current"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-slate-100 text-sm sm:text-base font-semibold mb-1">
                        Current Role (e.g., Engineer, PM, Developer)
                      </FormLabel>
                      <FormControl>
                        <Input
                          placeholder="e.g., Software Engineer, Tactical PM, Business Analyst"
                          {...field}
                        />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="years_experience"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-slate-100 text-sm sm:text-base font-semibold mb-1">
                        Years of Professional Experience *
                      </FormLabel>
                      <FormControl>
                        <Input type="number" min={0} placeholder="0" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <FormField
                  control={form.control}
                  name="whatsapp_number"
                  render={({ field }) => (
                    <FormItem>
                      <FormLabel className="text-slate-100 text-sm sm:text-base font-semibold mb-1">
                        WhatsApp Number (Enables Group Access)
                      </FormLabel>
                      <FormControl>
                        <Input type="tel" placeholder="+1234567890" {...field} />
                      </FormControl>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                <div className="pt-2">
                  <Button
                    type="submit"
                    disabled={isSubmitting}
                    className="btn-executive-gold w-full font-bold py-4 h-auto text-base sm:text-lg whitespace-normal text-center leading-snug"
                  >
                    {isSubmitting ? (
                      <>
                        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                        Submitting...
                      </>
                    ) : (
                      <>
                        <span>Book Free 15-Min Pivot Strategy Session</span>
                        <ArrowRight className="ml-2 h-5 w-5 shrink-0" />
                      </>
                    )}
                  </Button>
                </div>
              </form>
            </Form>
          </div>
        </div>
      </main>
    </div>
  );
};

export default BookSessionPage;
