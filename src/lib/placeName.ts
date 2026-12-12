/**
 * "Symbiosis Law School, Pune" + "Pune" should not become "Symbiosis Law
 * School, Pune, Pune". Adds the city only when the name doesn't already say it.
 */
export function nameWithCity(name: string, city: string | null | undefined, sep: ", " | " (" = ", "): string {
  if (!city || name.toLowerCase().includes(city.toLowerCase())) return name;
  return sep === " (" ? `${name} (${city})` : `${name}, ${city}`;
}
