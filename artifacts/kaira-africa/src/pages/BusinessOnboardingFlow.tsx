import { useState } from 'react';
import { useLocation } from 'wouter';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { motion } from 'framer-motion';
import { Check, ChevronRight, AlertCircle } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { RoyalFinTechCredit } from '@/components/common/RoyalFinTechCredit';
import { Input } from '@/components/ui/input';
import { Textarea } from '@/components/ui/textarea';
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from '@/components/ui/select';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { Progress } from '@/components/ui/progress';
import { KairaLogo } from '@/components/common/KairaLogo';
import { CountryFlag } from '@/components/common/CountryFlag';
import { apiRequestJson } from '@/lib/api-client';

const businessTypeDescriptions: Record<string, string> = {
  'Sole Proprietor': 'Owned and run by one person. Suitable for a shop, market stall, salon, tailor, food seller, tradesperson or one-person service business. The owner makes the decisions and is personally responsible for the business.',
  Partnership: 'Owned by two or more people who share responsibilities, decisions and profits. Suitable for friends or family running a shop or service business together.',
  'Limited Company': 'A registered company that is legally separate from its owners. Choose this if your business is registered as a limited company.',
  LLC: 'A limited-liability business structure. Choose this only if this is the legal structure your business is registered under.',
  Corporation: 'A formal incorporated company, usually with a more structured ownership and governance arrangement.',
  Cooperative: 'A business owned and managed by its members for their shared benefit, such as a producer or savings cooperative.',
  'NGO / Community Organisation': 'A non-profit organisation, charity, association or community group. Use this for organisations that are not run primarily to distribute profit to owners.',
  NGO: 'A non-profit organisation, charity, association or community group.',
  'Other / Informal Business': 'Choose this if your business type does not fit the options above, including a small informal or family-run business.',
};
const industryExamples: Record<string, string> = {
  Retail: 'Examples: corner shop, boutique, market stall, grocery, phone-accessory shop or general merchandise.',
  'Wholesale & Distribution': 'Examples: wholesale goods, import and distribution, or supplying shops and market sellers.',
  'Beauty & Personal Care': 'Examples: hair salon, barber, cosmetics, skincare, spa or beauty services.',
  'Construction & Trades': 'Examples: electrician, plumber, mason, builder, painter or maintenance services.',
  'Food & Hospitality': 'Examples: restaurant, café, takeaway, caterer, bakery, juice seller or guest house.',
  'Professional Services': 'Examples: consultancy, accounting, legal services, design or business support.',
  Agriculture: 'Examples: farming, livestock, fish trading, horticulture or agro-processing.',
  Transport: 'Examples: taxi, delivery, freight, vehicle hire or transport services.',
  'Financial Services': 'Examples: bookkeeping, insurance, authorised financial services or money-related business.',
  Technology: 'Examples: IT support, software, electronics, repair services or digital services.',
  Manufacturing: 'Examples: furniture making, tailoring, food processing or product manufacturing.',
  Healthcare: 'Examples: clinic, pharmacy, laboratory or health services.',
  Education: 'Examples: school, training centre, tutoring or educational services.',
  'Real Estate': 'Examples: property rental, property management, agency or construction-related services.',
  Other: 'Choose the closest match if your work does not fit a listed industry.',
};

const step1Schema = z.object({
  businessName: z.string().min(2, 'Business name is required'),
  businessType: z.string().min(1, 'Business type is required'),
  industry: z.string().min(1, 'Industry is required'),
  country: z.string().min(1, 'Country is required'),
  city: z.string().min(2, 'City is required'),
  phone: z.string().min(6, 'Phone is required'),
  email: z.string().email('Invalid email'),
});

const step2Schema = z.object({
  description: z.string().optional(),
  website: z.string().optional(),
  address: z.string().optional(),
});

const step3Schema = z.object({
  teamSize: z.string().min(1, 'Team size is required'),
});

