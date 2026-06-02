import AutomobileAction from "./AutomobileAction";
import { fullAuto } from "../../api/automobile";

export default function AutomobileFullAuto() {
  return (
    <AutomobileAction
      title="Full Auto Pipeline"
      actionLabel="Start Full Auto"
      actionFn={fullAuto}
    />
  );
}
