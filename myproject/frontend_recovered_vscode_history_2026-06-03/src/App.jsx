import { Routes, Route, Navigate, useLocation } from "react-router-dom";
import { AuthProvider, useAuth } from "./context/AuthContext";
import { TourProvider } from "./components/tour/TourProvider";
import { AnimatePresence, motion } from "framer-motion";
import { Toaster } from "react-hot-toast";

// Layouts
import MainLayout from "./components/layout/MainLayout";
import DashboardLayout from "./components/layout/DashboardLayout";
import AutomobileLayout from "./components/layout/AutomobileLayout";
import CarsLayout from "./components/layout/CarsLayout";
import MarketingLayout from "./components/layout/MarketingLayout";
import VehicleAdsLayout from "./components/layout/VehicleAdsLayout";
import AutomationLayout from "./components/layout/AutomationLayout";
import SocialLayout from "./components/layout/SocialLayout";
import SocialDashboardLayout from "./components/layout/SocialDashboardLayout";

// Public Pages
import Home from "./pages/public/Home";
import InventoryList from "./pages/public/InventoryList";
import CarDetail from "./pages/cars/CarDetail";
import Login from "./pages/auth/Login";
import Register from "./pages/auth/Register";
import SocialEnterprisePreview from "./pages/public/SocialEnterprisePreview";

// Dashboard Pages
import DashboardHome from "./pages/dashboard/DashboardHome";
import UserProfile from "./pages/dashboard/UserProfile";
import Favorites from "./pages/dashboard/Favorites";
import CompareCars from "./pages/dashboard/CompareCars";
import MyListings from "./pages/dashboard/MyListings";
import AddCarForm from "./pages/dashboard/AddCarForm";
import EditCarForm from "./pages/dashboard/EditCarForm";
import MarketingHub from "./pages/marketing/MarketingHub";
import MarketingProductDetail from "./pages/marketing/MarketingProductDetail";
import GroupBlaster from "./pages/marketing/GroupBlaster";
import MarketingAdmin from "./pages/marketing/MarketingAdmin";
import MarketingAdminLayout from "./pages/marketing/MarketingAdminLayout";
import MarketingFacebookPages from "./pages/marketing/admin/FacebookPages";
import MarketingProducts from "./pages/marketing/admin/Products";
import MarketingProductImages from "./pages/marketing/admin/ProductImages";
import MarketingGeneratedPosts from "./pages/marketing/admin/GeneratedPosts";
import MarketingPostImages from "./pages/marketing/admin/PostImages";
import MarketingStories from "./pages/marketing/admin/Stories";
import MarketingReels from "./pages/marketing/admin/Reels";
import MarketingBannerVideos from "./pages/marketing/admin/BannerVideos";
import MarketingAdAccounts from "./pages/marketing/admin/AdAccounts";
import MarketingAdCampaigns from "./pages/marketing/admin/AdCampaigns";
import MarketingCatalogs from "./pages/marketing/admin/Catalogs";
import MarketingCatalogListings from "./pages/marketing/admin/CatalogListings";
import MarketingFacebookGroups from "./pages/marketing/admin/FacebookGroups";
import MarketingGroupPostQueue from "./pages/marketing/admin/GroupPostQueue";
import AdGenerator from "./pages/vehicle_ads/AdGenerator";
import AdPreview from "./pages/vehicle_ads/AdPreview";
import VehicleAds from "./pages/vehicle_ads/VehicleAds";
import VehicleAdsList from "./pages/vehicle_ads/VehicleAdsList";
import VehicleAdCreate from "./pages/vehicle_ads/VehicleAdCreate";
import VehicleAdDetail from "./pages/vehicle_ads/VehicleAdDetail";
import LeadList from "./pages/leads/LeadList";
import LeadAdmin from "./pages/leads/LeadAdmin";
import ComparisonHistory from "./pages/dashboard/ComparisonHistory";
import CollaborationAdmin from "./pages/collaboration/CollaborationAdmin";
import CollaborationAdminLayout from "./pages/collaboration/CollaborationAdminLayout";
import CollaborationOrganizations from "./pages/collaboration/admin/Organizations";
import CollaborationWorkspaces from "./pages/collaboration/admin/Workspaces";
import CollaborationWorkspaceRoles from "./pages/collaboration/admin/WorkspaceRoles";
import CollaborationTeamMembers from "./pages/collaboration/admin/TeamMembers";
import CollaborationWorkspaceInvites from "./pages/collaboration/admin/WorkspaceInvites";
import CollaborationTasks from "./pages/collaboration/admin/Tasks";
import CollaborationTaskComments from "./pages/collaboration/admin/TaskComments";
import CollaborationActivityLogs from "./pages/collaboration/admin/ActivityLogs";
import EngagementAdmin from "./pages/engagement/EngagementAdmin";
import EngagementAdminLayout from "./pages/engagement/EngagementAdminLayout";
import EngagementFavorites from "./pages/engagement/admin/Favorites";
import EngagementCompare from "./pages/engagement/admin/Compare";
import EngagementCompareHistory from "./pages/engagement/admin/CompareHistory";
import EngagementCompareSessions from "./pages/engagement/admin/CompareSessions";

