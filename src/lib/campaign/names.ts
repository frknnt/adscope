import { CREATIVE_SIZES, type CreativeSizeId } from "@/lib/creative/sizes";

/** Name of a creative inside the campaign package. */
export const packageImageName = (n: number, size: CreativeSizeId) => `gorseller/metin-${n}-${CREATIVE_SIZES[size].w}x${CREATIVE_SIZES[size].h}.png`;
