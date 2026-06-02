import AutomobileAction from "./AutomobileAction";
import { generateContent } from "../../api/automobile";

export default function AutomobileGenerate() {
  return (
    <AutomobileAction
      title="AI Generation"
      actionLabel="Generate Content"
      actionFn={generateContent}
    />
  );
}
