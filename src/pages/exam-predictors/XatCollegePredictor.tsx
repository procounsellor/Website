import ExamCollegePredictor from "@/components/predictors/ExamCollegePredictor";
import { XAT, type ExamPredictorData } from "@/content/examPredictors";
import data from "@/data/examPredictors/xat.json";

export default function XatCollegePredictor() {
  return <ExamCollegePredictor config={XAT} data={data as ExamPredictorData} />;
}
