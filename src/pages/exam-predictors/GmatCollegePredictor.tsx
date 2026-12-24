import ExamCollegePredictor from "@/components/predictors/ExamCollegePredictor";
import { GMAT, type ExamPredictorData } from "@/content/examPredictors";
import data from "@/data/examPredictors/gmat.json";

export default function GmatCollegePredictor() {
  return <ExamCollegePredictor config={GMAT} data={data as ExamPredictorData} />;
}
