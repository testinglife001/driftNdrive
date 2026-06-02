import AutomobileAction from "./AutomobileAction";
import { generateSlideshow } from "../../api/automobile";

export default function AutomobileGenerateSlideshow() {
  return (
    <AutomobileAction
      title="Slideshow Generation"
      actionLabel="Generate Slideshow"
      actionFn={generateSlideshow}
    />
  );
}
