import ExamCollegePredictor from "@/components/predictors/ExamCollegePredictor";
import { CUET_PG, type ExamPredictorData } from "@/content/examPredictors";
import data from "@/data/examPredictors/cuet-pg.json";

export default function CuetPgCollegePredictor() {
  return <ExamCollegePredictor config={CUET_PG} data={data as ExamPredictorData} />;
}
