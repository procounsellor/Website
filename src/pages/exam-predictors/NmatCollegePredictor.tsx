import ExamCollegePredictor from "@/components/predictors/ExamCollegePredictor";
import { NMAT, type ExamPredictorData } from "@/content/examPredictors";
import data from "@/data/examPredictors/nmat.json";

export default function NmatCollegePredictor() {
  return <ExamCollegePredictor config={NMAT} data={data as ExamPredictorData} />;
}
