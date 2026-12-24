import ExamCollegePredictor from "@/components/predictors/ExamCollegePredictor";
import { CUET_UG, type ExamPredictorData } from "@/content/examPredictors";
import data from "@/data/examPredictors/cuet-ug.json";

export default function CuetUgCollegePredictor() {
  return <ExamCollegePredictor config={CUET_UG} data={data as ExamPredictorData} />;
}
