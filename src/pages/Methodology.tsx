import { Link } from "react-router-dom";
import type { ReactNode } from "react";
import PageSEO from "@/components/SEO/PageSEO";
import { UpdatedOn } from "@/components/common/UpdatedOn";
import { webPageJsonLd } from "@/lib/webPageSchema";

/**
 * /methodology: how each ProCounsel tool and data page works. Every statement
 * here restates what the tool's own page already says, or what its code does
 * (file references in the comments); nothing is added. Change this page when a
 * tool's method changes.
 */
const METHODOLOGY_PATH = "/methodology";
const METHODOLOGY_UPDATED = "2027-01-02";

const TITLE = "How ProCounsel's Predictors and Data Work | ProCounsel";
const DESCRIPTION =
  "Where ProCounsel's cut-offs, fees and exam dates come from, how each predictor works out its estimate, and what the results cannot tell you.";

function Block({ id, title, children }: { id: string; title: string; children: ReactNode }) {
  return (
    <section id={id} aria-labelledby={`${id}-h`} className="mt-10">
      <h2 id={`${id}-h`} className="font-[Poppins] text-[22px] font-semibold leading-snug text-[#0E1629]">
        {title}
      </h2>
      <div className="mt-3 space-y-3 text-[15px] leading-7 text-slate-700">{children}</div>
    </section>
  );
}

function Tool({ to, name, children }: { to: string; name: string; children: ReactNode }) {
  return (
    <div className="rounded-2xl border border-slate-200 bg-white p-5">
      <h3 className="font-[Poppins] text-[16.5px] font-semibold text-[#0E1629]">
        <Link to={to} className="hover:text-[#2F43F2] hover:underline">
          {name}
        </Link>
      </h3>
      <div className="mt-2 space-y-2 text-[14.5px] leading-7 text-slate-700">{children}</div>
    </div>
  );
}

const A = ({ to, children }: { to: string; children: ReactNode }) => (
  <Link to={to} className="font-medium text-[#2F43F2] underline">
    {children}
  </Link>
);

