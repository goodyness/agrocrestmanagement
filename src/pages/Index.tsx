import { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Gift, Menu, QrCode, Sprout, UserCheck, X } from "lucide-react";
import { useQuery } from "@tanstack/react-query";
import { loadMarket } from "@/lib/market";
import ProductGrid from "@/components/market/ProductGrid";
import farmPhoto from "@/assets/farm-market.jpg";

const Index = () => {
  const navigate = useNavigate();
  const [menuOpen, setMenuOpen] = useState(false);
  const products = useQuery({ queryKey: ["public-market"], queryFn: () => loadMarket() });

  const go = (path: string) => {
    setMenuOpen(false);
    navigate(path);
  };

  return (
    <div className="min-h-screen bg-background flex flex-col">
      {/* Header */}
      <header className="border-b border-border/40 bg-card/95 backdrop-blur sticky top-0 z-30">
        <div className="container py-3.5 flex justify-between items-center gap-4">
          <Link to="/" className="flex items-center gap-2 font-bold text-lg tracking-tight">
            <span className="h-8 w-8 rounded-lg bg-emerald-900 text-white flex items-center justify-center">
              <Sprout className="h-4 w-4" />
            </span>
            <span>Agrocrest Farm</span>
          </Link>

          {/* Desktop neat text menu */}
          <nav className="hidden md:flex items-center gap-6 text-sm font-medium" aria-label="Main navigation">
            <Link to="/shop" className="text-muted-foreground hover:text-foreground transition-colors">
              Shop
            </Link>
            <Link to="/rewards" className="text-muted-foreground hover:text-foreground transition-colors">
              Customer
            </Link>
            <Link to="/auth" className="text-muted-foreground hover:text-foreground transition-colors">
              Staff Login
            </Link>
          </nav>

          {/* Mobile hamburger button */}
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="md:hidden"
            aria-label={menuOpen ? "Close menu" : "Open menu"}
            aria-expanded={menuOpen}
            onClick={() => setMenuOpen((o) => !o)}
          >
            {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
          </Button>
        </div>

        {/* Mobile dropdown menu */}
        {menuOpen && (
          <nav
            className="md:hidden border-t border-border/40 bg-card px-4 py-2 flex flex-col divide-y divide-border/30 text-sm font-medium"
            aria-label="Mobile navigation"
          >
            <button
              type="button"
              onClick={() => go("/shop")}
              className="py-3 text-left hover:text-primary transition-colors"
            >
              Shop
            </button>
            <button
              type="button"
              onClick={() => go("/rewards")}
              className="py-3 text-left hover:text-primary transition-colors"
            >
              Customer
            </button>
            <button
              type="button"
              onClick={() => go("/auth")}
              className="py-3 text-left hover:text-primary transition-colors"
            >
              Staff Login
            </button>
          </nav>
        )}
      </header>

      {/* Hero */}
      <section className="market-hero relative min-h-[460px] flex items-center overflow-hidden">
        <img
          src={farmPhoto}
          alt="Chickens and fresh eggs on Agrocrest Farm"
          width={1536}
          height={1024}
          className="absolute inset-0 w-full h-full object-cover"
        />
        <div className="market-hero-shade absolute inset-0" />
        <div className="container relative py-14">
          <div className="max-w-xl space-y-5">
            <p className="text-xs uppercase tracking-widest opacity-90 font-medium">
              From our farm, to your table
            </p>
            <h1 className="text-4xl sm:text-5xl font-bold leading-tight">Agrocrest Farm</h1>
            <p className="text-sm sm:text-base max-w-md opacity-95">
              Farm-raised poultry, fresh eggs, and livestock. Open your customer loyalty card, shop our latest harvest, or sign in as staff.
            </p>

            {/* Three compact text-only buttons straight in one row */}
            <div className="flex flex-row items-center gap-2 pt-1">
              <Button size="sm" className="h-9 px-4 text-xs sm:text-sm" onClick={() => navigate("/rewards")}>
                Customer
              </Button>
              <Button
                size="sm"
                variant="secondary"
                className="h-9 px-4 text-xs sm:text-sm"
                onClick={() => navigate("/shop")}
              >
                Shop
              </Button>
              <Button
                size="sm"
                variant="outline"
                className="h-9 px-4 text-xs sm:text-sm bg-background/15 border-white/40 text-white hover:bg-background/25 hover:text-white"
                onClick={() => navigate("/auth")}
              >
                Login
              </Button>
            </div>
          </div>
        </div>
      </section>

      {/* Customer Loyalty Section */}
      <section className="container py-12">
        <div className="rounded-2xl border bg-muted/30 p-6 sm:p-8 space-y-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
            <div className="space-y-1.5">
              <p className="text-xs uppercase tracking-widest text-muted-foreground font-semibold">
                AgroCrest Rewards
              </p>
              <h2 className="text-2xl sm:text-3xl font-bold">
                Buy repeatedly. Keep your streak. Unlock farm gifts.
              </h2>
              <p className="text-sm text-muted-foreground max-w-2xl">
                Already a customer? Sign in with your phone number or email. First time here? Create a customer profile in seconds to get your digital QR card.
              </p>
            </div>
            <div className="flex gap-2.5 flex-wrap shrink-0">
              <Button size="sm" onClick={() => navigate("/rewards")}>
                Customer Sign In
              </Button>
              <Button size="sm" variant="outline" onClick={() => navigate("/rewards?mode=register")}>
                Create First-Time Profile
              </Button>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <Card>
              <CardContent className="p-5 space-y-2">
                <div className="h-10 w-10 rounded-lg bg-emerald-900/10 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
                  <UserCheck className="h-5 w-5" />
                </div>
                <h3 className="font-semibold">1. Phone or Email Access</h3>
                <p className="text-xs text-muted-foreground">
                  No password or OTP required — sign in anytime with your phone number or email, or register on your first visit.
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-5 space-y-2">
                <div className="h-10 w-10 rounded-lg bg-emerald-900/10 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
                  <QrCode className="h-5 w-5" />
                </div>
                <h3 className="font-semibold">2. Scan Your Customer QR</h3>
                <p className="text-xs text-muted-foreground">
                  Present your digital QR when buying eggs, chicken, or livestock so staff link the sale to your Loyalty Book.
                </p>
              </CardContent>
            </Card>
            <Card>
              <CardContent className="p-5 space-y-2">
                <div className="h-10 w-10 rounded-lg bg-emerald-900/10 text-emerald-700 dark:text-emerald-400 flex items-center justify-center">
                  <Gift className="h-5 w-5" />
                </div>
                <h3 className="font-semibold">3. Unlock Milestone Gifts</h3>
                <p className="text-xs text-muted-foreground">
                  Your streak keeps growing across months. Hit configured milestones to unlock gifts and claim them in person.
                </p>
              </CardContent>
            </Card>
          </div>
        </div>
      </section>

      {/* Recent Products */}
      <section className="container pb-14 space-y-7 flex-1">
        <div className="flex items-center justify-between gap-4">
          <div>
            <p className="text-sm uppercase text-muted-foreground">Fresh from Agrocrest</p>
            <h2 className="text-3xl font-semibold mt-1">Recently added</h2>
          </div>
          <Button size="sm" variant="outline" onClick={() => navigate("/shop")}>
            View all
          </Button>
        </div>
        {products.isLoading ? (
          <p>Loading products…</p>
        ) : products.isError ? (
          <p className="text-destructive">
            Our products could not load.{" "}
            <Button variant="outline" size="sm" onClick={() => products.refetch()}>
              Try again
            </Button>
          </p>
        ) : products.data?.length ? (
          <ProductGrid products={products.data.slice(0, 3)} />
        ) : (
          <p className="py-10 border-y text-muted-foreground">
            Our next collection is on its way. Visit the farm shop for availability.
          </p>
        )}
      </section>

      <footer className="border-t">
        <div className="container py-6 flex justify-between flex-wrap gap-4 text-sm text-muted-foreground">
          <span>Agrocrest Farm</span>
          <div className="flex items-center gap-5 flex-wrap">
            <Link to="/rewards" className="hover:text-foreground">Customer</Link>
            <Link to="/rewards?mode=register" className="hover:text-foreground">Create Profile</Link>
            <Link to="/rewards/terms" className="hover:text-foreground">Rewards Terms &amp; Policy</Link>
            <Link to="/customer-portal" className="hover:text-foreground">Order Portal</Link>
            <Link to="/auth" className="hover:text-foreground">Staff Login</Link>
          </div>
        </div>
      </footer>
    </div>
  );
};

export default Index;
