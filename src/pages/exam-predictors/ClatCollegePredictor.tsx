import ExamCollegePredictor from "@/components/predictors/ExamCollegePredictor";
import { CLAT, type ExamPredictorData } from "@/content/examPredictors";
import data from "@/data/examPredictors/clat.json";

export default function ClatCollegePredictor() {
  return <ExamCollegePredictor config={CLAT} data={data as ExamPredictorData} />;
}
