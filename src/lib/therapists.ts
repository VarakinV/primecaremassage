export type Therapist = {
  name: string;
  role: string;
  initials: string;
  bio: string;
  isPlaceholder: true;
};

export const therapists: Therapist[] = [
  {
    name: "Therapist Name",
    role: "Registered Massage Therapist",
    initials: "P",
    bio: "Male therapist profile. Add a short bio describing training, techniques, and the treatments he focuses on.",
    isPlaceholder: true,
  },
  {
    name: "Therapist Name",
    role: "Registered Massage Therapist",
    initials: "C",
    bio: "Female therapist profile. Add a short bio describing training, techniques, and the treatments she focuses on.",
    isPlaceholder: true,
  },
];

export const leadTherapist = therapists[0];
