import ExamCollegePredictor from "@/components/predictors/ExamCollegePredictor";
import { MAH_MBA_CET, type ExamPredictorData } from "@/content/examPredictors";
import data from "@/data/examPredictors/mah-mba-cet.json";

export default function MahMbaCetCollegePredictor() {
  return <ExamCollegePredictor config={MAH_MBA_CET} data={data as ExamPredictorData} />;
}
