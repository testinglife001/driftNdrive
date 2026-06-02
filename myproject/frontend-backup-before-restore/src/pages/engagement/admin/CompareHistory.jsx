import ModelAdmin from "../../../components/admin/ModelAdmin";
import { engagementModelConfig } from "../adminConfig";

export default function EngagementCompareHistory() {
  const config = engagementModelConfig.compareHistory;
  return (
    <ModelAdmin
      title={config.title}
      endpoint={config.endpoint}
      fields={config.fields}
      listFields={config.listFields}
    />
  );
}
