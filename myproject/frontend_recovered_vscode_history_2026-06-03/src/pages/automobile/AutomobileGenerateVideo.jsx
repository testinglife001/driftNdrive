import AutomobileAction from "./AutomobileAction";
import { generateVideo } from "../../api/automobile";

export default function AutomobileGenerateVideo() {
  return (
    <AutomobileAction
      title="Video Generation"
      actionLabel="Generate Video"
      actionFn={generateVideo}
    />
  );
}
