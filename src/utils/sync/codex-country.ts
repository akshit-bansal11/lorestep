const COUNTRY = /^[A-Z]{2}$/;

/** Price region: Vercel's `x-vercel-ip-country` when it is two capitals, else "US". */
export function codexCountry(headers: Headers): string {
  const country = headers.get("x-vercel-ip-country") ?? "";
  return COUNTRY.test(country) ? country : "US";
}
