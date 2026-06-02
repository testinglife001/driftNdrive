import ModelAdmin from "../../../components/admin/ModelAdmin";
import { collaborationModelConfig } from "../adminConfig";

export default function CollaborationWorkspaceRoles() {
  const config = collaborationModelConfig.workspaceRoles;
  return (
    <ModelAdmin
      title={config.title}
      endpoint={config.endpoint}
      fields={config.fields}
      listFields={config.listFields}
    />
  );
}
