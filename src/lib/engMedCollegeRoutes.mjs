/**
 * Engineering and medical college profiles: /engineering-colleges (NITs and
 * IITs, JoSAA closing ranks) and /medical-colleges (AIIMS, MCC closing ranks).
 * Plain JS so scripts/site-routes.mjs (Node) and
 * scripts/generate-eng-med-cutoffs.mjs can use the same lists the app routes.
 *
 * Each entry ties a slug to the exact name the official data uses: `josaa` is
 * the institute name in JoSAA's opening/closing rank tables, `mcc` a pattern
 * for the college name in MCC's round results. The figures themselves are in
 * the generated files src/data/josaaInstituteCutoffs.ts and
 * src/data/aiimsMccCutoffs.ts; a test checks the two agree.
 */
export const ENGINEERING_HUB_PATH = "/engineering-colleges";
export const MEDICAL_HUB_PATH = "/medical-colleges";

/** The 31 NITs and IIEST Shibpur, which JoSAA lists with the NITs. Names as JoSAA prints them. */
export const NIT_INSTITUTES = Object.freeze([
  { slug: "nit-tiruchirappalli", josaa: "National Institute of Technology, Tiruchirappalli" },
  { slug: "nit-surathkal", josaa: "National Institute of Technology Karnataka, Surathkal" },
  { slug: "nit-warangal", josaa: "National Institute of Technology, Warangal" },
  { slug: "nit-calicut", josaa: "National Institute of Technology Calicut" },
  { slug: "nit-rourkela", josaa: "National Institute of Technology, Rourkela" },
  { slug: "mnnit-allahabad", josaa: "Motilal Nehru National Institute of Technology Allahabad" },
  { slug: "vnit-nagpur", josaa: "Visvesvaraya National Institute of Technology, Nagpur" },
  { slug: "mnit-jaipur", josaa: "Malaviya National Institute of Technology Jaipur" },
  { slug: "svnit-surat", josaa: "Sardar Vallabhbhai National Institute of Technology, Surat" },
  { slug: "nit-delhi", josaa: "National Institute of Technology Delhi" },
  { slug: "nit-kurukshetra", josaa: "National Institute of Technology, Kurukshetra" },
  { slug: "manit-bhopal", josaa: "Maulana Azad National Institute of Technology Bhopal" },
  { slug: "nit-jalandhar", josaa: "Dr. B R Ambedkar National Institute of Technology, Jalandhar" },
  { slug: "nit-durgapur", josaa: "National Institute of Technology Durgapur" },
  { slug: "nit-silchar", josaa: "National Institute of Technology, Silchar" },
  { slug: "nit-jamshedpur", josaa: "National Institute of Technology, Jamshedpur" },
  { slug: "nit-patna", josaa: "National Institute of Technology Patna" },
  { slug: "nit-hamirpur", josaa: "National Institute of Technology Hamirpur" },
  { slug: "nit-raipur", josaa: "National Institute of Technology Raipur" },
  { slug: "nit-srinagar", josaa: "National Institute of Technology, Srinagar" },
  { slug: "nit-goa", josaa: "National Institute of Technology Goa" },
  { slug: "nit-puducherry", josaa: "National Institute of Technology Puducherry" },
  { slug: "nit-uttarakhand", josaa: "National Institute of Technology, Uttarakhand" },
  { slug: "nit-andhra-pradesh", josaa: "National Institute of Technology, Andhra Pradesh" },
  { slug: "nit-agartala", josaa: "National Institute of Technology Agartala" },
  { slug: "nit-meghalaya", josaa: "National Institute of Technology Meghalaya" },
  { slug: "nit-manipur", josaa: "National Institute of Technology, Manipur" },
  { slug: "nit-mizoram", josaa: "National Institute of Technology, Mizoram" },
  { slug: "nit-nagaland", josaa: "National Institute of Technology Nagaland" },
  { slug: "nit-sikkim", josaa: "National Institute of Technology Sikkim" },
  { slug: "nit-arunachal-pradesh", josaa: "National Institute of Technology Arunachal Pradesh" },
  { slug: "iiest-shibpur", josaa: "Indian Institute of Engineering Science and Technology, Shibpur" },
]);

/**
 * The 23 IITs. No JoSAA IIT ranks are in our data yet (the imported JoSAA file
 * holds NIT, IIIT and GFTI rows only), so these pages say "Not verified yet",
 * are noindex and stay out of the sitemap until their ranks are added: list a
 * slug in IIT_SLUGS_WITH_CUTOFFS once the generated data has its rows.
 */
