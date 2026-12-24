import ExamCollegePredictor from "@/components/predictors/ExamCollegePredictor";
import { MH_CET_LAW, type ExamPredictorData } from "@/content/examPredictors";
import data from "@/data/examPredictors/mh-cet-law.json";

export default function MhCetLawCollegePredictor() {
  return <ExamCollegePredictor config={MH_CET_LAW} data={data as ExamPredictorData} />;
}
