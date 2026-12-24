import { NEET_API_URL } from "@/api/neetApiBase";

export interface CollegeSearchResult {
  id: number;
  college_name: string;
  university_name?: string;
  state?: string | null;
  district?: string | null;
  college_type?: string | null;
  university_type?: string | null;
}

/** Colleges across India matching a typed name (3 letters or more). */
export async function searchColleges(query: string): Promise<CollegeSearchResult[]> {
  const q = query.trim();
  if (q.length < 3) return [];
  const response = await fetch(`${NEET_API_URL}/api/v1/college-search?q=${encodeURIComponent(q)}&limit=20`);
  if (!response.ok) throw new Error("Failed to search colleges");
  const data = await response.json();
  return Array.isArray(data.results) ? data.results : [];
}