// Social Media Manager
import { SocialProvider } from "./context/SocialContext";
import SocialDashboard from "./pages/social/SocialDashboard";
import SocialAccountsManager from "./pages/social/SocialAccountsManager";
import SocialPostPage from "./pages/social/SocialPostPage";
import SocialPostCreate from "./pages/social/SocialPostCreate";
import SocialPostManager from "./pages/social/SocialPostManager";
import SocialPostPreview from "./pages/social/SocialPostPreview";
import SocialPostHistory from "./pages/social/SocialPostHistory";
import ContentCalendar from "./pages/social/ContentCalendar";
import CampaignManager from "./pages/social/CampaignManager";
import MediaLibrary from "./pages/social/MediaLibrary";
import AnalyticsDashboard from "./pages/social/AnalyticsDashboard";
import SocialNotes from "./pages/social/SocialNotes";
import SocialWorkflow from "./pages/social/SocialWorkflow";
import SocialMyTasks from "./pages/social/SocialMyTasks";
import SocialPublishCalendar from "./pages/social/SocialPublishCalendar";
import SocialGantt from "./pages/social/SocialGantt";
import SocialTimeSlots from "./pages/social/SocialTimeSlots";
import SocialPublisherConsole from "./pages/social/SocialPublisherConsole";
import SocialWorkspaces from "./pages/social/SocialWorkspaces";
import SocialPlatforms from "./pages/social/SocialPlatforms";
import SocialPublishLogs from "./pages/social/SocialPublishLogs";
import SocialPolicyHistory from "./pages/social/SocialPolicyHistory";
import SocialPolicyEditor from "./pages/social/SocialPolicyEditor";
import SocialComplianceDashboard from "./pages/social/SocialComplianceDashboard";
import SocialOrganizations from "./pages/social/SocialOrganizations";
import SocialIntegrations from "./pages/social/SocialIntegrations";
import SocialTourExperience from "./pages/social/SocialTourExperience";
import FBManager from "./pages/social/FBManager";
import AutomobileDetail from "./pages/AutomobileDetail";
import AutomationDashboard from "./pages/AutomationDashboard";
import AutomobileList from "./pages/automobile/AutomobileList";
import AutomobileCreate from "./pages/automobile/AutomobileCreate";
import AutomobileOverview from "./pages/automobile/AutomobileOverview";
import AutomobileContents from "./pages/automobile/AutomobileContents";
import AutomobileLatestContent from "./pages/automobile/AutomobileLatestContent";
import AutomobileLatestContentOrdered from "./pages/automobile/AutomobileLatestContentOrdered";
import AutomobileGroupPackage from "./pages/automobile/AutomobileGroupPackage";
import AutomobileGroupPackageCopy from "./pages/automobile/AutomobileGroupPackageCopy";
import AutomobileGroupsByAccount from "./pages/automobile/AutomobileGroupsByAccount";
import AutomobilePublishContent from "./pages/automobile/AutomobilePublishContent";
import AutomobileGenerate from "./pages/automobile/AutomobileGenerate";
import AutomobileRegenerate from "./pages/automobile/AutomobileRegenerate";
import AutomobileGenerateVideo from "./pages/automobile/AutomobileGenerateVideo";
import AutomobileGenerateSlideshow from "./pages/automobile/AutomobileGenerateSlideshow";
import AutomobileFullAuto from "./pages/automobile/AutomobileFullAuto";
import AutomobileGroupTools from "./pages/automobile/AutomobileGroupTools";

// Protected Route Wrapper
const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();
  
  if (loading) return (
    <div className="h-screen w-full flex items-center justify-center bg-slate-950">
      <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
    </div>
  );
  if (!isAuthenticated) return <Navigate to="/login" replace />;
  
  return children;
};

