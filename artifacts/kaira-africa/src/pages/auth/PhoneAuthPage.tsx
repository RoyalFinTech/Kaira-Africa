import { useState } from 'react';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { useLocation, Link } from 'wouter';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import * as z from 'zod';
import { motion } from 'framer-motion';
import { Phone, ChevronRight, Users, Package, ChartNoAxesCombined, Sparkles, Headset, MapPin, MessageCircle } from 'lucide-react';
import { KairaLogo } from '@/components/common/KairaLogo';
import { RoyalFinTechCredit } from '@/components/common/RoyalFinTechCredit';
import { PHONE_COUNTRIES, DEFAULT_PHONE_COUNTRY, type PhoneCountry } from '@/lib/phone-countries';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from '@/components/ui/form';
import { BRAND } from '@/lib/brand';
import { apiRequestJson, setToken } from '@/lib/api-client';

// Validate the national number against the selected country's published numbering-length range.
const phoneSchema = z.object({ phone: z.string().regex(/^\d{4,14}$/, 'Enter the digits of your national phone number') });

type PhoneForm = z.infer<typeof phoneSchema>;

export default function PhoneAuthPage() {
  const [, setLocation] = useLocation();
  const [formError, setFormError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const isInvitationSignIn = Boolean(sessionStorage.getItem("kaira_pending_invitation_token"));
  const [selectedCountry, setSelectedCountry] = useState<PhoneCountry>(DEFAULT_PHONE_COUNTRY);
  const [networkPrefix, setNetworkPrefix] = useState('87');
  const networks = [
    { prefix: '87', name: 'Africell' },
    { prefix: '83', name: 'QCell' },
    { prefix: '86', name: 'Comium' },
    { prefix: '', name: 'Gamtel (enter number)' },
  ];

  const form = useForm<PhoneForm>({
    resolver: zodResolver(phoneSchema),
    defaultValues: { phone: '' },
  });

  const onSubmit = async (data: PhoneForm) => {
    setFormError(null);
    const nationalNumber = selectedCountry.iso === 'GM' ? `${networkPrefix}${data.phone}` : data.phone;
    const lengthToValidate = selectedCountry.iso === 'GM' ? data.phone.length : nationalNumber.length;
    if (lengthToValidate < selectedCountry.min || lengthToValidate > selectedCountry.max) {
      setFormError(`Enter a ${selectedCountry.min === selectedCountry.max ? selectedCountry.min : `${selectedCountry.min}–${selectedCountry.max}`} digit ${selectedCountry.name} phone number.`);
      return;
    }
    const phoneNumber = `${selectedCountry.dial}${nationalNumber}`;
    setIsSubmitting(true);
    try {
      const result = await apiRequestJson<{ token: string; isNewUser: boolean; phoneVerified: boolean }>('/auth/register-without-otp', {
        method: 'POST', body: JSON.stringify({ phoneNumber }),
      });
      setToken(result.token);
      sessionStorage.setItem('kaira_pending_phone', phoneNumber);
      sessionStorage.removeItem('kaira_dev_otp');
      localStorage.setItem('kaira_last_phone', phoneNumber);
      localStorage.setItem('kaira_last_country_iso', selectedCountry.iso);
      setLocation(sessionStorage.getItem("kaira_pending_invitation_token") ? "/invite/accept" : "/login/name");
    } catch (error) {
      const candidate = error as { status?: number; message?: string; data?: { error?: { code?: string } } };
      const code = candidate.data?.error?.code;
      if (candidate.status === 409 && code === 'pin_login_required') {
        sessionStorage.setItem('kaira_pending_phone', phoneNumber);
        localStorage.setItem('kaira_last_phone', phoneNumber);
        setLocation('/login/pin');
        return;
      }
      if (candidate.status === 409 && code === 'otp_recovery_required') {
        try {
          const recovery = await apiRequestJson<{ devOtp?: string | null }>('/auth/request-otp', {
            method: 'POST', body: JSON.stringify({ phoneNumber }),
          });
          sessionStorage.setItem('kaira_pending_phone', phoneNumber);
          if (recovery.devOtp) sessionStorage.setItem('kaira_dev_otp', recovery.devOtp);
          else sessionStorage.removeItem('kaira_dev_otp');
          setLocation('/login/otp');
          return;
        } catch (recoveryError) {
          setFormError(recoveryError instanceof Error ? recoveryError.message : 'This existing account needs SMS recovery. Please contact Kaira support if the code cannot be sent.');
          return;
        }
      }
      setFormError(candidate.message || 'Kaira Africa could not complete registration. Please check your connection and try again.');
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <div className="min-h-[100dvh] flex flex-col lg:flex-row">
      {/* ── Mobile brand banner — same visual identity as desktop, adapted for small screens ── */}
      <section
        className="relative isolate flex min-h-[190px] flex-col justify-between overflow-hidden bg-[#0D2818] px-5 pb-4 pt-5 sm:min-h-[220px] sm:px-7 lg:hidden"
        aria-label="Kaira Africa business platform"
      >
        <div
          aria-hidden="true"
          className="absolute inset-0 -z-20 bg-cover bg-[center_42%]"
          style={{
            backgroundImage: "url('https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=1200&q=85')",
          }}
        />
        <div aria-hidden="true" className="absolute inset-0 -z-10 bg-gradient-to-r from-[#071F16]/95 via-[#0D2818]/75 to-[#0D2818]/55" />
        <div aria-hidden="true" className="absolute inset-x-0 bottom-0 h-1 bg-[#D8B45A]" />
        <div className="flex items-start justify-between gap-4">
          <div className="rounded-lg bg-white p-1.5 shadow-lg ring-1 ring-white/50">
            <KairaLogo width={76} height={76} className="rounded-md" />
          </div>
          <span className="rounded-full border border-[#D8B45A]/60 bg-black/20 px-3 py-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-[#F3D681]">
            Across Africa & beyond
          </span>
        </div>
        <div className="mt-4">
          <h2 className="font-display text-xl font-extrabold leading-tight text-white sm:text-2xl">Know your business.<br className="hidden sm:block" /> Grow your business.</h2>
          <div className="mt-3 grid grid-cols-4 gap-2">
            {[
              { label: 'CRM', Icon: Users },
              { label: 'Inventory', Icon: Package },
              { label: 'Analytics', Icon: ChartNoAxesCombined },
              { label: 'AI Reports', Icon: Sparkles },
            ].map(({ label, Icon }) => (
              <div key={label} className="flex min-w-0 items-center gap-1.5 text-[10px] font-medium text-white/90 sm:text-xs">
                <Icon className="h-3.5 w-3.5 shrink-0 text-[#D8B45A]" />
                <span className="truncate">{label}</span>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* ── Left Panel — Branding ── */}
      <div className="hidden lg:flex lg:w-[42%] bg-sidebar flex-col justify-between p-12 relative overflow-hidden">
        {/* Photographic business workspace background with a dark green overlay.
            The logo and copy remain separate foreground elements above this layer. */}
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-cover bg-center"
          style={{
            backgroundImage: "linear-gradient(135deg, rgba(7, 35, 24, 0.88), rgba(7, 35, 24, 0.68) 55%, rgba(7, 35, 24, 0.82)), url('https://images.unsplash.com/photo-1521737711867-e3b97375f902?auto=format&fit=crop&w=1800&q=85')",
          }}
        />


        {/* Gold arc accent */}
        <div className="absolute bottom-0 left-0 right-0 h-1 bg-secondary" />

        <div className="relative z-10">
          <div className="w-fit rounded-xl bg-white p-2 shadow-sm"><KairaLogo width={160} /></div>
        </div>

        <div className="relative z-10 space-y-8">


          <div>
            <h2 className="font-display text-3xl font-bold text-white leading-tight mb-3">
              <span className="mr-2 align-middle" aria-hidden="true">🇬🇲</span> Built for<br />Africa and the world
            </h2>
            <p className="text-sidebar-foreground/70 text-base leading-relaxed">
              {BRAND.tagline}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-x-4 gap-y-3">
            {[
              { label: 'CRM', detail: 'Manage customers', Icon: Users },
              { label: 'Inventory', detail: 'Track stock', Icon: Package },
              { label: 'Analytics', detail: 'Understand sales', Icon: ChartNoAxesCombined },
              { label: 'AI Reports', detail: 'Smart summaries', Icon: Sparkles },
            ].map(({ label, detail, Icon }) => (
              <div key={label} className="flex items-start gap-2.5">
                <div className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-secondary/20 text-secondary">
                  <Icon className="h-4 w-4" />
                </div>
                <div>
                  <p className="text-sm font-semibold text-white">{label}</p>
                  <p className="text-xs leading-relaxed text-sidebar-foreground/65">{detail}</p>
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className="relative z-10 text-xs text-sidebar-foreground/40">
          © {new Date().getFullYear()} Kaira Africa
        </div>
      </div>

      {/* ── Right Panel — Form ── */}
      <div className="flex-1 flex flex-col items-center justify-start lg:justify-center px-5 pb-8 pt-7 sm:px-7 lg:p-16 bg-background">
        <div className="w-full max-w-sm">
          {/* Mobile logo is included in the photographic brand banner above. */}

          <motion.div
            initial={{ opacity: 0, y: 16 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.4 }}
          >
            {/* Step indicator */}
            <div className="flex items-center gap-2 mb-6 sm:mb-8">
              <div className="flex gap-1.5">
                <div className="h-1.5 w-8 rounded-full bg-primary" />
                <div className="h-1.5 w-8 rounded-full bg-muted" />
                <div className="h-1.5 w-8 rounded-full bg-muted" />
              </div>
              <span className="text-xs text-muted-foreground ml-1">Step 1 of 2</span>
            </div>

            <div className="mb-6 sm:mb-8">
              <div className="w-12 h-12 rounded-xl bg-primary/10 flex items-center justify-center mb-4">
                <Phone className="h-6 w-6 text-primary" />
              </div>
              <h1 className="font-display text-2xl font-bold text-foreground mb-2 sm:text-[1.75rem]">
                Enter your phone number
              </h1>
              <p className="text-muted-foreground text-sm">
                Kaira Africa supports businesses across Africa and beyond. Select your country to use the correct calling code and phone-number format.
              </p>
              <p className="mt-2 text-xs leading-relaxed text-muted-foreground">
                New users can register without SMS for now. Returning users can sign in with their PIN; existing accounts without a PIN may still use SMS recovery.
              </p>
              {isInvitationSignIn && (
                <p className="mt-3 rounded-lg border border-primary/20 bg-primary/5 p-3 text-sm text-primary" role="status">
                  You are signing in to accept a team invitation. Choose the country and enter the phone number the invitation was sent to.
                </p>
              )}
            </div>

            <Form {...form}>
              <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-5 sm:space-y-6">
                <FormField
                  control={form.control}
                  name="phone"
                  render={({ field }) => (
                    <FormItem className="space-y-3">
                      <div className="space-y-1.5">
                        <FormLabel htmlFor="phone-country">Select your country</FormLabel>
                        <Select value={selectedCountry.iso} onValueChange={(iso) => {
                          const next = PHONE_COUNTRIES.find((country) => country.iso === iso);
                          if (next) { setSelectedCountry(next); field.onChange(''); setFormError(null); }
                        }}>
                          <SelectTrigger id="phone-country" aria-label="Select your country" className="h-12 w-full px-3">
                            <SelectValue>
                              <span className="flex min-w-0 items-center gap-2">
                                <span className="text-lg">{selectedCountry.flag}</span>
                                <span className="min-w-0 flex-1 truncate text-left">{selectedCountry.name}</span>
                                <span className="shrink-0 text-muted-foreground">{selectedCountry.dial}</span>
                              </span>
                            </SelectValue>
                          </SelectTrigger>
                          <SelectContent className="max-h-72">
                            {PHONE_COUNTRIES.map((country) => <SelectItem key={country.iso} value={country.iso}>
                              <span className="inline-flex items-center gap-2"><span>{country.flag}</span><span>{country.name}</span><span className="text-muted-foreground">{country.dial}</span></span>
                            </SelectItem>)}
                          </SelectContent>
                        </Select>
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          Available across multiple African countries and internationally. Gambia is selected by default; choose your country to apply its calling code.
                        </p>
                      </div>

                      <div className="space-y-1.5">
                        <FormLabel htmlFor="national-phone">Phone number</FormLabel>
                        <div className={selectedCountry.iso === 'GM'
                          ? "grid min-w-0 grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)] items-end gap-3"
                          : "flex min-w-0 items-end gap-2"}>
                          {selectedCountry.iso === 'GM' ? (
                            <div className="min-w-0 space-y-1">
                              <label className="block text-xs font-medium leading-5 text-muted-foreground" htmlFor="gambian-network">Mobile network</label>
                              <Select value={networkPrefix || 'none'} onValueChange={(value) => setNetworkPrefix(value === 'none' ? '' : value)}>
                                <SelectTrigger id="gambian-network" aria-label="Select Gambian mobile network" className="h-12 w-full min-w-0 px-2">
                                  <SelectValue placeholder="Network" />
                                </SelectTrigger>
                                <SelectContent>
                                  {networks.map((network) => <SelectItem key={network.prefix || 'none'} value={network.prefix || 'none'}>
                                    {network.name}{network.prefix ? ` (${network.prefix})` : ''}
                                  </SelectItem>)}
                                </SelectContent>
                              </Select>
                            </div>
                          ) : (
                            <div className="flex h-12 shrink-0 items-center rounded-md border border-input bg-muted/50 px-3 text-sm font-semibold text-foreground" aria-label={`Calling code ${selectedCountry.dial}`}>
                              {selectedCountry.dial}
                            </div>
                          )}
                          <div className="min-w-0 space-y-1">
                            {selectedCountry.iso === 'GM' && (
                              <label className="block text-xs font-medium leading-5 text-muted-foreground" htmlFor="national-phone">Subscriber number</label>
                            )}
                            <Input
                              id="national-phone"
                              type="tel"
                              inputMode="numeric"
                              placeholder={selectedCountry.iso === 'GM' ? 'Enter 7 digits' : `Enter ${selectedCountry.min === selectedCountry.max ? selectedCountry.min : `${selectedCountry.min}–${selectedCountry.max}`} digits`}
                              maxLength={selectedCountry.iso === 'GM' ? 7 : selectedCountry.max}
                              className="h-12 min-w-0 w-full tracking-wider font-semibold"
                              autoComplete="tel-national"
                              autoFocus
                              {...field}
                              onChange={(e) => field.onChange(e.target.value.replace(/\D/g, '').slice(0, selectedCountry.iso === 'GM' ? 7 : selectedCountry.max))}
                            />
                          </div>
                        </div>
                        <p className="text-xs leading-relaxed text-muted-foreground">
                          {selectedCountry.iso === 'GM'
                            ? 'Choose your Gambian mobile network and enter the seven subscriber digits without the leading zero.'
                            : `Enter your national phone number without the leading zero. The selected country code ${selectedCountry.dial} will be applied automatically.`}
                        </p>
                      </div>
                      <FormMessage />
                    </FormItem>
                  )}
                />

                {formError && (
                  <div className="flex items-start gap-2 rounded-lg border border-destructive/20 bg-destructive/5 p-3 -mt-2" role="alert">
                    <KairaLogo width={26} className="shrink-0 rounded bg-white p-0.5" />
                    <p className="text-sm text-destructive">{formError}</p>
                  </div>
                )}

                <Button
                  type="submit"
                  size="lg"
                  className="w-full font-semibold"
                  disabled={isSubmitting}
                >
                  {isSubmitting ? (
                    <span className="flex items-center gap-2">
                      <span className="h-4 w-4 rounded-full border-2 border-white/30 border-t-white animate-spin" />
                      Creating account…
                    </span>
                  ) : (
                    <span className="flex items-center gap-2">
                      Continue
                      <ChevronRight className="h-4 w-4" />
                    </span>
                  )}
                </Button>

                <p className="text-center text-xs text-muted-foreground">
                  By continuing, you agree to Kaira Africa's{' '}
                  <Link href="/legal/terms" className="text-primary hover:underline">Terms of Service</Link>
                  {' '}and{' '}
                  <Link href="/legal/privacy" className="text-primary hover:underline">Privacy Policy</Link>.
                </p>
              </form>
            </Form>

            <div className="mt-5 text-center text-sm">
              <span className="text-muted-foreground">Already registered? </span>
              <Link href="/login/pin" className="font-semibold text-primary underline-offset-4 hover:underline">Sign in with your 6-digit PIN</Link>
            </div>

            <div className="mt-6 pt-5 border-t border-border space-y-3">
              <p className="text-xs font-medium text-muted-foreground">Customer Support</p>
              <div className="flex flex-wrap items-center gap-x-4 gap-y-2 text-sm">
                <a href="tel:+220874071510" className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline"><Headset className="h-4 w-4" /> +220 87 407 1510</a>
                <a href="https://wa.me/220874071510" target="_blank" rel="noreferrer" className="inline-flex items-center gap-1.5 font-semibold text-primary hover:underline"><MessageCircle className="h-4 w-4" /> WhatsApp</a>
              </div>
              <p className="flex items-start gap-2 text-xs leading-relaxed text-muted-foreground">
                <MapPin className="mt-0.5 h-4 w-4 shrink-0" />
                <span>Royal Africa House, (Opposite Indian Farm), OIC Highway, Sukuta, The Gambia</span>
              </p>
            </div>

          </motion.div>

</div>
        <RoyalFinTechCredit className="mt-auto pt-6" />
      </div>
    </div>
  );
}
