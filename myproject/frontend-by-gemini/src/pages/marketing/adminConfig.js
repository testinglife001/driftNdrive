import { ENDPOINTS } from "../../api/endpoints";

export const fuelOptions = [
  { value: "petrol", label: "Petrol" },
  { value: "hybrid", label: "Hybrid" },
  { value: "diesel", label: "Diesel" },
  { value: "electric", label: "Electric" },
];

export const driveOptions = [
  { value: "2wd", label: "2WD" },
  { value: "4wd", label: "4WD" },
  { value: "awd", label: "AWD" },
];

export const transmissionOptions = [
  { value: "automatic", label: "Automatic" },
  { value: "cvt", label: "CVT Automatic" },
  { value: "ecvt", label: "E-CVT" },
  { value: "fat", label: "FAT Automatic" },
  { value: "manual", label: "Manual" },
];

export const auctionGradeOptions = [
  { value: "6", label: "6 - Near Brand New" },
  { value: "5", label: "5 - Excellent" },
  { value: "4.5", label: "4.5 - Very Good" },
  { value: "4", label: "4 - Good" },
  { value: "3.5", label: "3.5" },
  { value: "3", label: "3 - Average" },
  { value: "R", label: "R - Repaired/Repainted" },
  { value: "non", label: "Non-Auction" },
];

export const stockStatusOptions = [
  { value: "ready", label: "Ready / At Showroom" },
  { value: "on_way", label: "On the Way" },
  { value: "waiting", label: "Waiting for Shipment" },
  { value: "prebooking", label: "Pre-booking Open" },
];

export const toneOptions = [
  { value: "standard", label: "Standard" },
  { value: "vip", label: "VIP / Luxury" },
  { value: "seo", label: "SEO / Search-Style" },
  { value: "urgent", label: "Urgent / Deal" },
];

export const languageOptions = [
  { value: "mixed", label: "Bangla + English" },
  { value: "english", label: "English Only" },
  { value: "bangla", label: "Bangla Only" },
];

export const postStatusOptions = [
  { value: "draft", label: "Draft" },
  { value: "processing", label: "Processing" },
  { value: "ready", label: "Ready" },
  { value: "scheduled", label: "Scheduled" },
  { value: "posted", label: "Posted" },
  { value: "failed", label: "Failed" },
];

export const storyTypeOptions = [
  { value: "photo", label: "Photo" },
  { value: "video", label: "Video" },
];

export const storyStatusOptions = [
  { value: "draft", label: "Draft" },
  { value: "processing", label: "Processing" },
  { value: "published", label: "Published" },
  { value: "failed", label: "Failed" },
];

export const reelStatusOptions = [
  { value: "draft", label: "Draft" },
  { value: "uploading", label: "Uploading" },
  { value: "processing", label: "Processing" },
  { value: "published", label: "Published" },
  { value: "failed", label: "Failed" },
];

export const bannerStatusOptions = [
  { value: "draft", label: "Draft" },
  { value: "processing", label: "Processing" },
  { value: "published", label: "Published" },
  { value: "failed", label: "Failed" },
];

export const adObjectiveOptions = [
  { value: "OUTCOME_TRAFFIC", label: "Traffic" },
  { value: "OUTCOME_ENGAGEMENT", label: "Engagement" },
  { value: "OUTCOME_LEADS", label: "Lead Generation" },
  { value: "OUTCOME_AWARENESS", label: "Brand Awareness" },
  { value: "OUTCOME_SALES", label: "Sales" },
];

export const adStatusOptions = [
  { value: "draft", label: "Draft" },
  { value: "active", label: "Active" },
  { value: "paused", label: "Paused" },
  { value: "completed", label: "Completed" },
  { value: "failed", label: "Failed" },
];

export const listingAvailabilityOptions = [
  { value: "in stock", label: "In Stock" },
  { value: "available for order", label: "Available for Order" },
  { value: "out of stock", label: "Out of Stock" },
];

