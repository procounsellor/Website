import { useEffect, useId, useMemo, useRef, useState, type FormEvent } from "react";
import { ChevronDown, ChevronLeft, ChevronRight, ChevronUp, ExternalLink, Loader2 } from "lucide-react";
import { Link } from "react-router-dom";
import PageSEO from "@/components/SEO/PageSEO";
import LoginGate from "@/components/leads/LoginGate";
import AdSenseUnit from "@/components/ads/AdSenseUnit";
import CounsellingCTA from "@/components/predictors/CounsellingCTA";
import OtherPredictors from "@/components/predictors/OtherPredictors";
import PredictorApplyCard from "@/components/predictors/PredictorApplyCard";
import PredictorLeadPrompt from "@/components/predictors/PredictorLeadPrompt";
import WhatsAppShare from "@/components/predictors/WhatsAppShare";
import {
  ChanceBadge,
  ChanceLegend,
  JEE_CONTAINER_CLASS,
  JEE_INPUT_CLASS,
  JEE_PRIMARY_CLASS,
  JEE_SELECT_CLASS,
  JeeFaqList,
  JeeField,
  JeeHero,
  JeeSection,
  JeeSubmitCell,
  PredictionError,
  SkeletonBlock,
} from "@/components/jee/JeeUi";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { predictExamColleges, type ExamCollege, type ExamCourse, type ExamPrediction } from "@/api/examPredictor";
import { examPredictorCopy, metricWords, type ExamPredictorConfig, type ExamPredictorData } from "@/content/examPredictors";
import { jeeCrumbs, jeeToolJsonLd } from "@/lib/jeeTools";
import { persistPredictorSearch, type PredictorSearch } from "@/lib/predictorIntent";
import { readNumberParam } from "@/lib/predictorPrefill";

const PER_PAGE = 10;

type ChanceFilter = "All" | "Eligible" | "High" | "Medium" | "Low";
const CHANCE_FILTERS: [ChanceFilter, string][] = [
  ["All", "All"],
  ["High", "Safe"],
  ["Medium", "Moderate"],
  ["Low", "Reach"],
  ["Eligible", "Meets the minimum"],
];

/** Colleges with a course in this band, showing only those courses. */
function withChance(colleges: ExamCollege[], filter: ChanceFilter): ExamCollege[] {
  if (filter === "All") return colleges;
  return colleges.flatMap((c) => {
    const courses = c.courses.filter((x) => x.chance === filter);
    return courses.length ? [{ ...c, courses }] : [];
  });
}
const NONE = "none";
const SOURCES_SHOWN = 4;

function formatCutoff(value: number, metric: ExamPredictorData["metric"], maxScore?: number | null): string {
  if (metric === "rank") return value.toLocaleString("en-IN");
  const text = String(Math.round(value * 100) / 100);
  return metric === "score" && maxScore ? `${text} / ${maxScore}` : text;
}

/**
 * The college predictor of one exam: rank, percentile or score in, colleges whose
 * published cut-off it reaches out. The same page for every exam; what differs is in
 * `config` (copy) and `data` (form choices, coverage and sources).
 */
