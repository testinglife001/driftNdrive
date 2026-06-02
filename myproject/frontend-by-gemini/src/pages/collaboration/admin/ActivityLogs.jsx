import ModelAdmin from "../../../components/admin/ModelAdmin";
import { collaborationModelConfig } from "../adminConfig";

export default function CollaborationActivityLogs() {
  const config = collaborationModelConfig.activityLogs;
  return (
    <ModelAdmin
      title={config.title}
      endpoint={config.endpoint}
      fields={config.fields}
      listFields={config.listFields}
    />
  );
}
