import ModelAdmin from "../../../components/admin/ModelAdmin";
import { engagementModelConfig } from "../adminConfig";

export default function EngagementCompareSessions() {
  const config = engagementModelConfig.compareSessions;
  return (
    <ModelAdmin
      title={config.title}
      endpoint={config.endpoint}
      fields={config.fields}
      listFields={config.listFields}
    />
  );
}
