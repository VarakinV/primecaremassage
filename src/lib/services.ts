import type { LucideIcon } from "lucide-react";
import { Baby, Droplets, Flame, Hand, HeartPulse, Waves } from "lucide-react";

export type SessionLength = "60" | "90";

export type ServicePrices = Record<SessionLength, string | null>;

export const sessionLengths: { key: SessionLength; label: string; short: string }[] = [
  { key: "60", label: "60 minutes", short: "60 min" },
  { key: "90", label: "90 minutes", short: "90 min" },
];

export type Service = {
  slug: string;
  name: string;
  icon: LucideIcon;
  summary: string;
  detail: string;
  image: string;
  prices: ServicePrices;
} & (
  | { imageAlt: string; imageIsPlaceholder?: false }
  | { imageAlt?: never; imageIsPlaceholder: true }
);

export const services: Service[] = [
  {
    slug: "therapeutic-massage",
    name: "Therapeutic Massage",
    prices: { "60": null, "90": null },
    icon: HeartPulse,
    summary:
      "Goal-focused bodywork that eases tension, improves mobility, and supports recovery from everyday strain.",
    detail:
      "Your therapist blends techniques to match your goals and comfort level, whether that is working out a stubborn knot or keeping your body moving freely.",
    image: "/images/service-image-1-elite.jpg",
    imageAlt: "Certified massage therapists working with clients in a calm treatment room",
  },
  {
    slug: "advanced-manual-lymph-drainage",
    name: "Advanced Manual Lymph Drainage",
    prices: { "60": null, "90": null },
    icon: Droplets,
    summary:
      "Gentle, rhythmic strokes that support the lymphatic system and encourage healthy fluid movement.",
    detail:
      "A light, precise technique that can help reduce swelling and support recovery, while leaving you feeling calm and rested.",
    image: "/images/service-lymph-drainage.jpg",
    imageIsPlaceholder: true,
  },
  {
    slug: "cupping-massage",
    name: "Cupping Massage",
    prices: { "60": null, "90": null },
    icon: Waves,
    summary:
      "Suction cups lift and decompress soft tissue to relieve deep tension and support circulation.",
    detail:
      "Paired with massage, cupping can release hard-to-reach tension in the back and shoulders and leave you feeling decompressed.",
    image: "/images/service-cupping.jpg",
    imageIsPlaceholder: true,
  },
  {
    slug: "deep-tissue-massage",
    name: "Deep Tissue Massage",
    prices: { "60": null, "90": null },
    icon: Hand,
    summary:
      "Firmer pressure and slow, deliberate strokes work into deeper layers of muscle and connective tissue.",
    detail:
      "Best for tight, overworked muscles, deep tissue focuses on specific areas at a pressure that still feels right for you.",
    image: "/images/service-image-3-elite.jpg",
    imageAlt: "Therapist applying steady, focused pressure during a massage",
  },
  {
    slug: "hot-stone-massage",
    name: "Hot Stone Massage",
    prices: { "60": null, "90": null },
    icon: Flame,
    summary:
      "Smooth heated stones warm the muscles, release tension, and help the mind and body unwind.",
    detail:
      "The gentle heat helps muscles relax so your therapist can work effectively while you enjoy a deeply soothing session.",
    image: "/images/service-hot-stone.jpg",
    imageIsPlaceholder: true,
  },
  {
    slug: "prenatal-massage",
    name: "Prenatal Massage",
    prices: { "60": null, "90": null },
    icon: Baby,
    summary:
      "Comfortable, supportive massage adapted to the changing needs of pregnancy.",
    detail:
      "Positioning, pressure, and technique are tailored so expectant mothers can relieve back, hip, and leg tension comfortably.",
    image: "/images/service-prenatal.jpg",
    imageIsPlaceholder: true,
  },
];

export const featuredServices = services;