export const listingConditionOptions = [
  { value: "used", label: "Used" },
  { value: "refurbished", label: "Refurbished" },
  { value: "new", label: "New" },
];

export const listingStatusOptions = [
  { value: "pending", label: "Pending" },
  { value: "synced", label: "Synced" },
  { value: "failed", label: "Failed" },
  { value: "deleted", label: "Deleted" },
];

export const groupStatusOptions = [
  { value: "pending", label: "Pending" },
  { value: "posted", label: "Posted manually" },
  { value: "skipped", label: "Skipped" },
];

export const viewAngleOptions = [
  { value: "front", label: "Front View" },
  { value: "rear", label: "Rear View" },
  { value: "side", label: "Side View" },
  { value: "interior", label: "Interior" },
  { value: "engine", label: "Engine Compartment" },
  { value: "360cam", label: "360 Camera Display" },
  { value: "other", label: "Other" },
];

export const marketingModelConfig = {
  facebookPages: {
    title: "Facebook Pages",
    endpoint: ENDPOINTS.MARKETING_ADMIN_FACEBOOK_PAGES,
    listFields: ["name", "page_id", "active"],
    fields: [
      { name: "name", required: true },
      { name: "page_id", required: true },
      { name: "page_name" },
      { name: "user_access_token", type: "textarea", rows: 3, required: true },
      { name: "page_access_token", type: "textarea", rows: 3 },
      { name: "token_expires_at", type: "datetime" },
      { name: "instagram_business_id" },
      { name: "active", type: "checkbox" },
      { name: "last_error", type: "textarea", rows: 3 },
    ],
  },
  products: {
    title: "Products",
    endpoint: ENDPOINTS.MARKETING_ADMIN_PRODUCTS,
    listFields: ["name", "brand", "model_year", "price"],
    fields: [
      { name: "name", required: true },
      { name: "slug" },
      { name: "brand" },
      { name: "model_year" },
      { name: "grade" },
      { name: "color" },
      { name: "interior_color" },
      { name: "stock_code" },
      { name: "chassis_number" },
      { name: "reference" },
      { name: "price" },
      { name: "engine" },
      { name: "horsepower" },
      { name: "fuel_type", type: "select", options: fuelOptions },
      { name: "transmission", type: "select", options: transmissionOptions },
      { name: "drive_type", type: "select", options: driveOptions },
      { name: "mileage" },
      { name: "fuel_economy" },
      { name: "body_type" },
      { name: "seating" },
      { name: "wheel_size" },
      { name: "airbags" },
      { name: "infotainment" },
      { name: "safety_systems" },
      { name: "auction_grade", type: "select", options: auctionGradeOptions },
      { name: "stock_status", type: "select", options: stockStatusOptions },
      { name: "features", type: "textarea", rows: 3 },
      { name: "special_offers", type: "textarea", rows: 3 },
      { name: "target_audience" },
      { name: "post_tone", type: "select", options: toneOptions },
      { name: "post_language", type: "select", options: languageOptions },
      { name: "category" },
      { name: "location" },
      { name: "review_text", type: "textarea", rows: 4 },
      { name: "image_url" },
      { name: "created_at", type: "datetime", readOnly: true },
      { name: "updated_at", type: "datetime", readOnly: true },
    ],
  },
  productImages: {
    title: "Product Images",
    endpoint: ENDPOINTS.MARKETING_ADMIN_PRODUCT_IMAGES,
    listFields: ["product", "view_angle", "order"],
    fields: [
      { name: "product", required: true, type: "select", optionsEndpoint: ENDPOINTS.MARKETING_ADMIN_PRODUCTS, optionLabelKey: "name" },
      { name: "image", type: "file" },
      { name: "image_url" },
      { name: "view_angle", type: "select", options: viewAngleOptions },
      { name: "order", type: "number" },
      { name: "title" },
      { name: "alt_text" },
      { name: "meta_description", type: "textarea", rows: 3 },
      { name: "caption" },
    ],
  },
  generatedPosts: {
    title: "Generated Posts",
    endpoint: ENDPOINTS.MARKETING_ADMIN_GENERATED_POSTS,
    listFields: ["product", "status", "version"],
    fields: [
      { name: "product", required: true, type: "select", optionsEndpoint: ENDPOINTS.MARKETING_ADMIN_PRODUCTS, optionLabelKey: "name" },
      { name: "facebook_pages", type: "multiselect", optionsEndpoint: ENDPOINTS.MARKETING_ADMIN_FACEBOOK_PAGES, optionLabelKey: "name" },
      { name: "slug" },
      { name: "version", type: "number" },
      { name: "caption", type: "textarea", rows: 3 },
      { name: "short_ad", type: "textarea", rows: 3 },
      { name: "hashtags", type: "textarea", rows: 2 },
      { name: "seo_keywords", type: "textarea", rows: 2 },
      { name: "cta" },
      { name: "emojis" },
      { name: "emotion_trigger_words", type: "textarea", rows: 2 },
      { name: "audience_focus", type: "textarea", rows: 2 },
      { name: "status", type: "select", options: postStatusOptions },
      { name: "scheduled_time", type: "datetime" },
      { name: "facebook_post_id" },
      { name: "facebook_post_url" },
      { name: "instagram_post_id" },
      { name: "instagram_post_url" },
      { name: "created_at", type: "datetime", readOnly: true },
      { name: "updated_at", type: "datetime", readOnly: true },
    ],
  },
  postImages: {
    title: "Post Images",
    endpoint: ENDPOINTS.MARKETING_ADMIN_POST_IMAGES,
    listFields: ["post", "order"],
    fields: [
      { name: "post", required: true, type: "select", optionsEndpoint: ENDPOINTS.MARKETING_ADMIN_GENERATED_POSTS, optionLabelKey: "slug" },
      { name: "image", type: "file" },
      { name: "image_url" },
      { name: "alt_text" },
      { name: "meta_description", type: "textarea", rows: 3 },
      { name: "order", type: "number" },
    ],
  },
  facebookStories: {
    title: "Facebook Stories",
    endpoint: ENDPOINTS.MARKETING_ADMIN_FACEBOOK_STORIES,
    listFields: ["product", "story_type", "status"],
    fields: [
      { name: "product", type: "select", optionsEndpoint: ENDPOINTS.MARKETING_ADMIN_PRODUCTS, optionLabelKey: "name" },
      { name: "facebook_page", required: true, type: "select", optionsEndpoint: ENDPOINTS.MARKETING_ADMIN_FACEBOOK_PAGES, optionLabelKey: "name" },
      { name: "slug" },
      { name: "version", type: "number" },
      { name: "story_type", type: "select", options: storyTypeOptions },
      { name: "media_url" },
      { name: "caption", type: "textarea", rows: 3 },
      { name: "link_url" },
      { name: "post_suggestion", type: "textarea", rows: 2 },
      { name: "status", type: "select", options: storyStatusOptions },
      { name: "fb_story_id" },
      { name: "ig_story_id" },
      { name: "ig_story_url" },
      { name: "error_message", type: "textarea", rows: 2 },
      { name: "scheduled_for", type: "datetime" },
      { name: "published_at", type: "datetime" },
      { name: "created_at", type: "datetime", readOnly: true },
    ],
  },
  facebookReels: {
    title: "Facebook Reels",
    endpoint: ENDPOINTS.MARKETING_ADMIN_FACEBOOK_REELS,
    listFields: ["product", "status", "version"],
    fields: [
      { name: "product", type: "select", optionsEndpoint: ENDPOINTS.MARKETING_ADMIN_PRODUCTS, optionLabelKey: "name" },
      { name: "facebook_page", required: true, type: "select", optionsEndpoint: ENDPOINTS.MARKETING_ADMIN_FACEBOOK_PAGES, optionLabelKey: "name" },
      { name: "slug" },
      { name: "version", type: "number" },
      { name: "video_url" },
      { name: "description", type: "textarea", rows: 3 },
      { name: "thumbnail_url" },
      { name: "post_suggestion", type: "textarea", rows: 2 },
      { name: "status", type: "select", options: reelStatusOptions },
      { name: "fb_video_id" },
      { name: "fb_reel_id" },
      { name: "fb_reel_url" },
      { name: "ig_reel_id" },
      { name: "ig_reel_url" },
      { name: "youtube_title" },
      { name: "youtube_description", type: "textarea", rows: 3 },
      { name: "yt_video_id" },
      { name: "yt_video_url" },
      { name: "error_message", type: "textarea", rows: 2 },
      { name: "scheduled_for", type: "datetime" },
      { name: "published_at", type: "datetime" },
      { name: "created_at", type: "datetime", readOnly: true },
    ],
  },
  bannerVideos: {
    title: "Banner Videos",
    endpoint: ENDPOINTS.MARKETING_ADMIN_BANNER_VIDEOS,
    listFields: ["product", "status", "version"],
    fields: [
      { name: "product", required: true, type: "select", optionsEndpoint: ENDPOINTS.MARKETING_ADMIN_PRODUCTS, optionLabelKey: "name" },
      { name: "facebook_page", required: true, type: "select", optionsEndpoint: ENDPOINTS.MARKETING_ADMIN_FACEBOOK_PAGES, optionLabelKey: "name" },
      { name: "slug" },
      { name: "version", type: "number" },
      { name: "video_url" },
      { name: "banner_image", type: "file" },
      { name: "poster_url" },
      { name: "ai_prompt", type: "textarea", rows: 2 },
      { name: "caption", type: "textarea", rows: 2 },
      { name: "status", type: "select", options: bannerStatusOptions },
      { name: "fb_post_id" },
      { name: "fb_post_url" },
      { name: "youtube_title" },
      { name: "youtube_description", type: "textarea", rows: 3 },
      { name: "yt_video_id" },
      { name: "yt_video_url" },
      { name: "error_message", type: "textarea", rows: 2 },
      { name: "created_at", type: "datetime", readOnly: true },
    ],
  },
  adAccounts: {
    title: "Ad Accounts",
    endpoint: ENDPOINTS.MARKETING_ADMIN_AD_ACCOUNTS,
    listFields: ["name", "ad_account_id", "active"],
    fields: [
      { name: "name", required: true },
      { name: "ad_account_id", required: true },
      { name: "app_id", required: true },
      { name: "app_secret", required: true },
      { name: "access_token", type: "textarea", rows: 3, required: true },
      { name: "active", type: "checkbox" },
    ],
  },
  adCampaigns: {
    title: "Ad Campaigns",
    endpoint: ENDPOINTS.MARKETING_ADMIN_AD_CAMPAIGNS,
    listFields: ["product", "status", "objective"],
    fields: [
      { name: "product", required: true, type: "select", optionsEndpoint: ENDPOINTS.MARKETING_ADMIN_PRODUCTS, optionLabelKey: "name" },
      { name: "ad_account", required: true, type: "select", optionsEndpoint: ENDPOINTS.MARKETING_ADMIN_AD_ACCOUNTS, optionLabelKey: "name" },
      { name: "generated_post", type: "select", optionsEndpoint: ENDPOINTS.MARKETING_ADMIN_GENERATED_POSTS, optionLabelKey: "slug" },
      { name: "slug" },
      { name: "version", type: "number" },
      { name: "name" },
      { name: "objective", type: "select", options: adObjectiveOptions },
      { name: "daily_budget", type: "number" },
      { name: "start_time", type: "datetime" },
      { name: "end_time", type: "datetime" },
      { name: "ad_headline" },
      { name: "ad_body", type: "textarea", rows: 3 },
      { name: "ad_description" },
      { name: "cta_button" },
      { name: "target_location" },
      { name: "target_age_min", type: "number" },
      { name: "target_age_max", type: "number" },
      { name: "target_interests", type: "textarea", rows: 2 },
      { name: "status", type: "select", options: adStatusOptions },
      { name: "fb_campaign_id" },
      { name: "fb_adset_id" },
      { name: "fb_ad_id" },
      { name: "fb_creative_id" },
      { name: "error_message", type: "textarea", rows: 2 },
      { name: "created_at", type: "datetime", readOnly: true },
      { name: "updated_at", type: "datetime", readOnly: true },
    ],
  },
  facebookCatalogs: {
    title: "Facebook Catalogs",
    endpoint: ENDPOINTS.MARKETING_ADMIN_FACEBOOK_CATALOGS,
    listFields: ["name", "catalog_id", "active"],
    fields: [
      { name: "name", required: true },
      { name: "catalog_id", required: true },
      { name: "access_token", type: "textarea", rows: 3, required: true },
      { name: "active", type: "checkbox" },
    ],
  },
  catalogListings: {
    title: "Catalog Listings",
    endpoint: ENDPOINTS.MARKETING_ADMIN_CATALOG_LISTINGS,
    listFields: ["product", "status", "availability"],
    fields: [
      { name: "product", required: true, type: "select", optionsEndpoint: ENDPOINTS.MARKETING_ADMIN_PRODUCTS, optionLabelKey: "name" },
      { name: "catalog", required: true, type: "select", optionsEndpoint: ENDPOINTS.MARKETING_ADMIN_FACEBOOK_CATALOGS, optionLabelKey: "name" },
      { name: "slug" },
      { name: "version", type: "number" },
      { name: "fb_item_id" },
      { name: "fb_item_url" },
      { name: "title" },
      { name: "description", type: "textarea", rows: 3 },
      { name: "price_bdt" },
      { name: "image_url" },
      { name: "image_alt_text" },
      { name: "availability", type: "select", options: listingAvailabilityOptions },
      { name: "condition", type: "select", options: listingConditionOptions },
      { name: "url" },
      { name: "status", type: "select", options: listingStatusOptions },
      { name: "synced_at", type: "datetime" },
      { name: "created_at", type: "datetime", readOnly: true },
    ],
  },
  facebookGroups: {
    title: "Facebook Groups",
    endpoint: ENDPOINTS.MARKETING_ADMIN_FACEBOOK_GROUPS,
    listFields: ["name", "group_id", "active"],
    fields: [
      { name: "name", required: true },
      { name: "group_id" },
      { name: "group_url", required: true },
      { name: "notes" },
      { name: "post_as_page", type: "checkbox" },
      { name: "active", type: "checkbox" },
    ],
  },
  groupPostQueue: {
    title: "Group Post Queue",
    endpoint: ENDPOINTS.MARKETING_ADMIN_GROUP_POST_QUEUE,
    listFields: ["product", "group", "status"],
    fields: [
      { name: "product", required: true, type: "select", optionsEndpoint: ENDPOINTS.MARKETING_ADMIN_PRODUCTS, optionLabelKey: "name" },
      { name: "group", required: true, type: "select", optionsEndpoint: ENDPOINTS.MARKETING_ADMIN_FACEBOOK_GROUPS, optionLabelKey: "name" },
      { name: "generated_post", type: "select", optionsEndpoint: ENDPOINTS.MARKETING_ADMIN_GENERATED_POSTS, optionLabelKey: "slug" },
      { name: "slug" },
      { name: "version", type: "number" },
      { name: "post_text", type: "textarea", rows: 3 },
      { name: "status", type: "select", options: groupStatusOptions },
      { name: "scheduled_for", type: "datetime" },
      { name: "posted_at", type: "datetime" },
      { name: "notes", type: "textarea", rows: 2 },
      { name: "created_at", type: "datetime", readOnly: true },
    ],
  },
};
