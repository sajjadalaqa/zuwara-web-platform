import "server-only";
import { consultantCategories, discovery, doctorView, type V2Doctor } from "./discovery";
import type { ZuwaraHomeData } from "./types";
import { ZuwaraV2Error } from "./v2";
export async function getFeaturedDoctors() {
  try {
    const doctors = await discovery<V2Doctor[]>("/consultants?per_page=6");
    if (!Array.isArray(doctors.data)) throw new Error("Invalid consultant list.");
    return doctors.data.map(doctorView);
  } catch (error) {
    if (error instanceof ZuwaraV2Error || error instanceof TypeError) return null;
    throw error;
  }
}

export async function getZuwaraHomeData(): Promise<ZuwaraHomeData> {
  const [categories, doctors] = await Promise.all([
    consultantCategories().catch(() => []),
    getFeaturedDoctors(),
  ]);
  return { categories, doctors: doctors ?? [], available: doctors !== null };
}