// Page Transition Wrapper
const PageTransition = ({ children }) => (
  <motion.div
    initial={{ opacity: 0, y: 10 }}
    animate={{ opacity: 1, y: 0 }}
    exit={{ opacity: 0, y: -10 }}
    transition={{ duration: 0.3, ease: "easeOut" }}
  >
    {children}
  </motion.div>
);

// Social Route Wrapper
const SocialRoute = ({ children }) => (
  <SocialProvider>
    {children}
  </SocialProvider>
);

export default function App() {
  const location = useLocation();

  return (
    <AuthProvider>
      <TourProvider>
        <Toaster position="top-right" toastOptions={{
          style: {
            background: '#1e293b',
            color: '#fff',
            borderRadius: '12px',
            fontSize: '12px',
            fontWeight: 'bold',
            textTransform: 'uppercase',
            letterSpacing: '0.05em',
          },
        }} />
        <AnimatePresence mode="wait">
          <Routes location={location} key={location.pathname}>
            {/* Public Routes */}
            <Route element={<MainLayout />}>
              <Route path="/" element={<PageTransition><Home /></PageTransition>} />
              <Route path="/inventory" element={<PageTransition><InventoryList /></PageTransition>} />
              <Route path="/cars/:id" element={<PageTransition><CarDetail /></PageTransition>} />
              <Route path="/login" element={<PageTransition><Login /></PageTransition>} />
              <Route path="/register" element={<PageTransition><Register /></PageTransition>} />
              <Route path="/demo-tour/enterprise" element={<PageTransition><SocialEnterprisePreview /></PageTransition>} />
            </Route>
            
            <Route element={<AutomationLayout />}>
              <Route path="/automation/:id" element={<PageTransition><AutomobileDetail /></PageTransition>} />
              <Route path="/automation-dashboard/:id" element={<PageTransition><AutomationDashboard /></PageTransition>} />
            </Route>

            {/* Operations Dashboard Routes (Protected) */}
            <Route 
              path="/dashboard" 
              element={
                <ProtectedRoute>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<PageTransition><DashboardHome /></PageTransition>} />
              <Route path="profile" element={<PageTransition><UserProfile /></PageTransition>} />
              <Route path="favorites" element={<PageTransition><Favorites /></PageTransition>} />
              <Route path="compare" element={<PageTransition><CompareCars /></PageTransition>} />
              <Route path="compare-history" element={<PageTransition><ComparisonHistory /></PageTransition>} />
              
              {/* Car Management */}
              <Route path="cars" element={<CarsLayout><PageTransition><MyListings /></PageTransition></CarsLayout>} />
              <Route path="cars/add" element={<CarsLayout><PageTransition><AddCarForm /></PageTransition></CarsLayout>} />
              <Route path="cars/:id/edit" element={<CarsLayout><PageTransition><EditCarForm /></PageTransition></CarsLayout>} />
              
              {/* Marketing & Ads */}
              <Route path="marketing" element={<MarketingLayout><PageTransition><MarketingHub /></PageTransition></MarketingLayout>} />
              <Route path="marketing/groups" element={<MarketingLayout><PageTransition><GroupBlaster /></PageTransition></MarketingLayout>} />
              <Route path="marketing/product/:id" element={<MarketingLayout><PageTransition><MarketingProductDetail /></PageTransition></MarketingLayout>} />
              <Route path="marketing/create" element={<MarketingLayout><PageTransition><AdGenerator /></PageTransition></MarketingLayout>} />
              <Route path="marketing/:id" element={<MarketingLayout><PageTransition><AdPreview /></PageTransition></MarketingLayout>} />
              
              <Route path="marketing/admin" element={<MarketingLayout><MarketingAdminLayout /></MarketingLayout>}>
                <Route index element={<PageTransition><MarketingAdmin /></PageTransition>} />
                <Route path="facebook-pages" element={<PageTransition><MarketingFacebookPages /></PageTransition>} />
                <Route path="products" element={<PageTransition><MarketingProducts /></PageTransition>} />
                <Route path="product-images" element={<PageTransition><MarketingProductImages /></PageTransition>} />
                <Route path="generated-posts" element={<PageTransition><MarketingGeneratedPosts /></PageTransition>} />
                <Route path="post-images" element={<PageTransition><MarketingPostImages /></PageTransition>} />
                <Route path="stories" element={<PageTransition><MarketingStories /></PageTransition>} />
                <Route path="reels" element={<PageTransition><MarketingReels /></PageTransition>} />
                <Route path="banner-videos" element={<PageTransition><MarketingBannerVideos /></PageTransition>} />
                <Route path="ad-accounts" element={<PageTransition><MarketingAdAccounts /></PageTransition>} />
                <Route path="ad-campaigns" element={<PageTransition><MarketingAdCampaigns /></PageTransition>} />
                <Route path="catalogs" element={<PageTransition><MarketingCatalogs /></PageTransition>} />
                <Route path="catalog-listings" element={<PageTransition><MarketingCatalogListings /></PageTransition>} />
                <Route path="facebook-groups" element={<PageTransition><MarketingFacebookGroups /></PageTransition>} />
                <Route path="group-post-queue" element={<PageTransition><MarketingGroupPostQueue /></PageTransition>} />
              </Route>
              
              {/* Vehicle Ads */}
              <Route path="vehicle-ads" element={<VehicleAdsLayout><PageTransition><VehicleAds /></PageTransition></VehicleAdsLayout>} />
              <Route path="vehicle-ads/new" element={<VehicleAdsLayout><PageTransition><VehicleAdCreate /></PageTransition></VehicleAdsLayout>} />
              <Route path="vehicle-ads/:id" element={<VehicleAdsLayout><PageTransition><VehicleAdDetail /></PageTransition></VehicleAdsLayout>} />
              
              {/* Leads (Admin) */}
              <Route path="leads" element={<PageTransition><LeadList /></PageTransition>} />
              <Route path="leads/admin" element={<PageTransition><LeadAdmin /></PageTransition>} />
              
              <Route path="collaboration" element={<CollaborationAdminLayout />}>
                <Route index element={<PageTransition><CollaborationAdmin /></PageTransition>} />
                <Route path="organizations" element={<PageTransition><CollaborationOrganizations /></PageTransition>} />
                <Route path="workspaces" element={<PageTransition><CollaborationWorkspaces /></PageTransition>} />
                <Route path="workspace-roles" element={<PageTransition><CollaborationWorkspaceRoles /></PageTransition>} />
                <Route path="team-members" element={<PageTransition><CollaborationTeamMembers /></PageTransition>} />
                <Route path="workspace-invites" element={<PageTransition><CollaborationWorkspaceInvites /></PageTransition>} />
                <Route path="tasks" element={<PageTransition><CollaborationTasks /></PageTransition>} />
                <Route path="task-comments" element={<PageTransition><CollaborationTaskComments /></PageTransition>} />
                <Route path="activity-logs" element={<PageTransition><CollaborationActivityLogs /></PageTransition>} />
              </Route>

              <Route path="engagement-admin" element={<EngagementAdminLayout />}>
                <Route index element={<PageTransition><EngagementAdmin /></PageTransition>} />
                <Route path="favorites" element={<PageTransition><EngagementFavorites /></PageTransition>} />
                <Route path="compare" element={<PageTransition><EngagementCompare /></PageTransition>} />
                <Route path="compare-history" element={<PageTransition><EngagementCompareHistory /></PageTransition>} />
                <Route path="compare-sessions" element={<PageTransition><EngagementCompareSessions /></PageTransition>} />
              </Route>

              {/* Automobile Automation */}
              <Route path="automobile" element={<AutomobileLayout />}>
                <Route index element={<PageTransition><AutomobileList /></PageTransition>} />
                <Route path="create" element={<PageTransition><AutomobileCreate /></PageTransition>} />
                <Route path=":id" element={<PageTransition><AutomobileOverview /></PageTransition>} />
                <Route path=":id/contents" element={<PageTransition><AutomobileContents /></PageTransition>} />
                <Route path=":id/content/latest" element={<PageTransition><AutomobileLatestContent /></PageTransition>} />
                <Route path=":id/content/latest-ordered" element={<PageTransition><AutomobileLatestContentOrdered /></PageTransition>} />
                <Route path=":id/generate" element={<PageTransition><AutomobileGenerate /></PageTransition>} />
                <Route path=":id/regenerate" element={<PageTransition><AutomobileRegenerate /></PageTransition>} />
                <Route path=":id/generate-video" element={<PageTransition><AutomobileGenerateVideo /></PageTransition>} />
                <Route path=":id/generate-slideshow" element={<PageTransition><AutomobileGenerateSlideshow /></PageTransition>} />
                <Route path=":id/full-auto" element={<PageTransition><AutomobileFullAuto /></PageTransition>} />
                <Route path=":id/group-package" element={<PageTransition><AutomobileGroupPackage /></PageTransition>} />
                <Route path=":id/group-package-copy" element={<PageTransition><AutomobileGroupPackageCopy /></PageTransition>} />
                <Route path=":id/groups" element={<PageTransition><AutomobileGroupTools /></PageTransition>} />
                <Route path="groups/:acc" element={<PageTransition><AutomobileGroupsByAccount /></PageTransition>} />
                <Route path="content/:contentId/publish" element={<PageTransition><AutomobilePublishContent /></PageTransition>} />
              </Route>
            </Route>

            {/* Social Media Manager (Protected) */}
            <Route
              path="/dashboard/social"
              element={
                <ProtectedRoute>
                  <SocialRoute>
                    <SocialDashboardLayout />
                  </SocialRoute>
                </ProtectedRoute>
              }
            >
              <Route index element={<SocialLayout><PageTransition><SocialDashboard /></PageTransition></SocialLayout>} />
              <Route path="organizations" element={<SocialLayout><PageTransition><SocialOrganizations /></PageTransition></SocialLayout>} />
              <Route path="workspaces" element={<SocialLayout><PageTransition><SocialWorkspaces /></PageTransition></SocialLayout>} />
              <Route path="platforms" element={<SocialLayout><PageTransition><SocialPlatforms /></PageTransition></SocialLayout>} />
              <Route path="accounts" element={<SocialLayout><PageTransition><SocialAccountsManager /></PageTransition></SocialLayout>} />
              <Route path="posts" element={<SocialLayout><PageTransition><SocialPostManager /></PageTransition></SocialLayout>} />
              <Route path="calendar" element={<SocialLayout><PageTransition><ContentCalendar /></PageTransition></SocialLayout>} />
              <Route path="campaigns" element={<SocialLayout><PageTransition><CampaignManager /></PageTransition></SocialLayout>} />
              <Route path="media" element={<SocialLayout><PageTransition><MediaLibrary /></PageTransition></SocialLayout>} />
              <Route path="analytics" element={<SocialLayout><PageTransition><AnalyticsDashboard /></PageTransition></SocialLayout>} />
              <Route path="notes" element={<SocialLayout><PageTransition><SocialNotes /></PageTransition></SocialLayout>} />
              <Route path="workflow" element={<SocialLayout><PageTransition><SocialWorkflow /></PageTransition></SocialLayout>} />
              <Route path="my-tasks" element={<SocialLayout><PageTransition><SocialMyTasks /></PageTransition></SocialLayout>} />
              <Route path="publish-calendar" element={<SocialLayout><PageTransition><SocialPublishCalendar /></PageTransition></SocialLayout>} />
              <Route path="publisher" element={<SocialLayout><PageTransition><SocialPublisherConsole /></PageTransition></SocialLayout>} />
              <Route path="policy-history" element={<SocialLayout><PageTransition><SocialPolicyHistory /></PageTransition></SocialLayout>} />
              <Route path="policy-editor" element={<SocialLayout><PageTransition><SocialPolicyEditor /></PageTransition></SocialLayout>} />
              <Route path="logs" element={<SocialLayout><PageTransition><SocialPublishLogs /></PageTransition></SocialLayout>} />
              <Route path="tour" element={<SocialLayout><PageTransition><SocialTourExperience /></PageTransition></SocialLayout>} />
              <Route path="post-history" element={<SocialLayout><PageTransition><SocialPostHistory /></PageTransition></SocialLayout>} />
              <Route path="gantt" element={<SocialLayout><PageTransition><SocialGantt /></PageTransition></SocialLayout>} />
              <Route path="time-slots" element={<SocialLayout><PageTransition><SocialTimeSlots /></PageTransition></SocialLayout>} />
              <Route path="posts/new" element={<SocialLayout><PageTransition><SocialPostCreate /></PageTransition></SocialLayout>} />
              <Route path="posts/:id" element={<SocialLayout><PageTransition><SocialPostPage /></PageTransition></SocialLayout>} />
              <Route path="posts/:id/preview" element={<SocialLayout><PageTransition><SocialPostPreview /></PageTransition></SocialLayout>} />
              <Route path="compliance" element={<SocialLayout><PageTransition><SocialComplianceDashboard /></PageTransition></SocialLayout>} />
              <Route path="fb-manager" element={<SocialLayout><PageTransition><FBManager /></PageTransition></SocialLayout>} />
            </Route>

            {/* Fallback */}
            <Route path="*" element={<Navigate to="/" replace />} />
          </Routes>
        </AnimatePresence>
      </TourProvider>
    </AuthProvider>
  );
}