export default function MethodologyPage() {
  return (
    <main className="min-h-screen bg-[#F4F6FC] pb-16 pt-28 text-[#0E1629] md:pt-44">
      <PageSEO
        title={TITLE}
        description={DESCRIPTION}
        canonical={METHODOLOGY_PATH}
        jsonLd={webPageJsonLd({
          name: "How ProCounsel's predictors and data work",
          description: DESCRIPTION,
          path: METHODOLOGY_PATH,
          crumbs: [{ name: "How our tools work" }],
          dateModified: METHODOLOGY_UPDATED,
        })}
      />
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        <nav aria-label="Breadcrumb" className="text-xs text-slate-500">
          <Link to="/" className="hover:underline">
            Home
          </Link>{" "}
          / How our tools work
        </nav>
        <h1 className="mt-3 font-[Poppins] text-3xl font-bold leading-tight md:text-[40px]">How ProCounsel&rsquo;s predictors and data work</h1>
        <p className="mt-4 text-[16px] leading-7 text-slate-700">
          ProCounsel&rsquo;s predictors compare what you enter with official or past published data and give an estimate, never a
          guarantee. This page explains, tool by tool, where the data comes from, how the result is worked out and what it cannot tell
          you.
        </p>
        <UpdatedOn iso={METHODOLOGY_UPDATED} className="mt-2 text-[13px] text-slate-500" />

        <Block id="sources" title="Where do ProCounsel's figures come from?">
          <p>
            <strong>MBA colleges.</strong> Fees, intake, cut-offs, placements and selection criteria come from each institute&rsquo;s
            or exam body&rsquo;s own published documents. Each figure links its source and shows the date we last checked it. A figure
            without an official source is left out, and the page says so instead of estimating. When an institute takes a document
            down, the link goes to its Internet Archive copy and says so.
          </p>
          <p>
            <strong>Engineering colleges.</strong> NIT and IIT closing ranks are JoSAA&rsquo;s own opening and closing rank tables, as
            published on josaa.admissions.nic.in. Each page names the round. &ldquo;Not verified yet&rdquo; means we have not checked that
            figure against an official document, so we do not show one.
          </p>
          <p>
            <strong>AIIMS.</strong> MBBS closing ranks come from the Medical Counselling Committee&rsquo;s (MCC) round result PDFs, and
            each round links its own PDF.
          </p>
          <p>
            <strong>Exam dates.</strong> They come from the official exam websites. An exam&rsquo;s date stays blank until it is official,
            a date given only as a month is marked tentative, and dates can change. See the <A to="/exams">exam dates</A> and the{" "}
            <A to="/mba-resources/mba-exam-calendar-2027">MBA exam calendar 2027</A>.
          </p>
        </Block>

        <Block id="mba-tools" title="How do the CAT and MBA tools work?">
          <Tool to="/cat-score-calculator" name="CAT score calculator">
            <p>
              It reads your official response sheet from the link you paste, compares each response with the answer key and applies
              the official marking: +3 for a correct answer, −1 for a wrong MCQ and 0 for a wrong TITA answer. Your name and application
              number are never read, and nothing is stored.
            </p>
            <p>
              The result is your raw score. The CAT Centre normalises scores across slots, so your scorecard can differ. No official
              table maps a raw score to a percentile.
            </p>
          </Tool>
          <Tool to="/cat-percentile-predictor" name="CAT percentile predictor">
            <p>
              The estimate comes from published score-versus-percentile analyses of real CAT 2024 and CAT 2025 scorecards, which the
              ProCounsel team averaged into one table. Your score is placed on a straight line between the nearest rows. The page shows
              a range of ±4 marks overall, ±2 for VARC, ±4 for DILR and ±3 for QA, because the same percentile moved between years.
            </p>
            <p>It is a guide, not an official figure. The estimate is worked out in your browser, and your scores are not stored.</p>
          </Tool>
          <Tool to="/iim-call-predictor" name="IIM call predictor">
            <p>
              <strong>Official minimums.</strong> Your overall and sectional percentiles are compared with the minimums each IIM
              publishes for your category, PwD status and gender. A figure equal to the minimum meets it.
            </p>
            <p>
              <strong>Your composite, under each IIM&rsquo;s formula.</strong> The weights and point tables come from each IIM&rsquo;s
              admission policy. Where an IIM divides by a figure from the applicant pool, we divide by the maximum possible points
              instead, so the score is an upper bound. Parts that need data no student has are shown as not computable, never guessed.
            </p>
            <p>
              <strong>A band, not a probability.</strong> IIMs do not publish the composite at which calls stopped. Each IIM is labelled
              only as clearing its official minimums, below them, or &ldquo;can&rsquo;t tell&rdquo;, naming what is missing. It never says you
              will or will not get a call.
            </p>
          </Tool>
          <Tool to="/cat-college-predictor" name="CAT college predictor">
            <p>
              For each institute we take the most recent official admission policy we hold and look up the minimum CAT percentiles it
              publishes for your category and PwD status. Your overall and sectional percentiles are compared with those minimums.
              &ldquo;Unknown&rdquo; means the institute publishes no minimum for your category, we do not hold its policy, or a sectional
              percentile it needs is missing.
            </p>
            <p>
              These are minimum eligibility thresholds, not closing percentiles. Meeting them does not mean you will be shortlisted:
              each IIM then ranks candidates on a composite that also uses academics, work experience, diversity and later the WAT and
              interview. For other colleges, the Safer, Target and Dream tiers are rules from each college&rsquo;s published figure, not
              odds.
            </p>
          </Tool>
          <Tool to="/mba-fees-roi-calculator" name="MBA fees and ROI calculator">
            <p>
              It starts from official fees and past-batch median salaries, which you can change. EMI = P × r × (1 + r)<sup>n</sup> ÷ ((1
              + r)<sup>n</sup> − 1), and simple payback = total cost ÷ (expected annual salary ÷ 12). It does not include income tax.
              Past medians describe a past batch; they do not promise yours.
            </p>
          </Tool>
        </Block>

        <Block id="neet-jee-tools" title="How do the NEET, JEE and MHT-CET predictors work?">
          <Tool to="/neet-rank-predictor" name="NEET rank predictor">
            <p>
              It maps your NEET score against NEET 2025 marks-versus-rank data and shows a likely rank range. It is for guidance only.
            </p>
          </Tool>
          <Tool to="/neet-college-predictor" name="NEET college predictor">
            <p>
              It checks your rank, domicile state, category and college type against previous-year round-wise closing ranks compiled
              from public counselling sources. Ranks shown in green are parsed from a counselling authority&rsquo;s own document. The
              figures are indicative: verify every one with the official counselling authority before acting on it.
            </p>
          </Tool>
          <Tool to="/jee-rank-predictor" name="JEE Main rank predictor">
            <p>
              NTA normalises JEE Main scores across shifts, so the predictor asks how your shift felt as well as your marks. It then
              compares them with how marks, percentiles and ranks lined up in past results. NTA does not publish a marks-to-percentile
              table, so those figures come from published analyses. If our server cannot be reached, your browser estimates the rank
              as roughly (100 − percentile) × candidates ÷ 100. Only NTA&rsquo;s result is official.
            </p>
          </Tool>
          <Tool to="/jee-college-predictor" name="JEE college predictor">
            <p>
              It uses the closing ranks of the final JoSAA 2026 round for each institute and programme, matched to your category, home
              state and seat pool. A &ldquo;Safe&rdquo; result means the last round closed well beyond your rank, nothing more.
            </p>
          </Tool>
          <Tool to="/mhtcet-college-predictor" name="MHT-CET college predictor">
            <p>
              It uses your marks, percentile or rank with your category and branch choice, and labels each college high, medium or low
              chance from historical MHT-CET counselling data. It is for information only.
            </p>
          </Tool>
        </Block>

        <Block id="login" title="Why do the results need a login?">
          <p>
            Most tool results unlock after a free login with your mobile number and a one-time password. The NEET college predictor
            shows its list without a login; only its PDF download needs one.
          </p>
        </Block>

        <Block id="answer-keys" title="Are ProCounsel's answer keys official?">
          <p>
            No. The official provisional and final answer keys are published by the exam bodies (the CAT Centre on iimcat.ac.in, XLRI
            on xatonline.in). ProCounsel&rsquo;s CAT answer key is unofficial: questions recalled by candidates and solved by our team. Its
            answers are shown after a free login.
          </p>
        </Block>

        <Block id="partners" title="What are ProCounsel's partner colleges?">
          <p>
            Partner colleges are institutes ProCounsel works with on admissions. They appear in the &ldquo;Admissions open at our
            partner colleges&rdquo; strips and cards, with an Apply button. Being a partner does not change any figure we show: a
            partner&rsquo;s fees, cut-offs and dates come from its own official documents, the same as every other college.
          </p>
        </Block>

        <Block id="reviews" title="How are ratings and reviews handled?">
          <p>
            A counsellor shows a star rating only after students have rated them; a new counsellor shows no stars. College posts and
            reviews are checked by the ProCounsel team before they appear. Phone numbers, e-mail addresses and links are removed, and
            the writer&rsquo;s name is never shown.
          </p>
        </Block>

        <Block id="limits" title="What can these tools not tell you?">
          <p>
            Cut-offs change every year with the number of seats and applicants. A predictor cannot promise a call, a seat or a salary,
            and ProCounsel never promises admission: the institute decides. Check dates and rules on the official website before you
            apply or fill choices.
          </p>
          <p>
            Found a figure that does not match its official source? Tell us through the <A to="/contact">contact page</A> and we will
            check it against the document.
          </p>
        </Block>
      </div>
    </main>
  );
}