export default function ExamCollegePredictor({ config, data }: { config: ExamPredictorConfig; data: ExamPredictorData }) {
  const uid = useId();
  const copy = useMemo(() => examPredictorCopy(config, data), [config, data]);
  const words = metricWords(data.metric);
  const tool = `${config.slug.replace(/-/g, "_")}_college_predictor`;
  const limits = { min: data.metric === "rank" ? 1 : 0, max: data.metric === "percentile" ? 100 : data.metric === "rank" ? 5_000_000 : undefined };

  const [value, setValue] = useState("");
  const [touched, setTouched] = useState(false);
  const [maxScore, setMaxScore] = useState(() => String(data.top[0]?.maxScore ?? data.maxScores[0] ?? ""));
  const universities = Object.keys(data.universities);
  const [university, setUniversity] = useState(universities[0] ?? "");
  const scales = data.universities[university] ?? data.maxScores;
  const [category, setCategory] = useState(data.defaultCategory);
  const [homeState, setHomeState] = useState("");
  const [gender, setGender] = useState<"Male" | "Female">("Male");
  const [course, setCourse] = useState(config.courseChoices?.[0].value ?? "");
  const [seatType, setSeatType] = useState(config.seatTypes?.[0].value ?? "");
  // A seat type kept for one category (MAH MBA CET minority seats) and that category go together.
  const tied = config.seatTypeCategory ?? {};
  const changeSeatType = (value: string) => {
    setSeatType(value);
    if (tied[value]) setCategory(tied[value]);
    else if (Object.values(tied).includes(category)) setCategory(data.defaultCategory);
  };
  const changeCategory = (value: string) => {
    setCategory(value);
    const seat = Object.keys(tied).find((s) => tied[s] === value);
    if (seat) setSeatType(seat);
    else if (tied[seatType]) setSeatType(config.seatTypes?.[0].value ?? "");
  };

  const [prediction, setPrediction] = useState<ExamPrediction | null>(null);
  const [search, setSearch] = useState<PredictorSearch | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState<ChanceFilter>("All");
  const [open, setOpen] = useState<Set<string>>(new Set());
  const latest = useRef(0);

  useEffect(() => {
    const given = readNumberParam(data.metric, { min: limits.min, max: limits.max ?? 5000 });
    if (given !== null) setValue(String(given));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const categories = useMemo(
    () => [...new Set([...(data.categories[""] ?? []), ...(homeState ? (data.categories[homeState] ?? []) : [])])],
    [data, homeState],
  );

  const number = Number(value);
  const top = data.metric === "score" ? Number(maxScore) : limits.max!;
  const valueError =
    value.trim() === "" || !Number.isFinite(number) || number <= 0
      ? `Enter your ${words.your}`
      : data.metric === "rank" && !Number.isInteger(number)
        ? "Enter your rank as a whole number"
        : number > top
          ? `Enter a ${words.noun} up to ${top.toLocaleString("en-IN")}`
          : null;

  const changeUniversity = (next: string) => {
    setUniversity(next);
    const allowed = data.universities[next];
    if (!allowed.includes(Number(maxScore))) setMaxScore(String(allowed[0]));
  };
  const courseError = config.courseRequired && course.trim() === "" ? "Enter the course you took the paper for" : null;

  const changeState = (next: string) => {
    const state = next === NONE ? "" : next;
    setHomeState(state);
    const stillThere = [...(data.categories[""] ?? []), ...(state ? (data.categories[state] ?? []) : [])].includes(category);
    if (!stillThere) setCategory(data.defaultCategory);
  };

  const run = async () => {
    setTouched(true);
    if (valueError || courseError) return;
    const info: PredictorSearch = {
      exam: config.exam,
      tool: "College Predictor",
      summary: [
        `${words.noun[0].toUpperCase()}${words.noun.slice(1)} ${formatCutoff(number, data.metric, Number(maxScore))}`,
        university,
        category,
        homeState && `${homeState} home state`,
        data.byGender && gender,
        config.courseChoices?.find((o) => o.value === course)?.label ?? course.trim(),
        config.seatTypes?.find((o) => o.value === seatType)?.label.concat(config.seatTypeLabel ? " student" : " seats"),
      ]
        .filter(Boolean)
        .join(" · "),
    };
    persistPredictorSearch(info);
    setSearch(info);
    const id = ++latest.current;
    setLoading(true);
    setError(null);
    setPrediction(null);
    try {
      const result = await predictExamColleges(config.slug, {
        value: number,
        category,
        limit: 500,
        ...(data.metric === "score" ? { max_score: Number(maxScore) } : {}),
        ...(homeState || seatType ? { quota: homeState || seatType } : {}),
        ...(university ? { university } : {}),
        ...(data.byGender ? { gender } : {}),
        ...(course.trim() ? { course: course.trim() } : {}),
      });
      if (id !== latest.current) return;
      setPrediction(result);
      setPage(1);
      setFilter("All");
      setOpen(new Set());
    } catch (e) {
      if (id === latest.current) setError(e instanceof Error ? e.message : "");
    } finally {
      if (id === latest.current) setLoading(false);
    }
  };

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void run();
  };

  const all = useMemo(() => prediction?.colleges ?? [], [prediction]);
  const tabs = useMemo(() => {
    const count = (f: ChanceFilter) => withChance(all, f).length;
    return CHANCE_FILTERS.map(([key, label]) => ({ key, label, count: count(key) })).filter((t) => t.count > 0);
  }, [all]);
  const colleges = useMemo(() => withChance(all, filter), [all, filter]);
  const pages = Math.ceil(colleges.length / PER_PAGE);
  const start = (page - 1) * PER_PAGE;
  const shown = colleges.slice(start, start + PER_PAGE);
  const hasClosing = data.kinds.includes("closing");
  const id = (name: string) => `${uid}-${name}`;
  const showError = touched && !!valueError;

  return (
    <>
      <PageSEO title={copy.title} description={copy.description} canonical={copy.path} keywords={copy.keywords} jsonLd={jeeToolJsonLd(copy)} />
      <main className="min-h-screen bg-[#F4F6FC] pb-8 text-[#0E1629]">
        <JeeHero
          crumbs={jeeCrumbs(copy.name)}
          title={copy.h1}
          lead={copy.lead}
          updated={{ iso: copy.dateModified, label: "Cut-offs last checked" }}
          aside={<PredictorApplyCard exam={config.partnerExam} page={tool} leadExam={config.exam} />}
          asideOnPhones={false}
        />

        <div className={`${JEE_CONTAINER_CLASS} pt-6 sm:pt-8`}>
          <section aria-labelledby={id("form")} className="rounded-2xl border border-[#E3E7F0] bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.04)] sm:p-7 lg:p-8">
            <h2 id={id("form")} className="font-[Poppins] text-[18px] font-semibold text-[#0E1629] sm:text-[20px]">
              Your details
            </h2>
            <form onSubmit={submit} noValidate className="mt-5 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
              {universities.length > 0 && (
                <JeeField id={id("university")} label="University">
                  <Select value={university} onValueChange={changeUniversity}>
                    <SelectTrigger id={id("university")} className={JEE_SELECT_CLASS}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {universities.map((u) => (
                        <SelectItem key={u} value={u}>
                          {u}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </JeeField>
              )}

              <JeeField id={id("value")} label={config.valueLabel} hint={config.valueHint} error={showError ? valueError : null}>
                <input
                  id={id("value")}
                  type="number"
                  inputMode={data.metric === "rank" ? "numeric" : "decimal"}
                  step={data.metric === "rank" ? "1" : "any"}
                  min={limits.min}
                  max={top}
                  value={value}
                  onChange={(e) => setValue(e.target.value)}
                  onBlur={() => value !== "" && setTouched(true)}
                  placeholder={config.placeholder}
                  aria-invalid={showError || undefined}
                  aria-describedby={showError ? `${id("value")}-error` : config.valueHint ? `${id("value")}-hint` : undefined}
                  className={JEE_INPUT_CLASS}
                />
              </JeeField>

              {config.courseChoices && (
                <JeeField id={id("course-choice")} label="Course">
                  <Select value={course} onValueChange={setCourse}>
                    <SelectTrigger id={id("course-choice")} className={JEE_SELECT_CLASS}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {config.courseChoices.map((o) => (
                        <SelectItem key={o.value} value={o.value}>
                          {o.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </JeeField>
              )}

              {config.seatTypes && (
                <JeeField id={id("seat")} label={config.seatTypeLabel ?? "Seat type"} hint={config.seatTypeHint}>
                  <Select value={seatType} onValueChange={changeSeatType}>
                    <SelectTrigger id={id("seat")} className={JEE_SELECT_CLASS}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {config.seatTypes.map((o) => (
                        <SelectItem key={o.value} value={o.value}>
                          {o.label}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </JeeField>
              )}

              {scales.length > 1 && (
                <JeeField id={id("max")} label="Your score is out of" hint={config.maxScoreHint ?? "Printed on your score report"}>
                  <Select value={maxScore} onValueChange={setMaxScore}>
                    <SelectTrigger id={id("max")} className={JEE_SELECT_CLASS}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      {scales.map((m) => (
                        <SelectItem key={m} value={String(m)}>
                          {config.maxScoreLabels?.[m] ?? m}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </JeeField>
              )}

              {data.domicile && (
                <JeeField id={id("state")} label="Your home state" hint="Adds seats kept for that state's students">
                  <Select value={homeState || NONE} onValueChange={changeState}>
                    <SelectTrigger id={id("state")} aria-describedby={`${id("state")}-hint`} className={JEE_SELECT_CLASS}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="max-h-72">
                      <SelectItem value={NONE}>All India seats only</SelectItem>
                      {data.quotas?.map((q) => (
                        <SelectItem key={q} value={q}>
                          {q}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </JeeField>
              )}

              {categories.length > 1 && (
                <JeeField id={id("category")} label="Category">
                  <Select value={category} onValueChange={changeCategory}>
                    <SelectTrigger id={id("category")} className={JEE_SELECT_CLASS}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent className="max-h-72">
                      {categories.map((c) => (
                        <SelectItem key={c} value={c}>
                          {c}
                        </SelectItem>
                      ))}
                    </SelectContent>
                  </Select>
                </JeeField>
              )}

              {data.byGender && (
                <JeeField id={id("gender")} label="Gender">
                  <Select value={gender} onValueChange={(g) => setGender(g as "Male" | "Female")}>
                    <SelectTrigger id={id("gender")} className={JEE_SELECT_CLASS}>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="Male">Male</SelectItem>
                      <SelectItem value="Female">Female</SelectItem>
                    </SelectContent>
                  </Select>
                </JeeField>
              )}

              {!config.courseChoices && data.courses.length > 1 && (
                <JeeField id={id("course")} label="Course" hint={config.courseRequired ? "Part of the name is enough" : "Optional. Part of the name is enough"} error={touched ? courseError : null}>
                  <input
                    id={id("course")}
                    list={id("courses")}
                    value={course}
                    maxLength={200}
                    onChange={(e) => setCourse(e.target.value)}
                    placeholder={config.coursePlaceholder ?? "Any course"}
                    aria-invalid={(touched && !!courseError) || undefined}
                    aria-describedby={touched && courseError ? `${id("course")}-error` : `${id("course")}-hint`}
                    autoComplete="off"
                    className={JEE_INPUT_CLASS}
                  />
                  <datalist id={id("courses")}>
                    {data.courses.map((c) => (
                      <option key={c} value={c} />
                    ))}
                  </datalist>
                </JeeField>
              )}

              <JeeSubmitCell>
                <button type="submit" disabled={loading} className={JEE_PRIMARY_CLASS}>
                  {loading ? (
                    <>
                      <Loader2 className="h-5 w-5 animate-spin motion-reduce:animate-none" aria-hidden />
                      Finding colleges
                    </>
                  ) : (
                    "Predict colleges"
                  )}
                </button>
              </JeeSubmitCell>
            </form>
          </section>

          {loading && (
            <div aria-busy="true" aria-live="polite" className="mt-6 overflow-hidden rounded-2xl border border-[#E3E7F0] bg-white">
              <p className="border-b border-slate-100 p-5 text-[14px] font-medium text-slate-600 sm:p-6">Finding colleges for your {words.noun}…</p>
              <ul className="divide-y divide-slate-100">
                {[0, 1, 2, 3].map((i) => (
                  <li key={i} className="p-5 sm:px-6">
                    <SkeletonBlock className="h-5 w-1/2" />
                    <SkeletonBlock className="mt-2 h-4 w-3/4" />
                  </li>
                ))}
              </ul>
            </div>
          )}

          {error !== null && !loading && (
            <PredictionError onRetry={() => void run()} busy={loading} title="We couldn't load your college list just now">
              <p className="mt-1.5 max-w-xl text-[14px] leading-6 text-amber-900">
                {error || "Your details are still here, so try again in a minute."}
              </p>
            </PredictionError>
          )}

          {prediction && (
            <div className="mt-6">
              <LoginGate tool={tool}>
              <section aria-labelledby={id("results")} className="overflow-hidden rounded-2xl border border-[#E3E7F0] bg-white shadow-[0_1px_2px_rgba(15,23,42,0.04)]">
                <div className="flex flex-col gap-4 border-b border-slate-100 p-5 sm:flex-row sm:items-start sm:justify-between sm:p-6">
                  <div className="min-w-0">
                    <h2 id={id("results")} className="font-[Poppins] text-[20px] font-semibold text-[#0E1629] sm:text-[22px]">
                      Colleges for your {words.noun}
                    </h2>
                    <p className="mt-1.5 text-[14px] text-slate-600">{search?.summary}</p>
                    <p className="mt-1 text-[13px] text-slate-500">{copy.sourceLine} Cut-offs change every year.</p>
                  </div>
                  <WhatsAppShare
                    summary={`My ${config.exam} college prediction: ${prediction.total} college ${prediction.total === 1 ? "option" : "options"}. Check which colleges fit your ${words.noun}:`}
                    path={copy.path}
                    predictor={tool}
                  />
                </div>

                {tabs.length > 2 && (
                  <div role="group" aria-label="Chance" className="flex gap-1 overflow-x-auto border-b border-slate-100 px-4 py-2 [scrollbar-width:none] sm:px-5 [&::-webkit-scrollbar]:hidden">
                    {tabs.map((t) => (
                      <button
                        key={t.key}
                        type="button"
                        aria-pressed={filter === t.key}
                        onClick={() => {
                          setFilter(t.key);
                          setPage(1);
                        }}
                        className={`inline-flex min-h-11 shrink-0 cursor-pointer items-center gap-1.5 rounded-lg px-3 text-[14px] font-medium transition-colors duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#2F43F2]/30 ${
                          filter === t.key ? "bg-[#EEF0FE] text-[#2F43F2]" : "text-slate-600 hover:bg-slate-50 hover:text-[#0E1629]"
                        }`}
                      >
                        {t.label}
                        <span className="text-[13px] tabular-nums text-slate-500">{t.count}</span>
                      </button>
                    ))}
                  </div>
                )}

                {shown.length > 0 ? (
                  <>
                    {hasClosing && (
                      <div className="px-5 pt-4 sm:px-6">
                        <ChanceLegend />
                      </div>
                    )}
                    <ul className="mt-2 divide-y divide-slate-100">
                      {shown.map((c) => (
                        <CollegeRow
                          key={c.college}
                          college={c}
                          metric={data.metric}
                          year={prediction.year}
                          fileRound={prediction.round}
                          expanded={open.has(c.college)}
                          onToggle={() =>
                            setOpen((prev) => {
                              const next = new Set(prev);
                              if (!next.delete(c.college)) next.add(c.college);
                              return next;
                            })
                          }
                        />
                      ))}
                    </ul>
                  </>
                ) : (
                  <div className="px-5 py-10 text-center sm:px-6">
                    <p className="font-[Poppins] text-[16px] font-semibold text-[#0E1629]">No published cut-off fits these details</p>
                    <p className="mx-auto mt-1.5 max-w-md text-[14px] leading-6 text-slate-600">
                      {config.courseRequired ? "Try another course or university, or" : course.trim() && !config.courseChoices ? "Clear the course to see every option, or" : "Try another category, or"} ask a counsellor to look at your options with you.
                    </p>
                  </div>
                )}

                {pages > 1 && (
                  <nav aria-label="Result pages" className="flex items-center justify-between gap-3 border-t border-slate-100 px-5 py-4 sm:px-6">
                    <p className="text-[13px] tabular-nums text-slate-500">
                      Showing {start + 1}–{Math.min(start + PER_PAGE, colleges.length)} of {colleges.length}
                    </p>
                    <div className="flex items-center gap-1">
                      <PageButton label="Previous page" disabled={page === 1} onClick={() => setPage(page - 1)}>
                        <ChevronLeft className="h-5 w-5" aria-hidden />
                      </PageButton>
                      <span className="px-2 text-[14px] font-medium tabular-nums text-slate-600">
                        {page} / {pages}
                      </span>
                      <PageButton label="Next page" disabled={page === pages} onClick={() => setPage(page + 1)}>
                        <ChevronRight className="h-5 w-5" aria-hidden />
                      </PageButton>
                    </div>
                  </nav>
                )}
              </section>
              </LoginGate>
            </div>
          )}

          {(prediction || error !== null) && search && (
            <PredictorLeadPrompt search={search} course={config.course} formId={tool} className="mt-6" />
          )}

          {/* Phones: the tool first, the partner card after it (the hero copy is desktop-only). */}
          <div className="mt-8 lg:hidden">
            <PredictorApplyCard exam={config.partnerExam} page={tool} leadExam={config.exam} />
          </div>

          <div className="mt-16 space-y-14">
            <JeeSection id="cutoffs" title={copy.tableTitle}>
              <p className="max-w-[68ch] text-[15.5px] leading-7 text-slate-700">{copy.tableIntro}</p>
              <div className="mt-5 overflow-hidden rounded-2xl border border-slate-200 bg-white">
                <table className="w-full text-left text-[14px]">
                  <thead className="bg-slate-50 text-[13px] text-slate-600">
                    <tr>
                      <th scope="col" className="px-5 py-3 font-medium">College</th>
                      <th scope="col" className="hidden px-5 py-3 font-medium sm:table-cell">Course</th>
                      <th scope="col" className="px-5 py-3 text-right font-medium">{data.kinds.length > 1 ? `Cut-off ${words.noun}` : hasClosing ? `Closing ${words.noun}` : `Minimum ${words.noun}`}</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-100">
                    {data.top.map((r) => (
                      <tr key={r.college}>
                        <th scope="row" className="px-4 py-3 font-medium text-[#0E1629] sm:px-5">
                          {r.college}
                          <span className="mt-0.5 block text-[13px] font-normal text-slate-500 sm:hidden">{r.course}</span>
                        </th>
                        <td className="hidden px-5 py-3 text-slate-600 sm:table-cell">{r.course}</td>
                        <td className="whitespace-nowrap px-5 py-3 text-right font-semibold tabular-nums text-[#182452]">
                          {formatCutoff(r.cutoff, data.metric, r.maxScore)}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </JeeSection>

            <JeeSection title="How to read your result">
              <div className="max-w-[68ch] space-y-4 text-[15.5px] leading-7 text-slate-700">
                {copy.how.map((p) => (
                  <p key={p}>{p}</p>
                ))}
                <ul className="list-disc space-y-1.5 pl-5">
                  {data.notes.map((n) => (
                    <li key={n}>{n}</li>
                  ))}
                </ul>
              </div>
            </JeeSection>

            <JeeSection title="Official sources">
              <SourceList sources={data.sources.slice(0, SOURCES_SHOWN)} />
              {data.sources.length > SOURCES_SHOWN && (
                <details className="mt-3">
                  <summary className="flex min-h-11 w-fit cursor-pointer items-center text-[14px] font-semibold text-[#2F43F2] hover:underline">
                    {data.sources.length - SOURCES_SHOWN} more documents
                  </summary>
                  <SourceList sources={data.sources.slice(SOURCES_SHOWN)} />
                </details>
              )}
            </JeeSection>

            <JeeFaqList faqs={copy.faqs} />

            <JeeSection title={`More for ${config.exam} students`}>
              <ul className="flex flex-wrap gap-2">
                {config.links.map((l) => (
                  <li key={l.to}>
                    <Link
                      to={l.to}
                      className="inline-flex min-h-11 items-center rounded-lg border border-gray-200 bg-white px-4 text-[14px] font-medium text-gray-700 transition-colors hover:border-[#2F43F2]/40 hover:text-[#2F43F2]"
                    >
                      {l.label}
                    </Link>
                  </li>
                ))}
              </ul>
            </JeeSection>
          </div>
        </div>

        <AdSenseUnit />
        <CounsellingCTA accent="#2F43F2" exam={config.exam} />
        <OtherPredictors currentPath={copy.path} />
      </main>
    </>
  );
}

function SourceList({ sources }: { sources: ExamPredictorData["sources"] }) {
  return (
    <ul className="space-y-2 text-[14.5px] leading-6">
      {sources.map((s) => (
        <li key={s.title + s.url}>
          <a href={s.url} target="_blank" rel="noopener noreferrer" className="text-[#2F43F2] hover:underline">
            {s.title}
            <ExternalLink className="ml-1.5 inline h-3.5 w-3.5" aria-hidden />
          </a>
          <span className="block text-[13px] text-slate-500">{s.publisher}</span>
        </li>
      ))}
    </ul>
  );
}

function PageButton({ label, disabled, onClick, children }: { label: string; disabled: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      aria-label={label}
      disabled={disabled}
      onClick={onClick}
      className="flex h-11 w-11 cursor-pointer items-center justify-center rounded-lg text-slate-600 transition-colors hover:bg-slate-100 disabled:cursor-not-allowed disabled:opacity-40"
    >
      {children}
    </button>
  );
}

function CollegeRow({
  college,
  metric,
  year,
  fileRound,
  expanded,
  onToggle,
}: {
  college: ExamCollege;
  metric: ExamPredictorData["metric"];
  year: string;
  fileRound: string | null;
  expanded: boolean;
  onToggle: () => void;
}) {
  const rest = college.courses.length - 1;
  const visible = expanded ? college.courses : college.courses.slice(0, 1);
  const place = [college.city, college.state].filter((p, i, all) => p && all.indexOf(p) === i).join(", ");
  return (
    <li className="px-5 py-4 sm:px-6">
      <h3 className="font-[Poppins] text-[16px] font-semibold leading-snug text-[#0E1629]">{college.college}</h3>
      {place && <p className="mt-0.5 text-[13px] text-slate-500">{place}</p>}
      <ul className="mt-2 space-y-3">
        {visible.map((c, i) => (
          <CourseLine key={i} course={c} metric={metric} year={year} fileRound={fileRound} />
        ))}
      </ul>
      {rest > 0 && (
        <button
          type="button"
          aria-expanded={expanded}
          onClick={onToggle}
          className="mt-1 inline-flex min-h-11 cursor-pointer items-center gap-1 text-[13px] font-semibold text-[#2F43F2] hover:underline"
        >
          {expanded ? <ChevronUp className="h-3.5 w-3.5" aria-hidden /> : <ChevronDown className="h-3.5 w-3.5" aria-hidden />}
          {expanded ? "Show fewer" : `${rest} more ${rest === 1 ? "option" : "options"}`}
        </button>
      )}
    </li>
  );
}

function CourseLine({ course: c, metric, year, fileRound }: { course: ExamCourse; metric: ExamPredictorData["metric"]; year: string; fileRound: string | null }) {
  const round = c.round && c.round !== fileRound ? c.round : null;
  const older = Number(c.year) < Number(year) ? `Batch of ${c.year}` : null;
  const detail = [c.quota, c.gender && !/neutral/i.test(c.gender) ? c.gender : null, older, round, c.note].filter(Boolean).join(" · ");
  return (
    <li className="grid gap-2 sm:grid-cols-[minmax(0,1fr)_auto] sm:gap-6">
      <div className="min-w-0 text-[14px] leading-6 text-slate-600">
        {c.course}
        {detail && <span className="block text-[13px] text-slate-500">{detail}</span>}
      </div>
      <div className="flex items-center justify-between gap-4 sm:justify-end">
        <ChanceBadge chance={c.chance === "Eligible" ? "Meets the minimum" : c.chance} />
        <p className="text-right text-[13px] text-slate-500 sm:min-w-28">
          {c.kind === "minimum" ? "Minimum" : "Closing"} {metric}{" "}
          <span className="font-[Poppins] text-[16px] font-semibold tabular-nums text-[#182452] sm:block">{formatCutoff(c.cutoff, metric)}</span>
        </p>
      </div>
    </li>
  );
}