export default function BusinessOnboardingFlow() {
  const [, setLocation] = useLocation();
  const [currentStep, setCurrentStep] = useState(1);
  const [formData, setFormData] = useState<any>({});
  const [completeError, setCompleteError] = useState<string | null>(null);
  const [isCreatingBusiness, setIsCreatingBusiness] = useState(false);

  const form1 = useForm({ resolver: zodResolver(step1Schema), defaultValues: { businessName: '', businessType: '', industry: '', country: 'The Gambia', city: '', phone: '', email: '' } });
  const form2 = useForm({ resolver: zodResolver(step2Schema), defaultValues: { description: '', website: '', address: '' } });
  const form3 = useForm({ resolver: zodResolver(step3Schema), defaultValues: { teamSize: '' } });

  const progress = (currentStep / 4) * 100;

  const handleStep1 = (data: any) => {
    setFormData({ ...formData, ...data });
    setCurrentStep(2);
  };

  const handleStep2 = (data: any) => {
    setFormData({ ...formData, ...data });
    setCurrentStep(3);
  };

  const handleStep3 = (data: any) => {
    setFormData({ ...formData, ...data });
    setCurrentStep(4);
  };

  const handleComplete = async () => {
    setCompleteError(null);
    setIsCreatingBusiness(true);
    const referralCode = (() => {
      try { return sessionStorage.getItem("kaira_business_referral_code"); }
      catch { return null; }
    })();
    const headers = referralCode ? { "x-kaira-referral-code": referralCode } : undefined;

    try {
      await apiRequestJson("/businesses", {
        method: "POST",
        headers,
        body: JSON.stringify({
          name: formData.businessName,
          type: formData.businessType,
          industry: formData.industry,
          country: formData.country,
          city: formData.city,
          phone: formData.phone,
          email: formData.email,
          description: formData.description || undefined,
          website: formData.website || undefined,
          address: formData.address || undefined,
          teamSize: formData.teamSize,
        }),
      });
      try { sessionStorage.removeItem("kaira_business_referral_code"); } catch {}
      setLocation('/dashboard');
    } catch (error) {
      const message = error instanceof Error ? error.message : "Kaira Africa could not create your business workspace.";
      // An existing account may have completed onboarding in another tab.
      if (/already belong to a business/i.test(message)) {
        try { sessionStorage.removeItem("kaira_business_referral_code"); } catch {}
        setLocation('/dashboard');
        return;
      }
      setCompleteError(message);
    } finally {
      setIsCreatingBusiness(false);
    }
  };

  return (
    <div className="min-h-[100dvh] flex flex-col">
      {/* Header */}
      <div className="border-b border-border p-6">
        <div className="max-w-4xl mx-auto flex items-center justify-between">
          <KairaLogo width={120} />
          <div className="flex flex-col items-end gap-1.5 text-right">
            <div className="text-sm text-muted-foreground">Step {currentStep} of 4</div>
            <div className="flex items-center gap-3 text-xs sm:text-sm">
              <a href="tel:+220874071510" className="text-primary hover:underline whitespace-nowrap">Call support</a>
              <a href="https://wa.me/220874071510" target="_blank" rel="noreferrer" className="text-primary hover:underline whitespace-nowrap">WhatsApp</a>
            </div>
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="border-b border-border">
        <div className="max-w-4xl mx-auto">
          <Progress value={progress} className="h-1 rounded-none" />
        </div>
      </div>

      {/* Content */}
      <div className="flex-1 p-4 sm:p-6 lg:p-8">
        <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-start gap-6 lg:grid-cols-[minmax(280px,0.78fr)_minmax(0,1.22fr)] lg:gap-8">
          <aside aria-label="Kaira business tools" className="relative hidden min-h-[620px] flex-col justify-end overflow-hidden rounded-3xl bg-[#0D2818] p-8 shadow-sm lg:flex">
            <img src="https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=1400&q=85" alt="Business team collaborating around a laptop in a meeting" className="absolute inset-0 h-full w-full object-cover" loading="lazy" />
            <div aria-hidden="true" className="absolute inset-0 bg-gradient-to-b from-[#082b20]/35 via-[#082b20]/55 to-[#06251a]/95" />
            <div className="relative z-10 space-y-6 text-white">
              <div className="inline-flex rounded-full border border-[#D8B45A]/50 bg-black/20 px-3 py-1 text-xs font-semibold uppercase tracking-[0.14em] text-[#F3D681]">Built for Africa</div>
              <div>
                <h2 className="font-display text-3xl font-extrabold leading-tight">Your daily work.<br />One clear picture.</h2>
                <p className="mt-3 max-w-sm text-sm leading-relaxed text-white/80">Set up your business once, then keep customers, stock, sales and expenses organised in one workspace.</p>
              </div>
              <div className="grid grid-cols-2 gap-3">
                {[
                  { title: 'Customer records', detail: 'People and follow-ups' },
                  { title: 'Stock control', detail: 'Products and quantities' },
                  { title: 'Daily ledger', detail: 'Sales, expenses and debts' },
                  { title: 'Business insights', detail: 'Charts and summaries' },
                ].map((item) => (
                  <div key={item.title} className="rounded-xl border border-white/15 bg-black/20 p-3 backdrop-blur-sm">
                    <p className="text-sm font-semibold">{item.title}</p>
                    <p className="mt-1 text-xs text-white/70">{item.detail}</p>
                  </div>
                ))}
              </div>
            </div>
          </aside>
          <div className="w-full min-w-0 max-w-2xl mx-auto">
            <div className="relative isolate mb-5 overflow-hidden rounded-xl bg-[#0D2818] p-4 text-white lg:hidden">
              <img src="https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=900&q=80" alt="" className="absolute inset-0 -z-20 h-full w-full object-cover" loading="lazy" />
              <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-[#06251a]/95 via-[#06251a]/80 to-[#06251a]/55" />
              <p className="text-xs font-semibold uppercase tracking-[0.12em] text-[#F3D681]">Built for Africa</p>
              <p className="mt-1 font-display text-lg font-bold">Set up your business workspace</p>
              <p className="mt-1 text-xs text-white/80">Customers · Inventory · Daily sales · Reports</p>
            </div>
          {currentStep === 1 && (
            <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}>
              <h1 className="font-display text-3xl font-bold mb-2">Business Information</h1>
              <p className="text-muted-foreground mb-8">Tell us about your business</p>

              <Form {...form1}>
                <form onSubmit={form1.handleSubmit(handleStep1)} className="space-y-5">
                  <FormField control={form1.control} name="businessName" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Business Name</FormLabel>
                      <FormControl><Input {...field} placeholder="e.g. Mariama’s Mini Market" /></FormControl>
                      <p className="text-xs text-muted-foreground">Enter the name your customers know your business by.</p>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <FormField control={form1.control} name="businessType" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Business Type</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl><SelectTrigger><SelectValue placeholder="Select type" /></SelectTrigger></FormControl>
                          <SelectContent>
                            <SelectItem value="Sole Proprietor">Sole proprietor / individual trader</SelectItem>
                            <SelectItem value="Partnership">Partnership</SelectItem>
                            <SelectItem value="Limited Company">Limited company</SelectItem>
                            <SelectItem value="LLC">LLC (if registered as one)</SelectItem>
                            <SelectItem value="Corporation">Corporation</SelectItem>
                            <SelectItem value="Cooperative">Cooperative</SelectItem>
                            <SelectItem value="NGO / Community Organisation">NGO / community organisation</SelectItem>
                            <SelectItem value="Other / Informal Business">Other / informal business</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                        {field.value && (
                          <p className="text-xs leading-relaxed text-muted-foreground rounded-md bg-muted/60 p-2.5">
                            {businessTypeDescriptions[field.value] || 'Choose the legal structure or ownership arrangement that best describes your business.'}
                          </p>
                        )}
                      </FormItem>
                    )} />

                    <FormField control={form1.control} name="industry" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Industry / Type of work</FormLabel>
                        <Select onValueChange={field.onChange} defaultValue={field.value}>
                          <FormControl><SelectTrigger><SelectValue placeholder="Select industry" /></SelectTrigger></FormControl>
                          <SelectContent>
                            <SelectItem value="Retail">Retail / shop</SelectItem>
                            <SelectItem value="Wholesale & Distribution">Wholesale & distribution</SelectItem>
                            <SelectItem value="Food & Hospitality">Food, catering & hospitality</SelectItem>
                            <SelectItem value="Transport">Transport & delivery</SelectItem>
                            <SelectItem value="Beauty & Personal Care">Beauty & personal care</SelectItem>
                            <SelectItem value="Construction & Trades">Construction & trades</SelectItem>
                            <SelectItem value="Professional Services">Professional services</SelectItem>
                            <SelectItem value="Financial Services">Financial services</SelectItem>
                            <SelectItem value="Technology">Technology & digital services</SelectItem>
                            <SelectItem value="Manufacturing">Manufacturing & production</SelectItem>
                            <SelectItem value="Agriculture">Agriculture & farming</SelectItem>
                            <SelectItem value="Healthcare">Healthcare</SelectItem>
                            <SelectItem value="Education">Education & training</SelectItem>
                            <SelectItem value="Real Estate">Real estate & property</SelectItem>
                            <SelectItem value="Other">Other</SelectItem>
                          </SelectContent>
                        </Select>
                        <FormMessage />
                        {field.value && (
                          <p className="text-xs leading-relaxed text-muted-foreground rounded-md bg-muted/60 p-2.5">
                            {industryExamples[field.value] || 'Select the sector that best represents what your business does.'}
                          </p>
                        )}
                      </FormItem>
                    )} />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <FormField control={form1.control} name="country" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Country</FormLabel>
                        <Select value={field.value} onValueChange={field.onChange}>
                          <FormControl>
                            <SelectTrigger aria-label="Business country">
                              <SelectValue>
                                <span className="flex min-w-0 items-center gap-2">
                                  <CountryFlag country={field.value} width={24} height={16} />
                                  <span className="truncate">{field.value}</span>
                                </span>
                              </SelectValue>
                            </SelectTrigger>
                          </FormControl>
                          <SelectContent>
                            {['The Gambia', 'Senegal', 'Sierra Leone', 'Ghana', 'Nigeria', 'Kenya', 'South Africa', 'Egypt', 'Algeria', 'Angola', 'Benin', 'Botswana', 'Burkina Faso', 'Burundi', 'Cabo Verde', 'Cameroon', 'Central African Republic', 'Chad', 'Comoros', 'Republic of the Congo', 'Côte d’Ivoire', 'Democratic Republic of the Congo', 'Djibouti', 'Equatorial Guinea', 'Eritrea', 'Eswatini', 'Ethiopia', 'Gabon', 'Guinea', 'Guinea-Bissau', 'Lesotho', 'Liberia', 'Libya', 'Madagascar', 'Malawi', 'Mali', 'Mauritania', 'Mauritius', 'Morocco', 'Mozambique', 'Namibia', 'Niger', 'Rwanda', 'São Tomé and Príncipe', 'Seychelles', 'Somalia', 'South Sudan', 'Sudan', 'Tanzania', 'Togo', 'Tunisia', 'Uganda', 'Zambia', 'Zimbabwe'].map((country) => (
                              <SelectItem key={country} value={country}>
                                <span className="flex items-center gap-2">
                                  <CountryFlag country={country} width={24} height={16} />
                                  <span>{country}</span>
                                </span>
                              </SelectItem>
                            ))}
                          </SelectContent>
                        </Select>
                        <FormMessage />
                      </FormItem>
                    )} />

                    <FormField control={form1.control} name="city" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Town / Community</FormLabel>
                        <FormControl><Input {...field} placeholder="e.g. Sukuta, Serrekunda, Brikama" /></FormControl>
                        <p className="text-xs text-muted-foreground">Your town or community helps keep your business records organised.</p>
                        <FormMessage />
                      </FormItem>
                    )} />
                  </div>

                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                    <FormField control={form1.control} name="phone" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Business Phone</FormLabel>
                        <FormControl><Input {...field} placeholder="+220 87 123 4567" /></FormControl>
                        <p className="text-xs text-muted-foreground">Your business contact number, not Kaira customer support. Add the +220 country code.</p>
                        <FormMessage />
                      </FormItem>
                    )} />

                    <FormField control={form1.control} name="email" render={({ field }) => (
                      <FormItem>
                        <FormLabel>Business Email</FormLabel>
                        <FormControl><Input type="email" {...field} placeholder="name@yourbusiness.gm" /></FormControl>
                        <p className="text-xs text-muted-foreground">Use an email you check for customer enquiries, invoices and business notices.</p>
                        <FormMessage />
                      </FormItem>
                    )} />
                  </div>

                  <Button type="submit" size="lg" className="w-full">
                    Continue <ChevronRight className="ml-2 h-5 w-5" />
                  </Button>
                </form>
              </Form>
            </motion.div>
          )}

          {currentStep === 2 && (
            <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}>
              <h1 className="font-display text-3xl font-bold mb-2">Business Profile</h1>
              <p className="text-muted-foreground mb-8">Additional details about your business</p>

              <Form {...form2}>
                <form onSubmit={form2.handleSubmit(handleStep2)} className="space-y-5">
                  <FormField control={form2.control} name="description" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Description (Optional)</FormLabel>
                      <FormControl><Textarea {...field} rows={4} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <FormField control={form2.control} name="website" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Website (Optional)</FormLabel>
                      <FormControl><Input {...field} placeholder="https://yourwebsite.com" /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <FormField control={form2.control} name="address" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Physical Address (Optional)</FormLabel>
                      <FormControl><Input {...field} /></FormControl>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <div className="flex gap-4">
                    <Button type="button" variant="outline" onClick={() => setCurrentStep(1)} className="flex-1">
                      Back
                    </Button>
                    <Button type="submit" className="flex-1">
                      Continue <ChevronRight className="ml-2 h-5 w-5" />
                    </Button>
                  </div>
                </form>
              </Form>
            </motion.div>
          )}

          {currentStep === 3 && (
            <motion.div initial={{ opacity: 0, x: 20 }} animate={{ opacity: 1, x: 0 }}>
              <h1 className="font-display text-3xl font-bold mb-2">Team Size</h1>
              <p className="text-muted-foreground mb-8">How many people work in your business?</p>

              <Form {...form3}>
                <form onSubmit={form3.handleSubmit(handleStep3)} className="space-y-5">
                  <FormField control={form3.control} name="teamSize" render={({ field }) => (
                    <FormItem>
                      <FormLabel>Team Size</FormLabel>
                      <Select onValueChange={field.onChange} defaultValue={field.value}>
                        <FormControl><SelectTrigger><SelectValue placeholder="Select team size" /></SelectTrigger></FormControl>
                        <SelectContent>
                          <SelectItem value="1-5">1-5 employees</SelectItem>
                          <SelectItem value="6-20">6-20 employees</SelectItem>
                          <SelectItem value="21-50">21-50 employees</SelectItem>
                          <SelectItem value="51-200">51-200 employees</SelectItem>
                          <SelectItem value="200+">200+ employees</SelectItem>
                        </SelectContent>
                      </Select>
                      <FormMessage />
                    </FormItem>
                  )} />

                  <div className="flex gap-4">
                    <Button type="button" variant="outline" onClick={() => setCurrentStep(2)} className="flex-1">
                      Back
                    </Button>
                    <Button type="submit" className="flex-1">
                      Continue <ChevronRight className="ml-2 h-5 w-5" />
                    </Button>
                  </div>
                </form>
              </Form>
            </motion.div>
          )}

          {currentStep === 4 && (
            <motion.div initial={{ opacity: 0, scale: 0.95 }} animate={{ opacity: 1, scale: 1 }} className="text-center">
              <motion.div initial={{ scale: 0 }} animate={{ scale: 1 }} transition={{ delay: 0.2, type: 'spring' }} className="w-20 h-20 rounded-full bg-primary/10 flex items-center justify-center mx-auto mb-6">
                <Check className="h-10 w-10 text-primary" />
              </motion.div>
              <h1 className="font-display text-4xl font-bold mb-4">Your Kaira workspace is ready</h1>
              <p className="text-lg text-muted-foreground mb-8">Let's set up your dashboard and start growing your business</p>
              {completeError && (
                <div className="flex items-center justify-center gap-2 rounded-lg border border-destructive/20 bg-destructive/5 p-3 text-sm text-destructive mb-4" role="alert">
                  <KairaLogo width={26} className="shrink-0 rounded bg-white p-0.5" />
                  <AlertCircle className="h-4 w-4 shrink-0" />
                  <span>{completeError}</span>
                </div>
              )}
              {completeError?.toLowerCase().includes("referral") && (
                <Button
                  type="button"
                  variant="ghost"
                  size="sm"
                  className="mb-4"
                  onClick={() => {
                    try { sessionStorage.removeItem("kaira_business_referral_code"); } catch {}
                    setCompleteError(null);
                  }}
                >
                  Continue without the referral link
                </Button>
              )}
              <Button onClick={handleComplete} size="lg" className="px-8" disabled={isCreatingBusiness}>
                {isCreatingBusiness ? (
                  <span className="flex items-center gap-2">
                    <span className="h-4 w-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                    Setting up your workspace…
                  </span>
                ) : (
                  <>
                    Enter Dashboard <ChevronRight className="ml-2 h-5 w-5" />
                  </>
                )}
              </Button>
            </motion.div>
          )}
          </div>
        </div>
      </div>
      <RoyalFinTechCredit className="mt-auto" />
    </div>
  );
}
