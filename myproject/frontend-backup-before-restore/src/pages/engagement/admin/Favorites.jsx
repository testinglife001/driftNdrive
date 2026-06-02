import ModelAdmin from "../../../components/admin/ModelAdmin";
import { engagementModelConfig } from "../adminConfig";

export default function EngagementFavorites() {
  const config = engagementModelConfig.favorites;
  return (
    <ModelAdmin
      title={config.title}
      endpoint={config.endpoint}
      fields={config.fields}
      listFields={config.listFields}
    />
  );
}
