// Everyone who has paid, for the wall at the bottom of the home page: every name a payment was credited as, whatever it
// backed (a problem, a guest day or 40 for 40 itself) and whether or not its problem got built. A name is whatever the
// sponsor typed, pen names included, so one person can show under two names. Anonymous payments are only counted, one
// per email, and no email ever leaves the Worker.
export interface Backers {
  names: string[];
  anonymous: number;
}

// Names left off the wall, lowercase. A test payment someone made with real money still counts as paid, but it isn't a backer.
const HIDDEN = new Set(["samira test"]);
// Pen names the site cut to their first word, shown in full on the wall. Keys are lowercase.
const FULL_NAMES: Record<string, string> = { the: "The Grateful Gobbler" };

export async function listBackers(db: D1Database): Promise<Backers> {
  const { results } = await db.prepare("SELECT name, email FROM payments").all<{ name: string | null; email: string | null }>();
  const names = new Map<string, string>();
  const anonymous = new Set<string>();
  results.forEach(({ name, email }, i) => {
    const typed = name?.trim();
    const credited = (typed && FULL_NAMES[typed.toLowerCase()]) || typed;
    if (!credited || credited.toLowerCase() === "anonymous") anonymous.add(email?.trim().toLowerCase() || `payment-${i}`);
    else if (!HIDDEN.has(credited.toLowerCase()) && !names.has(credited.toLowerCase())) names.set(credited.toLowerCase(), credited);
  });
  return { names: [...names.values()].sort((a, b) => a.localeCompare(b, "en", { sensitivity: "base" })), anonymous: anonymous.size };
}
