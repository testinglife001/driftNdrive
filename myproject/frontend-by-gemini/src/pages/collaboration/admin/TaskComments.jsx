import ModelAdmin from "../../../components/admin/ModelAdmin";
import { collaborationModelConfig } from "../adminConfig";

export default function CollaborationTaskComments() {
  const config = collaborationModelConfig.taskComments;
  return (
    <ModelAdmin
      title={config.title}
      endpoint={config.endpoint}
      fields={config.fields}
      listFields={config.listFields}
    />
  );
}
