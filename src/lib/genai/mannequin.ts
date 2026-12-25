/**
 * "Mankende göster" (P14.2): a garment photo shown on an AI-made adult model. Everything about the
 * model comes from the lists below; there is no free text, so nothing can ask for a real person.
 */
export const MODEL_LOOKS = [
  { id: "kadin", label: "Kadın", prompt: "woman" },
  { id: "erkek", label: "Erkek", prompt: "man" },
] as const;
export const MODEL_AGES = [
  { id: "25-34", label: "25–34", prompt: "between 25 and 34 years old" },
  { id: "35-44", label: "35–44", prompt: "between 35 and 44 years old" },
  { id: "45-54", label: "45–54", prompt: "between 45 and 54 years old" },
  { id: "55-ustu", label: "55 ve üzeri", prompt: "over 55 years old" },
] as const;
export const MODEL_BODIES = [
  { id: "ince", label: "İnce", prompt: "slim build" },
  { id: "orta", label: "Orta", prompt: "average build" },
  { id: "dolgun", label: "Büyük beden", prompt: "plus-size build" },
] as const;
export const MODEL_POSES = [
  { id: "ayakta", label: "Ayakta, önden", prompt: "standing upright facing the camera, arms relaxed, full garment visible" },
  { id: "yuruyus", label: "Yürürken", prompt: "walking naturally towards the camera, full garment visible" },
  { id: "yan", label: "Hafif yandan", prompt: "standing at a three-quarter angle, full garment visible" },
  { id: "oturan", label: "Otururken", prompt: "sitting upright on a simple stool, garment clearly visible" },
] as const;
export const MODEL_SCENES = [
  { id: "studyo", label: "Beyaz stüdyo", prompt: "seamless white studio backdrop with soft even light" },
  { id: "sokak", label: "Şehir sokağı", prompt: "quiet city street in soft daylight, blurred background without signs" },
  { id: "ev", label: "Aydınlık ev", prompt: "bright, tidy living room with natural window light" },
  { id: "doga", label: "Doğa", prompt: "open park with soft morning light, blurred greenery" },
] as const;

type Id<T extends readonly { id: string }[]> = T[number]["id"];
export interface MannequinOptions {
  look: Id<typeof MODEL_LOOKS>;
  age: Id<typeof MODEL_AGES>;
  body: Id<typeof MODEL_BODIES>;
  pose: Id<typeof MODEL_POSES>;
  scene: Id<typeof MODEL_SCENES>;
}
const ids = <T extends readonly { id: string }[]>(list: T) => list.map((x) => x.id) as [Id<T>, ...Id<T>[]];
export const MANNEQUIN_IDS = { look: ids(MODEL_LOOKS), age: ids(MODEL_AGES), body: ids(MODEL_BODIES), pose: ids(MODEL_POSES), scene: ids(MODEL_SCENES) };

export const MANNEQUIN_RULE_ID = "TR-RY-YZ-KARAKTER";
export const MANNEQUIN_NOTICE = "Yapay zekâ ile üretilmiş manken";

export function mannequinPrompt(o: MannequinOptions, variant: number): string {
  const pick = (list: readonly { id: string; prompt: string }[], id: string) => list.find((x) => x.id === id)!.prompt;
  return [
    "Create a realistic fashion catalogue photo of the garment in the attached photo, worn by a model.",
    "Keep the garment exactly as it is: same colour, pattern, fabric, cut, length, buttons, seams, prints and label. Do not add, remove or restyle any part of it, and do not improve its fit.",
    `The model is a fictional adult ${pick(MODEL_LOOKS, o.look)}, ${pick(MODEL_AGES, o.age)}, ${pick(MODEL_BODIES, o.body)}, ${pick(MODEL_POSES, o.pose)}.`,
    `Scene: ${pick(MODEL_SCENES, o.scene)}.`,
    "The model must not resemble any real, famous or identifiable person. Never show a child or a teenager. If the attached photo contains a person, do not copy their face or body.",
    "Neutral catalogue pose and expression, no nudity, nothing suggestive. If the item is underwear, swimwear or children's clothing, or is not a garment, do not create an image.",
    "Do not add any text, logos, prices, badges, flags or emblems that are not on the garment itself.",
    variant > 0 ? `Variation ${variant + 1}: a different fictional model and camera distance.` : "",
  ]
    .filter(Boolean)
    .join(" ");
}
