import { Toaster } from "@/components/ui/toaster";
import { Toaster as Sonner } from "@/components/ui/sonner";
import { TooltipProvider } from "@/components/ui/tooltip";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { BrowserRouter, Routes, Route } from "react-router-dom";
import { BranchProvider } from "./contexts/BranchContext";
import Index from "./pages/Index";
import Auth from "./pages/Auth";
import Dashboard from "./pages/Dashboard";
import Profile from "./pages/Profile";
import ForgotPassword from "./pages/ForgotPassword";
import Analytics from "./pages/Analytics";
import FarmSummary from "./pages/FarmSummary";
import NotFound from "./pages/NotFound";
import CustomerPortal from "./pages/CustomerPortal";
import PWAInstallPrompt from "./components/PWAInstallPrompt";
import PWAUpdateController from "./components/PWAUpdateController";
import BatchTrace from "./pages/BatchTrace";
import Shop from "./pages/Shop";
import ShopProduct from "./pages/ShopProduct";
import ShopCheckout from "./pages/ShopCheckout";
import ShopOrder from "./pages/ShopOrder";
import Rewards from "./pages/Rewards";
import RewardsTerms from "./pages/RewardsTerms";

const queryClient = new QueryClient();

const App = () => (
  <QueryClientProvider client={queryClient}>
    <BranchProvider>
      <TooltipProvider>
        <Toaster />
        <Sonner />
        <BrowserRouter>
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
          <PWAUpdateController />
          <PWAInstallPrompt />
        </BrowserRouter>
      </TooltipProvider>
    </BranchProvider>
  </QueryClientProvider>
);

export default App;
