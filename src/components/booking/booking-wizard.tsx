"use client";

import Script from "next/script";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useMemo, useRef, useState, useTransition } from "react";
import { CalendarDays, Check, CheckCircle2, ChevronLeft, ChevronRight, Heart, Loader2, Lock, User } from "lucide-react";
import { z } from "zod";

import { createPublicBookingAction, getAvailableSlotsAction } from "@/app/(website)/book/actions";
import type { AvailableSlot } from "@/lib/modules/booking/availability";
import { calculateBookingPrice } from "@/lib/modules/booking/pricing";
import { emailSchema, nameField, phoneSchema } from "@/lib/validation/credentials";
import { inputClass, inputErrorClass, labelClass } from "@/components/auth/field";
import { Avatar } from "@/components/ui/avatar";

declare global {
  interface Window {
    grecaptcha?: {
      ready: (callback: () => void) => void;
      execute: (siteKey: string, options: { action: string }) => Promise<string>;
    };
  }
}

const guestContactSchema = z.object({
  firstName: nameField("First name"),
  lastName: nameField("Last name"),
  email: emailSchema,
  phone: phoneSchema.refine((value) => value.length > 0, "Phone is required for clinic contact"),
});

export type WizardDuration = { id: string; durationMinutes: number; priceCad: string };
export type WizardTherapist = {
  id: string;
  displayName: string;
  gender: "MALE" | "FEMALE" | null;
  avatarUrl: string | null;
};
export type WizardService = {
  id: string;
  name: string;
  categoryName: string | null;
  description: string | null;
  durations: WizardDuration[];
  therapists: WizardTherapist[];
};

type Journey = "SERVICE_FIRST" | "PRACTITIONER_FIRST";
type GenderPreference = "ANY" | "FEMALE" | "MALE";
type SelectionMode = "ANY_AVAILABLE" | "SPECIFIC";
type ContactValues = { firstName: string; lastName: string; email: string; phone: string };
type ContactField = keyof ContactValues;
type StepKey = "service" | "practitioner" | "datetime" | "details" | "review";

const genderOptions: Array<{ value: GenderPreference; label: string }> = [
  { value: "ANY", label: "Any" },
  { value: "MALE", label: "Male" },
  { value: "FEMALE", label: "Female" },
];

const stepLabels: Record<StepKey, string> = {
  service: "Service",
  practitioner: "Practitioner",
  datetime: "Date & Time",
  details: "Your details",
  review: "Review",
};

function journeySteps(journey: Journey): StepKey[] {
  const shared: StepKey[] = ["datetime", "details", "review"];
  return journey === "SERVICE_FIRST" ? ["service", "practitioner", ...shared] : ["practitioner", "service", ...shared];
}

function money(value: string) {
  return new Intl.NumberFormat("en-CA", { style: "currency", currency: "CAD" }).format(Number(value));
}

function parseDate(value: string) {
  const [year, month, day] = value.split("-").map(Number);
  return { year, month, day };
}

function formatLongDate(value: string) {
  const { year, month, day } = parseDate(value);
  return new Intl.DateTimeFormat("en-CA", { dateStyle: "full", timeZone: "UTC" }).format(
    new Date(Date.UTC(year, month - 1, day, 12)),
  );
}

