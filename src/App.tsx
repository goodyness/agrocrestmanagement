import { Suspense, lazy } from "react";
import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { Loader2 } from "lucide-react";
import { BranchProvider } from "./contexts/BranchContext";
import PWAInstallPrompt from "./components/PWAInstallPrompt";
import PWAUpdateController from "./components/PWAUpdateController";
import OfflineStatusBanner from "./components/OfflineStatusBanner";
import ErrorBoundary from "./components/ErrorBoundary";

const Index = lazy(() => import("./pages/Index"));
const Auth = lazy(() => import("./pages/Auth"));
const Dashboard = lazy(() => import("./pages/Dashboard"));
const Profile = lazy(() => import("./pages/Profile"));
const ForgotPassword = lazy(() => import("./pages/ForgotPassword"));
const Analytics = lazy(() => import("./pages/Analytics"));
const FarmSummary = lazy(() => import("./pages/FarmSummary"));
const NotFound = lazy(() => import("./pages/NotFound"));
const CustomerPortal = lazy(() => import("./pages/CustomerPortal"));
const BatchTrace = lazy(() => import("./pages/BatchTrace"));
const Shop = lazy(() => import("./pages/Shop"));
const ShopProduct = lazy(() => import("./pages/ShopProduct"));
const ShopCheckout = lazy(() => import("./pages/ShopCheckout"));
const ShopOrder = lazy(() => import("./pages/ShopOrder"));
const Rewards = lazy(() => import("./pages/Rewards"));
const RewardsTerms = lazy(() => import("./pages/RewardsTerms"));

const queryClient = new QueryClient();

const RouteFallback = () => (
  <div className="min-h-screen flex items-center justify-center gap-2 text-sm text-muted-foreground bg-background">
    <Loader2 className="h-5 w-5 animate-spin text-primary" />
    <span>Loading Agrocrest…</span>
  </div>
);

const App = () => (
  <QueryClientProvider client={queryClient}>
    <BranchProvider>
      <TooltipProvider>
        <OfflineStatusBanner />
        <Toaster />
        <Sonner />
        <BrowserRouter>
          <ErrorBoundary>
            <Suspense fallback={<RouteFallback />}>
              <Routes>
                <Route path="/" element={<Index />} />
                <Route path="/shop" element={<Shop />} />
                <Route path="/shop/product/:id" element={<ShopProduct />} />
                <Route path="/shop/checkout" element={<ShopCheckout />} />
                <Route path="/shop/order" element={<ShopOrder />} />
                <Route path="/auth" element={<Auth />} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/dashboard" element={<Dashboard />} />
                <Route path="/dashboard/manager/*" element={<Dashboard />} />
                <Route path="/analytics" element={<Analytics />} />
                <Route path="/farm-summary" element={<FarmSummary />} />
                <Route path="/profile" element={<Profile />} />
                <Route path="/customer-portal" element={<CustomerPortal />} />
                <Route path="/rewards" element={<Rewards />} />
                <Route path="/rewards/terms" element={<RewardsTerms />} />
                <Route path="/batch-trace/:id" element={<BatchTrace />} />
                {/* ADD ALL CUSTOM ROUTES ABOVE THE CATCH-ALL "*" ROUTE */}
                <Route path="*" element={<NotFound />} />
              </Routes>
            </Suspense>
          </ErrorBoundary>
          <PWAUpdateController />
          <PWAInstallPrompt />
        </BrowserRouter>
      </TooltipProvider>
    </BranchProvider>
  </QueryClientProvider>
);

export default App;
