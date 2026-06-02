import { ENDPOINTS } from "../../api/endpoints";

export const engagementModelConfig = {
  favorites: {
    title: "Favorites",
    endpoint: ENDPOINTS.ENGAGEMENT_ADMIN_FAVORITES,
    listFields: ["user", "car"],
    fields: [
      { name: "user", required: true, type: "select", optionsEndpoint: ENDPOINTS.USERS, optionLabelKey: "email" },
      { name: "car", required: true, type: "select", optionsEndpoint: ENDPOINTS.CARS, optionLabelKey: "title" },
      { name: "created_at", type: "datetime", readOnly: true },
    ],
  },
  compare: {
    title: "Compare",
    endpoint: ENDPOINTS.ENGAGEMENT_ADMIN_COMPARE,
    listFields: ["user", "car"],
    fields: [
      { name: "user", required: true, type: "select", optionsEndpoint: ENDPOINTS.USERS, optionLabelKey: "email" },
      { name: "car", required: true, type: "select", optionsEndpoint: ENDPOINTS.CARS, optionLabelKey: "title" },
      { name: "created_at", type: "datetime", readOnly: true },
    ],
  },
  compareHistory: {
    title: "Comparison History",
    endpoint: ENDPOINTS.ENGAGEMENT_ADMIN_COMPARE_HISTORY,
    listFields: ["user", "car"],
    fields: [
      { name: "user", required: true, type: "select", optionsEndpoint: ENDPOINTS.USERS, optionLabelKey: "email" },
      { name: "car", required: true, type: "select", optionsEndpoint: ENDPOINTS.CARS, optionLabelKey: "title" },
      { name: "viewed_at", type: "datetime", readOnly: true },
    ],
  },
  compareSessions: {
    title: "Comparison Sessions",
    endpoint: ENDPOINTS.ENGAGEMENT_ADMIN_COMPARE_SESSIONS,
    listFields: ["title", "user", "car_a", "car_b"],
    fields: [
      { name: "user", required: true, type: "select", optionsEndpoint: ENDPOINTS.USERS, optionLabelKey: "email" },
      { name: "car_a", required: true, type: "select", optionsEndpoint: ENDPOINTS.CARS, optionLabelKey: "title" },
      { name: "car_b", required: true, type: "select", optionsEndpoint: ENDPOINTS.CARS, optionLabelKey: "title" },
      { name: "title", required: true },
      { name: "created_at", type: "datetime", readOnly: true },
    ],
  },
};
