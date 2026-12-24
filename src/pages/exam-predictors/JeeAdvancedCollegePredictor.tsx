import ExamCollegePredictor from "@/components/predictors/ExamCollegePredictor";
import { JEE_ADVANCED, type ExamPredictorData } from "@/content/examPredictors";
import data from "@/data/examPredictors/jee-advanced.json";

export default function JeeAdvancedCollegePredictor() {
  return <ExamCollegePredictor config={JEE_ADVANCED} data={data as ExamPredictorData} />;
}