export function BookingWizard({
  services,
  prefilledClient,
  timezone,
  minDate,
  maxDate,
  bookingConfigured,
  recaptchaSiteKey,
  enableServiceFirst,
  enablePractitionerFirst,
  defaultJourney,
  taxRates,
}: {
  services: WizardService[];
  prefilledClient: ContactValues | null;
  timezone: string;
  minDate: string;
  maxDate: string;
  bookingConfigured: boolean;
  recaptchaSiteKey: string;
  enableServiceFirst: boolean;
  enablePractitionerFirst: boolean;
  defaultJourney: Journey;
  taxRates: Array<{ name: string; ratePercent: string }>;
}) {
  const initialJourney: Journey =
    defaultJourney === "PRACTITIONER_FIRST" && enablePractitionerFirst
      ? "PRACTITIONER_FIRST"
      : enableServiceFirst
        ? "SERVICE_FIRST"
        : "PRACTITIONER_FIRST";

  const [journey, setJourney] = useState<Journey>(initialJourney);
  const [started, setStarted] = useState(() => !(enableServiceFirst && enablePractitionerFirst));
  const [step, setStep] = useState(0);
  const steps = journeySteps(journey);

  const [serviceId, setServiceId] = useState("");
  const [durationId, setDurationId] = useState("");
  const [genderPreference, setGenderPreference] = useState<GenderPreference>("ANY");
  const [selectionMode, setSelectionMode] = useState<SelectionMode>("ANY_AVAILABLE");
  const [staffId, setStaffId] = useState("");
  const [date, setDate] = useState(minDate);
  const [viewMonth, setViewMonth] = useState(() => {
    const { year, month } = parseDate(minDate);
    return { year, month };
  });
  const [slots, setSlots] = useState<AvailableSlot[]>([]);
  const [selectedStartsAt, setSelectedStartsAt] = useState("");
  const [availabilityMessage, setAvailabilityMessage] = useState<string | null>(null);
  const [stepMessage, setStepMessage] = useState<string | null>(null);
  const [contact, setContact] = useState<ContactValues>(
    prefilledClient ?? { firstName: "", lastName: "", email: "", phone: "" },
  );
  const [touched, setTouched] = useState<Partial<Record<ContactField, boolean>>>({});

  const [isFinding, startFinding] = useTransition();
  const [isSubmitting, startSubmitting] = useTransition();
  const [captchaError, setCaptchaError] = useState<string | null>(null);
  const [bookingMessage, setBookingMessage] = useState<string | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  const router = useRouter();

  const selectedService = services.find((service) => service.id === serviceId) ?? null;
  const selectedDuration = selectedService?.durations.find((duration) => duration.id === durationId) ?? null;
  const selectedTherapist = useMemo(() => {
    if (selectionMode !== "SPECIFIC" || !staffId) return null;
    return services.flatMap((service) => service.therapists).find((therapist) => therapist.id === staffId) ?? null;
  }, [selectionMode, staffId, services]);

  const allTherapists = useMemo(() => {
    const map = new Map<string, WizardTherapist>();
    for (const service of services) for (const therapist of service.therapists) map.set(therapist.id, therapist);
    return [...map.values()].sort((left, right) => left.displayName.localeCompare(right.displayName));
  }, [services]);

  const eligibleTherapists = useMemo(() => {
    const pool = selectedService ? selectedService.therapists : allTherapists;
    return pool.filter((therapist) => genderPreference === "ANY" || therapist.gender === genderPreference);
  }, [selectedService, allTherapists, genderPreference]);

  const journeyServices = useMemo(() => {
    if (journey === "PRACTITIONER_FIRST" && selectionMode === "SPECIFIC" && staffId) {
      return services.filter((service) => service.therapists.some((therapist) => therapist.id === staffId));
    }
    return services;
  }, [journey, selectionMode, staffId, services]);

  const contactErrors = useMemo(() => {
    if (prefilledClient) return {} as Record<string, string>;
    const result = guestContactSchema.safeParse(contact);
    if (result.success) return {} as Record<string, string>;
    const errors: Record<string, string> = {};
    for (const issue of result.error.issues) {
      const key = issue.path[0];
      if (typeof key === "string" && !errors[key]) errors[key] = issue.message;
    }
    return errors;
  }, [contact, prefilledClient]);

  const price = useMemo(() => {
    if (!selectedDuration) return null;
    try {
      return calculateBookingPrice(selectedDuration.priceCad, taxRates);
    } catch {
      return null;
    }
  }, [selectedDuration, taxRates]);

  function resetTimes() {
    setSlots([]);
    setSelectedStartsAt("");
    setAvailabilityMessage(null);
  }

  function resetJourney() {
    setServiceId("");
    setDurationId("");
    setStaffId("");
    setSelectionMode("ANY_AVAILABLE");
    setGenderPreference("ANY");
    resetTimes();
    setStep(0);
    setStepMessage(null);
  }

  function resetAfterBooking() {
    setJourney(initialJourney);
    setStarted(!(enableServiceFirst && enablePractitionerFirst));
    resetJourney();
    setDate(minDate);
    const { year, month } = parseDate(minDate);
    setViewMonth({ year, month });
    setContact(prefilledClient ?? { firstName: "", lastName: "", email: "", phone: "" });
    setTouched({});
    setBookingMessage(null);
    setCaptchaError(null);
  }

  function changeJourney() {
    setStarted(false);
  }

  function startJourney(next: Journey) {
    setJourney(next);
    resetJourney();
    setStarted(true);
  }

  function chooseService(service: WizardService) {
    setServiceId(service.id);
    setDurationId(service.durations[0]?.id ?? "");
    if (selectionMode === "SPECIFIC" && staffId) {
      const stillEligible = service.therapists.some((therapist) => therapist.id === staffId);
      if (!stillEligible) setStaffId("");
    }
    resetTimes();
    setStepMessage(null);
  }

  function chooseDuration(duration: WizardDuration) {
    setDurationId(duration.id);
    resetTimes();
  }

  function choosePreference(preference: GenderPreference) {
    setGenderPreference(preference);
    if (selectionMode === "SPECIFIC" && staffId) {
      const therapist = allTherapists.find((candidate) => candidate.id === staffId);
      if (therapist && preference !== "ANY" && therapist.gender !== preference) setStaffId("");
    }
    resetTimes();
  }

  function chooseMode(mode: SelectionMode) {
    setSelectionMode(mode);
    if (mode === "ANY_AVAILABLE") setStaffId("");
    resetTimes();
  }

  function loadSlots(dateValue: string) {
    setAvailabilityMessage(null);
    setSelectedStartsAt("");
    if (!serviceId || !durationId) {
      setAvailabilityMessage("Choose a service and duration first.");
      return;
    }
    startFinding(async () => {
      const result = await getAvailableSlotsAction({
        serviceId,
        durationId,
        date: dateValue,
        genderPreference,
        staffId: selectionMode === "SPECIFIC" ? staffId : null,
      });
      if (result.status !== "success") {
        setSlots([]);
        setAvailabilityMessage(result.message ?? "Availability is unavailable. Try again.");
        return;
      }
      setSlots(result.slots ?? []);
      setAvailabilityMessage(
        result.slots?.length ? null : "No available times for that date. Try another date or preference.",
      );
    });
  }

  function selectDate(dateValue: string) {
    setDate(dateValue);
    resetTimes();
    loadSlots(dateValue);
  }

  function validateContact() {
    if (prefilledClient) return true;
    const result = guestContactSchema.safeParse(contact);
    if (result.success) return true;
    setTouched({ firstName: true, lastName: true, email: true, phone: true });
    const first = result.error.issues[0]?.path[0];
    if (typeof first === "string") document.getElementById(`booking-${first}`)?.focus();
    return false;
  }

  function stepValid(key: StepKey) {
    if (key === "service") return Boolean(serviceId && durationId);
    if (key === "practitioner") {
      if (eligibleTherapists.length === 0) return false;
      return selectionMode === "ANY_AVAILABLE" || Boolean(staffId);
    }
    if (key === "datetime") return Boolean(selectedStartsAt);
    if (key === "details") {
      if (prefilledClient) return true;
      return guestContactSchema.safeParse(contact).success;
    }
    return Boolean(selectedStartsAt && serviceId && durationId);
  }

  function handleContinue() {
    setStepMessage(null);
    const key = steps[step];
    if (key === "details" && !validateContact()) {
      setStepMessage("Check your contact details.");
      return;
    }
    if (!stepValid(key)) {
      setStepMessage(validationHint(key));
      return;
    }
    const next = Math.min(step + 1, steps.length - 1);
    setStep(next);
    if (steps[next] === "datetime" && slots.length === 0) loadSlots(date);
  }

  function handleBack() {
    setStepMessage(null);
    setStep((current) => Math.max(current - 1, 0));
  }

  function submitBooking(form: HTMLFormElement) {
    if (isSubmitting) return;
    setBookingMessage(null);
    setCaptchaError(null);
    if (!selectedStartsAt) {
      setBookingMessage("Choose an available appointment time.");
      return;
    }
    if (!validateContact()) return;

    const formData = new FormData(form);
    formData.set("serviceId", serviceId);
    formData.set("durationId", durationId);
    formData.set("startsAt", selectedStartsAt);
    formData.set("therapistSelection", selectionMode);
    formData.set("staffId", selectionMode === "SPECIFIC" ? staffId : "");
    formData.set("genderPreference", genderPreference);
    if (!prefilledClient) {
      formData.set("firstName", contact.firstName);
      formData.set("lastName", contact.lastName);
      formData.set("email", contact.email);
      formData.set("phone", contact.phone);
    }

    startSubmitting(async () => {
      if (!prefilledClient) {
        let recaptchaToken = "";
        try {
          if (!recaptchaSiteKey || !window.grecaptcha) throw new Error("reCAPTCHA is not loaded");
          recaptchaToken = await new Promise<string>((resolve, reject) => {
            window.grecaptcha!.ready(() => {
              window.grecaptcha!.execute(recaptchaSiteKey, { action: "booking" }).then(resolve).catch(reject);
            });
          });
        } catch {
          setCaptchaError("Spam check failed to load. Refresh the page and try again.");
          return;
        }
        formData.set("recaptchaToken", recaptchaToken);
      }

      const result = await createPublicBookingAction(formData);
      if (result.status === "success" && result.confirmationToken) {
        resetAfterBooking();
        router.push(`/book/confirmation?token=${encodeURIComponent(result.confirmationToken)}`);
        return;
      }
      if (result.status === "success") {
        setBookingMessage(
          result.bookingNumber
            ? `Your appointment is confirmed. Booking number: ${result.bookingNumber}. A confirmation email is on its way.`
            : "Your appointment is confirmed. A confirmation email is on its way.",
        );
        return;
      }
      setBookingMessage(result.message ?? "We couldn't complete the booking. Please try again.");
    });
  }

  if (!started) {
    return (
      <BookingEntry
        defaultJourney={defaultJourney === "PRACTITIONER_FIRST" ? "PRACTITIONER_FIRST" : "SERVICE_FIRST"}
        onChoose={startJourney}
      />
    );
  }

  const isLastStep = step === steps.length - 1;
  const currentKey = steps[step];
  const showSummary = currentKey !== "review";

  return (
    <div
      className={
        showSummary
          ? "grid gap-6 lg:grid-cols-[minmax(0,1fr)_330px] lg:items-start"
          : "mx-auto grid w-full max-w-3xl gap-6"
      }
    >
      <div className="space-y-5">
        {enableServiceFirst && enablePractitionerFirst ? (
          <button
            type="button"
            onClick={changeJourney}
            className="text-xs font-semibold text-olive underline-offset-4 hover:underline"
          >
            ← Change booking method
          </button>
        ) : null}

        <ProgressIndicator steps={steps} current={step} valid={steps.map((key) => stepValid(key))} onSelect={setStep} />

        <form
          ref={formRef}
          onSubmit={(event) => {
            event.preventDefault();
            submitBooking(event.currentTarget);
          }}
          className="rounded-2xl border border-line bg-white p-5 sm:p-6"
        >
          <div className="mb-5 flex items-center justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-[0.16em] text-olive">Step {step + 1} of {steps.length}</p>
              <h2 className="font-display mt-1 text-xl font-semibold text-ink">{stepTitle(currentKey)}</h2>
            </div>
            <span className="hidden text-xs text-muted sm:block">{timezone}</span>
          </div>

          {currentKey === "service" ? (
            <ServiceStep
              services={journeyServices}
              selectedServiceId={serviceId}
              selectedDurationId={durationId}
              onChooseService={chooseService}
              onChooseDuration={chooseDuration}
            />
          ) : null}

          {currentKey === "practitioner" ? (
            <PractitionerStep
              preference={genderPreference}
              selectionMode={selectionMode}
              staffId={staffId}
              therapists={eligibleTherapists}
              serviceChosen={Boolean(serviceId && durationId)}
              onPreference={choosePreference}
              onMode={chooseMode}
              onStaff={(id) => {
                setStaffId(id);
                resetTimes();
              }}
            />
          ) : null}

          {currentKey === "datetime" ? (
            <DateTimeStep
              date={date}
              viewMonth={viewMonth}
              minDate={minDate}
              maxDate={maxDate}
              slots={slots}
              selectedStartsAt={selectedStartsAt}
              isFinding={isFinding}
              message={availabilityMessage}
              summaryLabel={selectedService ? `${selectedService.name} · ${selectedDuration?.durationMinutes ?? ""} min` : ""}
              therapistLabel={selectionMode === "ANY_AVAILABLE" ? "Any available therapist" : selectedTherapist?.displayName ?? "Selected therapist"}
              onMonthChange={setViewMonth}
              onSelectDate={selectDate}
              onSelectSlot={setSelectedStartsAt}
              onReload={() => loadSlots(date)}
            />
          ) : null}

          {currentKey === "details" ? (
            <DetailsStep
              prefilled={prefilledClient}
              contact={contact}
              touched={touched}
              errors={contactErrors}
              onChange={(field, value) => setContact((current) => ({ ...current, [field]: value }))}
              onBlur={(field) => setTouched((current) => ({ ...current, [field]: true }))}
            />
          ) : null}

          {currentKey === "review" ? (
            <ReviewStep
              service={selectedService}
              duration={selectedDuration}
              therapistLabel={selectionMode === "ANY_AVAILABLE" ? "Any available therapist" : selectedTherapist?.displayName ?? "Selected therapist"}
              date={date}
              timeLabel={slots.find((slot) => slot.startsAt === selectedStartsAt)?.timeLabel ?? ""}
              price={price}
              contact={prefilledClient ?? contact}
              notes={selectedService?.description ?? null}
            />
          ) : null}

          {stepMessage ? (
            <p role="alert" className="mt-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-800">
              {stepMessage}
            </p>
          ) : null}
          {availabilityMessage && currentKey !== "datetime" ? (
            <p role="status" className="mt-4 text-sm text-muted">{availabilityMessage}</p>
          ) : null}
          {captchaError ? <p role="alert" className="mt-4 text-sm text-red-700">{captchaError}</p> : null}
          {bookingMessage ? <p role="alert" className="mt-4 text-sm text-red-700">{bookingMessage}</p> : null}

          <div
            className={
              isLastStep
                ? "sticky bottom-0 z-20 -mx-5 mt-6 flex flex-col-reverse gap-3 rounded-b-2xl border-t border-line bg-white/95 px-5 pt-4 pb-4 shadow-[0_-10px_20px_-16px_rgba(0,0,0,0.25)] backdrop-blur sm:-mx-6 sm:flex-row sm:items-center sm:justify-between sm:px-6"
                : "mt-6 flex flex-col-reverse gap-3 border-t border-line pt-4 sm:flex-row sm:items-center sm:justify-between"
            }
          >
            <button
              type="button"
              onClick={handleBack}
              disabled={step === 0 || isSubmitting}
              className="inline-flex items-center justify-center gap-1.5 rounded-full border border-line px-5 py-2.5 text-sm font-semibold text-ink transition-colors hover:bg-cream disabled:cursor-not-allowed disabled:opacity-40"
            >
              <ChevronLeft className="h-4 w-4" aria-hidden />
              Back
            </button>
            {isLastStep ? (
              <button
                type="button"
                onClick={() => {
                  if (formRef.current) submitBooking(formRef.current);
                }}
                disabled={!bookingConfigured || isSubmitting || !selectedStartsAt}
                className="inline-flex items-center justify-center gap-2 rounded-full bg-olive px-6 py-3 text-sm font-semibold text-white transition-colors hover:bg-olive-dark disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isSubmitting ? <Loader2 className="h-4 w-4 animate-spin" aria-hidden /> : <Lock className="h-4 w-4" aria-hidden />}
                {isSubmitting ? "Confirming…" : "Confirm Appointment"}
              </button>
            ) : (
              <button
                type="button"
                onClick={handleContinue}
                className="inline-flex items-center justify-center gap-1.5 rounded-full bg-olive px-6 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-olive-dark"
              >
                Continue
                <ChevronRight className="h-4 w-4" aria-hidden />
              </button>
            )}
          </div>
        </form>
      </div>

      {showSummary ? (
        <BookingSummary
          service={selectedService}
          duration={selectedDuration}
          therapistLabel={selectionMode === "ANY_AVAILABLE" ? "Any available" : selectedTherapist?.displayName ?? "—"}
          date={date}
          timeLabel={slots.find((slot) => slot.startsAt === selectedStartsAt)?.timeLabel ?? null}
          price={price}
        />
      ) : null}
      {recaptchaSiteKey && !prefilledClient ? (
        <Script src={`https://www.google.com/recaptcha/api.js?render=${recaptchaSiteKey}`} strategy="afterInteractive" />
      ) : null}
    </div>
  );
}

