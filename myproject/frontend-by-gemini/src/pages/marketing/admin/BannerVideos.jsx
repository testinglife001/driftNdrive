import ModelAdmin from "../../../components/admin/ModelAdmin";
import { marketingModelConfig } from "../adminConfig";

export default function MarketingBannerVideos() {
  const config = marketingModelConfig.bannerVideos;
  return (
    <ModelAdmin
      title={config.title}
      endpoint={config.endpoint}
      fields={config.fields}
      listFields={config.listFields}
    />
  );
}
