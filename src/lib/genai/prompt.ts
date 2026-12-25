/**
 * Builds the provider prompt. The advertiser's description is cleaned (no e-mails, links, phone
 * numbers or markup) and quoted as a labelled detail, so it cannot replace the fixed instructions.
 * The fixed part keeps legal risk low: no invented text, prices, discounts, health or result claims,
 * and the uploaded product is kept as it is (changing it could mislead consumers).
 */
export function cleanDescription(raw: string, max = 600): string {
  return [
    ...raw
      .normalize("NFC")
      .replace(/\S+@\S+/g, " ")
      .replace(/https?:\/\/\S+|www\.\S+/gi, " ")
      .replace(/(\+?\d[\d\s().-]{7,}\d)/g, " ")
      .replace(/[^\p{L}\p{N} ,.;:!?%&'()-]/gu, " ")
      .replace(/\s+/g, " ")
      .trim(),
  ]
    .slice(0, max)
    .join("")
    .trim();
}

const NO_ADDITIONS = "Do not add any text, letters, logos, prices, discount badges, before/after comparisons, medical or health symbols, or claims of results.";
const RULES = `${NO_ADDITIONS} No real or famous people, no children, no national flags or official emblems.`;

export type RefRole = "urun" | "kisi" | "stil" | "sahne";
/** What the user sees next to a reference photo. */
export const REF_ROLES: { id: RefRole; label: string; hint: string }[] = [
  { id: "urun", label: "Ürün", hint: "Ürün olduğu gibi korunur." },
  { id: "kisi", label: "Kişi", hint: "Reklamda yer almayı kabul etmiş yetişkin bir kişi." },
  { id: "stil", label: "Stil", hint: "Işık, renk ve hava örnek alınır; içindeki nesneler alınmaz." },
  { id: "sahne", label: "Sahne", hint: "Mekân ya da arka plan olarak kullanılır." },
];

const REF_TEXT: Record<Exclude<RefRole, "urun">, string> = {
  kisi: "an adult who agreed to appear in this advertisement: show this person with the same face, body, age and skin tone; do not beautify, slim or change them, and dress them in modest everyday clothes",
  stil: "a style reference: copy only its light, colours and mood, never its objects, people or text",
  sahne: "the location: build the scene in this place",
};

/** Tells the model what each attached image is for. Images are numbered in the order they are sent. */
function refLines(roles: RefRole[]): string[] {
  if (roles.length === 1 && roles[0] === "urun")
    return ["Use the attached product photo: keep the product exactly as it is (same shape, colour, label and contents); only build the scene around it."];
  return roles.map((r, i) =>
    r === "urun"
      ? `Attached image ${i + 1} is the product: keep the product exactly as it is (same shape, colour, label and contents).`
      : `Attached image ${i + 1} is ${REF_TEXT[r]}.`,
  );
}

export function imagePrompt(description: string, roles: RefRole[], variant: number): string {
  const d = cleanDescription(description);
  return [
    "Create a professional social media advertising image.",
    ...refLines(roles),
    `Scene requested by the advertiser: "${d}".`,
    roles.includes("kisi") ? `${NO_ADDITIONS} Apart from the attached person, no real or famous people. No children, no national flags or official emblems.` : RULES,
    variant > 0 ? `Variation ${variant + 1}: use a different composition and camera angle.` : "",
  ]
    .filter(Boolean)
    .join(" ");
}

export function videoPrompt(description: string, hasStart: boolean, seconds = 4): string {
  const d = cleanDescription(description);
  return [
    `Create a short, smooth advertising video for social media, ${seconds} seconds long.`,
    hasStart ? "Start from the attached image and keep the product in it exactly as it is (same shape, colour, label and contents)." : "",
    `Scene requested by the advertiser: "${d}".`,
    RULES,
    "Soft background music only, no voice-over, no spoken claims.",
  ]
    .filter(Boolean)
    .join(" ");
}

/** The pixels outside the mask are restored from the photo afterwards; this keeps the seam natural. */
export function editPrompt(instruction: string): string {
  return [
    "Edit the photo in attached image 1. Attached image 2 is a mask of the same size: only the white area may change; everything that is black in the mask must stay exactly the same, in the same position.",
    `Change requested by the advertiser for the white area: "${cleanDescription(instruction, 400)}".`,
    "Match the light, perspective, grain and colours around the area. Return the whole photo with the same framing.",
    "If a product is visible, do not change what it is, its label or its contents, and do not make it look better than it is.",
    RULES,
  ].join(" ");
}

export function expandPrompt(instruction: string): string {
  const d = cleanDescription(instruction, 400);
  return [
    "Extend the photo in attached image 1 to the full canvas. Attached image 2 is a mask of the same size: the black area is the original photo and must stay exactly the same, in the same position; the white area is empty and has to be filled.",
    "Continue the background, light, shadows and perspective naturally. Do not repeat the product, and do not add new products or people.",
    d ? `Wish of the advertiser for the new area: "${d}".` : "",
    RULES,
  ]
    .filter(Boolean)
    .join(" ");
}