function validationHint(key: StepKey) {
  if (key === "service") return "Choose a service and a duration to continue.";
  if (key === "practitioner") return "Choose any available therapist or select a specific therapist.";
  if (key === "datetime") return "Select an available time to continue.";
  if (key === "details") return "Enter your contact details to continue.";
  return "Complete the steps above to continue.";
}

function stepTitle(key: StepKey) {
  if (key === "service") return "Choose your service";
  if (key === "practitioner") return "Choose your practitioner";
  if (key === "datetime") return "Choose a date and time";
  if (key === "details") return "Your details";
  return "Review your appointment";
}

function BookingEntry({
  defaultJourney,
  onChoose,
}: {
  defaultJourney: Journey;
  onChoose: (journey: Journey) => void;
}) {
  const options: Array<{
    journey: Journey;
    icon: typeof Heart;
    title: string;
    description: string;
    action: string;
    primary: boolean;
  }> = [
    {
      journey: "SERVICE_FIRST",
      icon: Heart,
      title: "Choose a massage",
      description: "Start by selecting the treatment you need, then choose a practitioner.",
      action: "Book by Service",
      primary: defaultJourney === "SERVICE_FIRST",
    },
    {
      journey: "PRACTITIONER_FIRST",
      icon: User,
      title: "Choose a practitioner",
      description: "Already have a favourite therapist? Select them first and see their available services.",
      action: "Book by Practitioner",
      primary: defaultJourney === "PRACTITIONER_FIRST",
    },
  ];

  return (
    <section className="mx-auto max-w-3xl rounded-2xl border border-line bg-white p-5 sm:p-6">
      <h2 className="font-display text-lg font-semibold text-ink">How would you like to book?</h2>
      <div className="mt-4 space-y-3">
        {options.map((option) => {
          const Icon = option.icon;
          return (
            <div key={option.journey} className="rounded-xl border border-line p-5">
              <div className="flex items-center gap-2">
                <Icon className="h-5 w-5 text-olive" aria-hidden />
                <span className="text-base font-semibold text-ink">{option.title}</span>
                {option.primary ? (
                  <span className="rounded-full bg-sage px-2 py-0.5 text-[11px] font-semibold uppercase tracking-wide text-olive">
                    Default
                  </span>
                ) : null}
              </div>
              <p className="mt-2 text-sm text-muted">{option.description}</p>
              <button
                type="button"
                onClick={() => onChoose(option.journey)}
                className={`mt-4 w-full rounded-full px-5 py-2.5 text-sm font-semibold transition-colors ${
                  option.primary
                    ? "bg-olive text-white hover:bg-olive-dark"
                    : "border border-line text-ink hover:border-olive hover:bg-sage"
                }`}
              >
                {option.action}
              </button>
            </div>
          );
        })}
      </div>
    </section>
  );
}

