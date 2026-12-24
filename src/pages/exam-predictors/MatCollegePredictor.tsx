import ExamCollegePredictor from "@/components/predictors/ExamCollegePredictor";
import { MAT, type ExamPredictorData } from "@/content/examPredictors";
import data from "@/data/examPredictors/mat.json";

export default function MatCollegePredictor() {
  return <ExamCollegePredictor config={MAT} data={data as ExamPredictorData} />;
}
