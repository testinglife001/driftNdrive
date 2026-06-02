import AutomobileAction from "./AutomobileAction";
import { regenerateContent } from "../../api/automobile";

export default function AutomobileRegenerate() {
  return (
    <AutomobileAction
      title="AI Regeneration"
      actionLabel="Regenerate Content"
      actionFn={regenerateContent}
    />
  );
}