export const IIT_INSTITUTES = Object.freeze([
  { slug: "iit-bombay", josaa: "Indian Institute of Technology Bombay", shortName: "IIT Bombay", city: "Mumbai", state: "Maharashtra" },
  { slug: "iit-delhi", josaa: "Indian Institute of Technology Delhi", shortName: "IIT Delhi", city: "New Delhi", state: "Delhi" },
  { slug: "iit-madras", josaa: "Indian Institute of Technology Madras", shortName: "IIT Madras", city: "Chennai", state: "Tamil Nadu" },
  { slug: "iit-kanpur", josaa: "Indian Institute of Technology Kanpur", shortName: "IIT Kanpur", city: "Kanpur", state: "Uttar Pradesh" },
  { slug: "iit-kharagpur", josaa: "Indian Institute of Technology Kharagpur", shortName: "IIT Kharagpur", city: "Kharagpur", state: "West Bengal" },
  { slug: "iit-roorkee", josaa: "Indian Institute of Technology Roorkee", shortName: "IIT Roorkee", city: "Roorkee", state: "Uttarakhand" },
  { slug: "iit-guwahati", josaa: "Indian Institute of Technology Guwahati", shortName: "IIT Guwahati", city: "Guwahati", state: "Assam" },
  { slug: "iit-hyderabad", josaa: "Indian Institute of Technology Hyderabad", shortName: "IIT Hyderabad", city: "Hyderabad", state: "Telangana" },
  { slug: "iit-bhu-varanasi", josaa: "Indian Institute of Technology (BHU) Varanasi", shortName: "IIT (BHU) Varanasi", city: "Varanasi", state: "Uttar Pradesh" },
  { slug: "iit-ism-dhanbad", josaa: "Indian Institute of Technology (ISM) Dhanbad", shortName: "IIT (ISM) Dhanbad", city: "Dhanbad", state: "Jharkhand" },
  { slug: "iit-indore", josaa: "Indian Institute of Technology Indore", shortName: "IIT Indore", city: "Indore", state: "Madhya Pradesh" },
  { slug: "iit-gandhinagar", josaa: "Indian Institute of Technology Gandhinagar", shortName: "IIT Gandhinagar", city: "Gandhinagar", state: "Gujarat" },
  { slug: "iit-ropar", josaa: "Indian Institute of Technology Ropar", shortName: "IIT Ropar", city: "Rupnagar", state: "Punjab" },
  { slug: "iit-bhubaneswar", josaa: "Indian Institute of Technology Bhubaneswar", shortName: "IIT Bhubaneswar", city: "Bhubaneswar", state: "Odisha" },
  { slug: "iit-jodhpur", josaa: "Indian Institute of Technology Jodhpur", shortName: "IIT Jodhpur", city: "Jodhpur", state: "Rajasthan" },
  { slug: "iit-patna", josaa: "Indian Institute of Technology Patna", shortName: "IIT Patna", city: "Patna", state: "Bihar" },
  { slug: "iit-mandi", josaa: "Indian Institute of Technology Mandi", shortName: "IIT Mandi", city: "Mandi", state: "Himachal Pradesh" },
  { slug: "iit-tirupati", josaa: "Indian Institute of Technology Tirupati", shortName: "IIT Tirupati", city: "Tirupati", state: "Andhra Pradesh" },
  { slug: "iit-palakkad", josaa: "Indian Institute of Technology Palakkad", shortName: "IIT Palakkad", city: "Palakkad", state: "Kerala" },
  { slug: "iit-jammu", josaa: "Indian Institute of Technology Jammu", shortName: "IIT Jammu", city: "Jammu", state: "Jammu and Kashmir" },
  { slug: "iit-dharwad", josaa: "Indian Institute of Technology Dharwad", shortName: "IIT Dharwad", city: "Dharwad", state: "Karnataka" },
  { slug: "iit-bhilai", josaa: "Indian Institute of Technology Bhilai", shortName: "IIT Bhilai", city: "Bhilai", state: "Chhattisgarh" },
  { slug: "iit-goa", josaa: "Indian Institute of Technology Goa", shortName: "IIT Goa", city: "Goa", state: "Goa" },
]);

/** IIT pages with official JoSAA ranks in the generated data: indexed and in the sitemap. */
export const IIT_SLUGS_WITH_CUTOFFS = Object.freeze(IIT_INSTITUTES.map((c) => c.slug));

/**
 * AIIMS institutes with MBBS seats in MCC's NEET UG 2026 round results.
 * `mcc` matches the college name as MCC prints it (it varies between rounds).
 * AIIMS-CAPFIMS is left out: it is a separate CAPF institute, not an AIIMS.
 */
