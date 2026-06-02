import ModelAdmin from "../../../components/admin/ModelAdmin";
import { marketingModelConfig } from "../adminConfig";

export default function MarketingCatalogListings() {
  const config = marketingModelConfig.catalogListings;
  return (
    <ModelAdmin
      title={config.title}
      endpoint={config.endpoint}
      fields={config.fields}
      listFields={config.listFields}
    />
  );
}