function ProgressIndicator({
  steps,
  current,
  valid,
  onSelect,
}: {
  steps: StepKey[];
  current: number;
  valid: boolean[];
  onSelect: (index: number) => void;
}) {
  return (
    <ol className="flex items-center gap-1 overflow-x-auto pb-1 sm:gap-2">
      {steps.map((key, index) => {
        const completed = index < current && valid[index];
        const isCurrent = index === current;
        return (
          <li key={key} className="flex min-w-0 flex-1 items-center gap-1 sm:gap-2">
            <button
              type="button"
              onClick={() => onSelect(index)}
              disabled={index > current}
              aria-current={isCurrent ? "step" : undefined}
              className="flex min-w-0 items-center gap-1.5 disabled:cursor-default"
            >
              <span
                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-full text-xs font-bold ${
                  isCurrent
                    ? "bg-olive text-white"
                    : completed
                      ? "bg-green-600 text-white"
                      : "bg-stone-200 text-muted"
                }`}
              >
                {completed ? <Check className="h-4 w-4" aria-hidden /> : index + 1}
              </span>
              <span className={`hidden truncate text-xs font-medium sm:inline ${isCurrent ? "text-ink" : "text-muted"}`}>
                {stepLabels[key]}
              </span>
            </button>
            {index < steps.length - 1 ? <span className="h-px min-w-3 flex-1 bg-line" aria-hidden /> : null}
          </li>
        );
      })}
    </ol>
  );
}

function ServiceStep({
  services,
  selectedServiceId,
  selectedDurationId,
  onChooseService,
  onChooseDuration,
}: {
  services: WizardService[];
  selectedServiceId: string;
  selectedDurationId: string;
  onChooseService: (service: WizardService) => void;
  onChooseDuration: (duration: WizardDuration) => void;
}) {
  if (services.length === 0) {
    return <p className="text-sm text-muted">No services are available for this selection. Try another therapist or preference.</p>;
  }
  return (
    <div className="grid gap-3 sm:grid-cols-2">
      {services.map((service) => {
        const active = service.id === selectedServiceId;
        return (
          <div
            key={service.id}
            className={`rounded-xl border p-4 transition-colors ${active ? "border-olive bg-sage/40" : "border-line"}`}
          >
            <button type="button" onClick={() => onChooseService(service)} className="w-full text-left">
              <span className="flex items-start justify-between gap-3">
                <span>
                  <span className="block font-semibold text-ink">{service.name}</span>
                  <span className="mt-0.5 block text-xs text-muted">{service.categoryName ?? "Massage"}</span>
                </span>
                {active ? <CheckCircle2 className="h-5 w-5 shrink-0 text-olive" aria-hidden /> : null}
              </span>
              {service.description ? (
                <span className="mt-2 block text-sm leading-5 text-muted">{service.description}</span>
              ) : null}
            </button>
            {service.durations.length === 0 ? (
              <p className="mt-3 text-xs text-red-700">This service has no bookable durations yet.</p>
            ) : (
              <div className="mt-3 flex flex-wrap gap-2">
                {service.durations.map((duration) => {
                  const chosen = active && duration.id === selectedDurationId;
                  return (
                    <button
                      key={duration.id}
                      type="button"
                      onClick={() => {
                        if (!active) onChooseService(service);
                        onChooseDuration(duration);
                      }}
                      aria-pressed={chosen}
                      className={`rounded-full border px-3 py-1.5 text-sm font-semibold transition-colors ${
                        chosen ? "border-olive bg-olive text-white" : "border-line text-ink hover:border-olive"
                      }`}
                    >
                      {duration.durationMinutes} min · {money(duration.priceCad)}
                    </button>
                  );
                })}
              </div>
            )}
          </div>
        );
      })}
    </div>
  );
}

function PractitionerStep({
  preference,
  selectionMode,
  staffId,
  therapists,
  serviceChosen,
  onPreference,
  onMode,
  onStaff,
}: {
  preference: GenderPreference;
  selectionMode: SelectionMode;
  staffId: string;
  therapists: WizardTherapist[];
  serviceChosen: boolean;
  onPreference: (preference: GenderPreference) => void;
  onMode: (mode: SelectionMode) => void;
  onStaff: (id: string) => void;
}) {
  return (
    <div className="space-y-4">
      <div>
        <p className="text-sm font-medium text-ink">Do you have a practitioner preference?</p>
        <div className="mt-2 flex gap-2">
          {genderOptions.map((option) => (
            <button
              key={option.value}
              type="button"
              onClick={() => onPreference(option.value)}
              aria-pressed={preference === option.value}
              className={`rounded-full border px-4 py-2 text-sm font-semibold transition-colors ${
                preference === option.value ? "border-olive bg-sage text-olive" : "border-line text-ink hover:border-olive"
              }`}
            >
              {option.label}
            </button>
          ))}
        </div>
        <p className="mt-2 text-xs text-muted">
          {serviceChosen
            ? "Only therapists offering the selected service and matching the preference are shown."
            : "Your therapist choice will also filter which services are available."}
        </p>
      </div>

      <div className="space-y-2">
        <label
          className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors ${
            selectionMode === "ANY_AVAILABLE" ? "border-olive bg-sage/40" : "border-line hover:border-olive/50"
          }`}
        >
          <input
            type="radio"
            name="practitionerMode"
            checked={selectionMode === "ANY_AVAILABLE"}
            onChange={() => onMode("ANY_AVAILABLE")}
            className="mt-1 h-4 w-4 accent-olive"
          />
          <span>
            <span className="block font-semibold text-ink">Any available practitioner</span>
            <span className="mt-0.5 block text-sm text-muted">We assign the earliest available suitable therapist.</span>
          </span>
        </label>

        <label
          className={`flex cursor-pointer items-start gap-3 rounded-xl border p-4 transition-colors ${
            selectionMode === "SPECIFIC" ? "border-olive bg-sage/40" : "border-line hover:border-olive/50"
          }`}
        >
          <input
            type="radio"
            name="practitionerMode"
            checked={selectionMode === "SPECIFIC"}
            onChange={() => onMode("SPECIFIC")}
            className="mt-1 h-4 w-4 accent-olive"
          />
          <span>
            <span className="block font-semibold text-ink">Choose a specific practitioner</span>
            <span className="mt-0.5 block text-sm text-muted">Pick a therapist, then choose a time.</span>
          </span>
        </label>
      </div>

      {selectionMode === "SPECIFIC" ? (
        therapists.length === 0 ? (
          <p className="rounded-xl border border-line bg-cream px-4 py-3 text-sm text-muted">
            No therapists match this selection. Try a different preference.
          </p>
        ) : (
          <div className="space-y-2">
            {therapists.map((therapist) => {
              const active = staffId === therapist.id;
              return (
                <button
                  key={therapist.id}
                  type="button"
                  onClick={() => onStaff(therapist.id)}
                  aria-pressed={active}
                  className={`flex w-full items-center gap-3 rounded-xl border p-4 text-left transition-colors ${
                    active ? "border-olive bg-sage/40" : "border-line hover:border-olive/50"
                  }`}
                >
                  <Avatar url={therapist.avatarUrl} name={therapist.displayName} size={44} />
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold text-ink">{therapist.displayName}</span>
                    <span className="mt-0.5 block text-xs text-muted">
                      {therapist.gender === "MALE" ? "Male therapist" : therapist.gender === "FEMALE" ? "Female therapist" : "Therapist"}
                    </span>
                  </span>
                  {active ? <Check className="h-5 w-5 shrink-0 text-olive" aria-hidden /> : null}
                </button>
              );
            })}
          </div>
        )
      ) : null}
    </div>
  );
}

function DateTimeStep({
  date,
  viewMonth,
  minDate,
  maxDate,
  slots,
  selectedStartsAt,
  isFinding,
  message,
  summaryLabel,
  therapistLabel,
  onMonthChange,
  onSelectDate,
  onSelectSlot,
  onReload,
}: {
  date: string;
  viewMonth: { year: number; month: number };
  minDate: string;
  maxDate: string;
  slots: AvailableSlot[];
  selectedStartsAt: string;
  isFinding: boolean;
  message: string | null;
  summaryLabel: string;
  therapistLabel: string;
  onMonthChange: (month: { year: number; month: number }) => void;
  onSelectDate: (date: string) => void;
  onSelectSlot: (startsAt: string) => void;
  onReload: () => void;
}) {
  return (
    <div className="space-y-4">
      <p className="text-sm text-muted">{summaryLabel} · {therapistLabel}</p>
      <div className="grid gap-5 sm:grid-cols-[minmax(0,5fr)_minmax(0,6fr)]">
        <Calendar
          month={viewMonth}
          selectedDate={date}
          minDate={minDate}
          maxDate={maxDate}
          onMonthChange={onMonthChange}
          onSelectDate={onSelectDate}
        />
        <div>
          <div className="flex items-center justify-between gap-2">
            <p className="text-sm font-semibold text-ink">{formatLongDate(date)}</p>
            <button
              type="button"
              onClick={onReload}
              disabled={isFinding}
              className="rounded-full border border-olive px-3 py-1.5 text-xs font-semibold text-olive transition-colors hover:bg-sage disabled:opacity-50"
            >
              {isFinding ? "Checking…" : "Refresh"}
            </button>
          </div>
          <p className="mt-1 text-xs text-muted">Available times</p>
          {isFinding ? (
            <div role="status" aria-live="polite">
              <span className="sr-only">Finding available times…</span>
              <div aria-hidden className="mt-3 grid grid-cols-2 gap-2">
                {Array.from({ length: 8 }, (_, index) => (
                  <div key={index} className="h-11 animate-pulse rounded-xl bg-stone-200/80" />
                ))}
              </div>
            </div>
          ) : slots.length === 0 ? (
            <p className="mt-4 rounded-xl border border-line bg-cream px-4 py-3 text-sm text-muted">
              {message ?? "Select a date to see available times."}
            </p>
          ) : (
            <div className="mt-3 max-h-[22rem] overflow-y-auto pr-1 sm:max-h-[26rem]">
              <div className="grid grid-cols-2 gap-2">
                {slots.map((slot) => {
                  const chosen = slot.startsAt === selectedStartsAt;
                  return (
                    <button
                      key={slot.startsAt}
                      type="button"
                      onClick={() => onSelectSlot(slot.startsAt)}
                      aria-pressed={chosen}
                      className={`min-h-11 rounded-xl border px-3 py-2.5 text-center text-sm font-semibold transition-colors ${
                        chosen ? "border-olive bg-olive text-white" : "border-line text-ink hover:border-olive"
                      }`}
                    >
                      {slot.timeLabel}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
          {message && slots.length > 0 ? <p role="status" className="mt-2 text-sm text-muted">{message}</p> : null}
        </div>
      </div>
      {slots.length > 0 && !selectedStartsAt ? (
        <p className="text-sm text-muted">Select a time above to continue.</p>
      ) : null}
    </div>
  );
}

function Calendar({
  month,
  selectedDate,
  minDate,
  maxDate,
  onMonthChange,
  onSelectDate,
}: {
  month: { year: number; month: number };
  selectedDate: string;
  minDate: string;
  maxDate: string;
  onMonthChange: (month: { year: number; month: number }) => void;
  onSelectDate: (date: string) => void;
}) {
  const firstWeekday = (new Date(Date.UTC(month.year, month.month - 1, 1)).getUTCDay() + 6) % 7;
  const totalDays = new Date(Date.UTC(month.year, month.month, 0)).getUTCDate();
  const monthLabel = new Intl.DateTimeFormat("en-CA", { month: "long", year: "numeric", timeZone: "UTC" }).format(
    new Date(Date.UTC(month.year, month.month - 1, 1)),
  );
  const prevDisabled = `${month.year}-${String(month.month).padStart(2, "0")}` <= minDate.slice(0, 7);
  const maxMonth = maxDate.slice(0, 7);
  const nextDisabled = `${month.year}-${String(month.month).padStart(2, "0")}` >= maxMonth;

  function shift(delta: number) {
    const next = new Date(Date.UTC(month.year, month.month - 1 + delta, 1));
    onMonthChange({ year: next.getUTCFullYear(), month: next.getUTCMonth() + 1 });
  }

  const cells: Array<{ day: number } | null> = [
    ...Array.from({ length: firstWeekday }, () => null),
    ...Array.from({ length: totalDays }, (_, index) => ({ day: index + 1 })),
  ];

  return (
    <div className="rounded-xl border border-line p-3">
      <div className="flex items-center justify-between">
        <button
          type="button"
          onClick={() => shift(-1)}
          disabled={prevDisabled}
          aria-label="Previous month"
          className="rounded-lg p-1.5 text-muted transition-colors hover:bg-sage disabled:opacity-30"
        >
          <ChevronLeft className="h-4 w-4" aria-hidden />
        </button>
        <p className="text-sm font-semibold text-ink">{monthLabel}</p>
        <button
          type="button"
          onClick={() => shift(1)}
          disabled={nextDisabled}
          aria-label="Next month"
          className="rounded-lg p-1.5 text-muted transition-colors hover:bg-sage disabled:opacity-30"
        >
          <ChevronRight className="h-4 w-4" aria-hidden />
        </button>
      </div>
      <div className="mt-2 grid grid-cols-7 gap-1 text-center text-[11px] font-semibold uppercase text-muted">
        {["M", "T", "W", "T", "F", "S", "S"].map((label, index) => (
          <span key={`${label}-${index}`}>{label}</span>
        ))}
      </div>
      <div className="mt-1 grid grid-cols-7 gap-1">
        {cells.map((cell, index) => {
          if (!cell) return <span key={`empty-${index}`} />;
          const value = `${month.year}-${String(month.month).padStart(2, "0")}-${String(cell.day).padStart(2, "0")}`;
          const disabled = value < minDate || value > maxDate;
          const selected = value === selectedDate;
          return (
            <button
              key={value}
              type="button"
              onClick={() => onSelectDate(value)}
              disabled={disabled}
              aria-pressed={selected}
              className={`flex h-9 items-center justify-center rounded-lg text-sm transition-colors ${
                selected
                  ? "bg-olive font-semibold text-white"
                  : disabled
                    ? "cursor-not-allowed text-stone-300"
                    : "text-ink hover:bg-sage"
              }`}
            >
              {cell.day}
            </button>
          );
        })}
      </div>
    </div>
  );
}

function DetailsStep({
  prefilled,
  contact,
  touched,
  errors,
  onChange,
  onBlur,
}: {
  prefilled: ContactValues | null;
  contact: ContactValues;
  touched: Partial<Record<ContactField, boolean>>;
  errors: Record<string, string>;
  onChange: (field: ContactField, value: string) => void;
  onBlur: (field: ContactField) => void;
}) {
  if (prefilled) {
    return (
      <div className="grid gap-3 rounded-xl bg-sage/40 p-4 text-sm sm:grid-cols-2">
        <p><span className="font-medium text-ink">Name:</span> <span className="text-muted">{prefilled.firstName} {prefilled.lastName}</span></p>
        <p><span className="font-medium text-ink">Email:</span> <span className="text-muted">{prefilled.email}</span></p>
        <p><span className="font-medium text-ink">Phone:</span> <span className="text-muted">{prefilled.phone || "Not provided"}</span></p>
        <Link href="/my-profile" className="font-medium text-olive underline-offset-4 hover:underline">Edit my details</Link>
      </div>
    );
  }
  return (
    <div>
      <div className="grid gap-4 sm:grid-cols-2">
        <GuestField field="firstName" label="First name" autoComplete="given-name" values={contact} touched={touched} errors={errors} onChange={onChange} onBlur={() => onBlur("firstName")} />
        <GuestField field="lastName" label="Last name" autoComplete="family-name" values={contact} touched={touched} errors={errors} onChange={onChange} onBlur={() => onBlur("lastName")} />
        <GuestField field="email" label="Email" type="email" autoComplete="email" values={contact} touched={touched} errors={errors} onChange={onChange} onBlur={() => onBlur("email")} />
        <GuestField field="phone" label="Phone" type="tel" autoComplete="tel" values={contact} touched={touched} errors={errors} onChange={onChange} onBlur={() => onBlur("phone")} />
      </div>
      <p className="mt-3 text-xs text-muted">
        No account is required. We send your confirmation and, if you have no account, a separate invitation to create one.
      </p>
    </div>
  );
}

function GuestField({
  field,
  label,
  type = "text",
  autoComplete,
  values,
  touched,
  errors,
  onChange,
  onBlur,
}: {
  field: ContactField;
  label: string;
  type?: string;
  autoComplete: string;
  values: ContactValues;
  touched: Partial<Record<ContactField, boolean>>;
  errors: Record<string, string>;
  onChange: (field: ContactField, value: string) => void;
  onBlur: () => void;
}) {
  const error = touched[field] ? errors[field] : undefined;
  const id = `booking-${field}`;
  return (
    <div>
      <label htmlFor={id} className={labelClass}>{label}</label>
      <input
        id={id}
        type={type}
        inputMode={field === "phone" ? "tel" : field === "email" ? "email" : undefined}
        autoComplete={autoComplete}
        value={values[field]}
        onChange={(event) => onChange(field, event.target.value)}
        onBlur={onBlur}
        aria-invalid={Boolean(error) || undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className={error ? inputErrorClass : inputClass}
      />
      {error ? <p id={`${id}-error`} role="alert" className="mt-1.5 text-sm text-red-700">{error}</p> : null}
    </div>
  );
}

function ReviewStep({
  service,
  duration,
  therapistLabel,
  date,
  timeLabel,
  price,
  contact,
  notes,
}: {
  service: WizardService | null;
  duration: WizardDuration | null;
  therapistLabel: string;
  date: string;
  timeLabel: string;
  price: ReturnType<typeof calculateBookingPrice> | null;
  contact: ContactValues;
  notes: string | null;
}) {
  return (
    <div className="space-y-4">
      <dl className="divide-y divide-line text-sm">
        <Row label="Service" value={service?.name ?? "—"} />
        <Row label="Duration" value={duration ? `${duration.durationMinutes} minutes` : "—"} />
        <Row label="Practitioner" value={therapistLabel} />
        <Row label="Date" value={date ? formatLongDate(date) : "—"} />
        <Row label="Time" value={timeLabel || "—"} />
        <Row label="Name" value={`${contact.firstName} ${contact.lastName}`.trim() || "—"} />
        <Row label="Email" value={contact.email || "—"} />
        <Row label="Phone" value={contact.phone || "—"} />
      </dl>

      {price ? (
        <div className="rounded-xl border border-line p-4">
          <p className="text-sm font-semibold text-ink">Price breakdown</p>
          <dl className="mt-2 space-y-1 text-sm">
            <div className="flex justify-between"><dt className="text-muted">Subtotal</dt><dd>{money(price.subtotalCad)}</dd></div>
            {price.taxes.map((tax) => (
              <div key={tax.name} className="flex justify-between"><dt className="text-muted">{tax.name}</dt><dd>{money(tax.amountCad)}</dd></div>
            ))}
            <div className="flex justify-between border-t border-line pt-2 text-base font-semibold text-ink">
              <dt>Total</dt><dd className="text-olive">{money(price.totalCad)}</dd>
            </div>
          </dl>
        </div>
      ) : null}

      {notes ? <p className="text-xs text-muted">{notes}</p> : null}

      <div className="rounded-xl bg-sage/60 px-4 py-3 text-sm text-ink">
        No online payment is required. Payment will be collected at the clinic after your appointment.
      </div>
      <p className="text-xs text-muted">
        By confirming you agree to the clinic cancellation policy. You can cancel through the link in your confirmation email before the cutoff.
      </p>
    </div>
  );
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-4 py-2.5">
      <dt className="text-muted">{label}</dt>
      <dd className="text-right font-medium text-ink">{value}</dd>
    </div>
  );
}

function BookingSummary({
  service,
  duration,
  therapistLabel,
  date,
  timeLabel,
  price,
}: {
  service: WizardService | null;
  duration: WizardDuration | null;
  therapistLabel: string;
  date: string;
  timeLabel: string | null;
  price: ReturnType<typeof calculateBookingPrice> | null;
}) {
  const rows = (
    <dl className="mt-3 space-y-2 text-sm">
      <div className="flex justify-between gap-3"><dt className="text-muted">Service</dt><dd className="text-right font-medium text-ink">{service?.name ?? "—"}</dd></div>
      <div className="flex justify-between gap-3"><dt className="text-muted">Duration</dt><dd className="text-right text-ink">{duration ? `${duration.durationMinutes} min` : "—"}</dd></div>
      <div className="flex justify-between gap-3"><dt className="text-muted">Practitioner</dt><dd className="text-right text-ink">{therapistLabel}</dd></div>
      <div className="flex justify-between gap-3"><dt className="text-muted">Date</dt><dd className="text-right text-ink">{date ? formatLongDate(date) : "—"}</dd></div>
      <div className="flex justify-between gap-3"><dt className="text-muted">Time</dt><dd className="text-right text-ink">{timeLabel ?? "—"}</dd></div>
      {price ? (
        <>
          <div className="flex justify-between gap-3 border-t border-line pt-2"><dt className="text-muted">Subtotal</dt><dd className="text-ink">{money(price.subtotalCad)}</dd></div>
          {price.taxes.map((tax) => (
            <div key={tax.name} className="flex justify-between gap-3"><dt className="text-muted">{tax.name}</dt><dd className="text-ink">{money(tax.amountCad)}</dd></div>
          ))}
          <div className="flex justify-between gap-3 border-t border-line pt-2 text-base font-semibold"><dt>Total</dt><dd className="text-olive">{money(price.totalCad)}</dd></div>
        </>
      ) : null}
    </dl>
  );

  return (
    <aside className="rounded-2xl border border-line bg-white p-5">
      <div className="flex items-center gap-2 text-ink">
        <CalendarDays className="h-4 w-4 text-olive" aria-hidden />
        <h2 className="font-display text-base font-semibold">Appointment summary</h2>
      </div>
      <div className="mt-2 hidden lg:block">{rows}</div>
      <details className="lg:hidden">
        <summary className="cursor-pointer text-sm font-medium text-olive">Show details</summary>
        {rows}
      </details>
    </aside>
  );
}