export const AIIMS_INSTITUTES = Object.freeze([
  { slug: "aiims-new-delhi", mcc: "^AIIMS,? New Delhi", shortName: "AIIMS New Delhi", city: "New Delhi", state: "Delhi" },
  { slug: "aiims-bhopal", mcc: "^AIIMS[-, ]+Bhopal", shortName: "AIIMS Bhopal", city: "Bhopal", state: "Madhya Pradesh" },
  { slug: "aiims-bhubaneswar", mcc: "^AIIMS[-, ]+Bhubaneswar", shortName: "AIIMS Bhubaneswar", city: "Bhubaneswar", state: "Odisha" },
  { slug: "aiims-jodhpur", mcc: "^AIIMS[-, ]+Jodhpur", shortName: "AIIMS Jodhpur", city: "Jodhpur", state: "Rajasthan" },
  { slug: "aiims-patna", mcc: "^AIIMS[-, ]+Patna", shortName: "AIIMS Patna", city: "Patna", state: "Bihar" },
  { slug: "aiims-raipur", mcc: "^AIIMS[-, ]+Raipur", shortName: "AIIMS Raipur", city: "Raipur", state: "Chhattisgarh" },
  { slug: "aiims-rishikesh", mcc: "^AIIMS[-, ]+Rishikesh", shortName: "AIIMS Rishikesh", city: "Rishikesh", state: "Uttarakhand" },
  { slug: "aiims-raebareli", mcc: "^AIIMS[-, ]+Ra[ie]? ?Bareli", shortName: "AIIMS Raebareli", city: "Raebareli", state: "Uttar Pradesh" },
  { slug: "aiims-mangalagiri", mcc: "^AIIMS[-, ]+Mangalagiri", shortName: "AIIMS Mangalagiri", city: "Mangalagiri", state: "Andhra Pradesh" },
  { slug: "aiims-nagpur", mcc: "^AIIMS[-, ]+Nagpur", shortName: "AIIMS Nagpur", city: "Nagpur", state: "Maharashtra" },
  { slug: "aiims-gorakhpur", mcc: "^AIIMS[-, ]+Gorakhpur", shortName: "AIIMS Gorakhpur", city: "Gorakhpur", state: "Uttar Pradesh" },
  { slug: "aiims-kalyani", mcc: "^AIIMS[-, ]+Kalyani", shortName: "AIIMS Kalyani", city: "Kalyani", state: "West Bengal" },
  { slug: "aiims-bathinda", mcc: "^AIIMS[-, ]+Bathinda", shortName: "AIIMS Bathinda", city: "Bathinda", state: "Punjab" },
  { slug: "aiims-deoghar", mcc: "^AIIMS[-, ]+Deo[gh]+ar", shortName: "AIIMS Deoghar", city: "Deoghar", state: "Jharkhand" },
  { slug: "aiims-bibinagar", mcc: "^AIIMS[-, ]+Bibi ?Nagar", shortName: "AIIMS Bibinagar", city: "Bibinagar", state: "Telangana" },
  { slug: "aiims-bilaspur", mcc: "^AIIMS[-, ]+Bilaspur", shortName: "AIIMS Bilaspur", city: "Bilaspur", state: "Himachal Pradesh" },
  { slug: "aiims-guwahati", mcc: "^AIIMS[-, ]+Guwahati", shortName: "AIIMS Guwahati", city: "Guwahati", state: "Assam" },
  { slug: "aiims-rajkot", mcc: "^AIIMS[-, ]+Rajkot", shortName: "AIIMS Rajkot", city: "Rajkot", state: "Gujarat" },
  { slug: "aiims-jammu", mcc: "^AIIMS[-, ]+Jammu", shortName: "AIIMS Jammu", city: "Jammu", state: "Jammu and Kashmir" },
  { slug: "aiims-madurai", mcc: "^AIIMS[-, ]+Madurai", shortName: "AIIMS Madurai", city: "Madurai", state: "Tamil Nadu" },
  { slug: "aiims-rewari", mcc: "^(AIIMS|All India Institute of Medical Sciences)[-, ]+Rewari", shortName: "AIIMS Rewari", city: "Rewari", state: "Haryana" },
]);

/** "/engineering-colleges/<slug>" */
export function engineeringCollegePath(slug) {
  return `${ENGINEERING_HUB_PATH}/${slug}`;
}

/** "/medical-colleges/<slug>" */
export function medicalCollegePath(slug) {
  return `${MEDICAL_HUB_PATH}/${slug}`;
}

/** Every route these pages add; all are prerendered. */
export const ENG_MED_COLLEGE_ROUTES = Object.freeze([
  ENGINEERING_HUB_PATH,
  ...NIT_INSTITUTES.map((c) => engineeringCollegePath(c.slug)),
  ...IIT_INSTITUTES.map((c) => engineeringCollegePath(c.slug)),
  MEDICAL_HUB_PATH,
  ...AIIMS_INSTITUTES.map((c) => medicalCollegePath(c.slug)),
]);

/** IIT pages without official ranks yet: prerendered (they work when linked) but noindex and out of the sitemap. */
export const ENG_MED_NOINDEX_ROUTES = Object.freeze(
  IIT_INSTITUTES.filter((c) => !IIT_SLUGS_WITH_CUTOFFS.includes(c.slug)).map((c) => engineeringCollegePath(c.slug)),
);
