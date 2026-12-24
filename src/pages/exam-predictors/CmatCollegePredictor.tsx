import ExamCollegePredictor from "@/components/predictors/ExamCollegePredictor";
import { CMAT, type ExamPredictorData } from "@/content/examPredictors";
import data from "@/data/examPredictors/cmat.json";

export default function CmatCollegePredictor() {
  return <ExamCollegePredictor config={CMAT} data={data as ExamPredictorData} />;
}
