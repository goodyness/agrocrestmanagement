import React from "react";
import { Button } from "@/components/ui/button";
import { AlertTriangle, RefreshCw } from "lucide-react";

interface Props {
  children: React.ReactNode;
  sectionName?: string;
  resetKey?: string | number;
}

interface State {
  hasError: boolean;
  message: string;
}

export default class ErrorBoundary extends React.Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: "" };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || "Something went wrong while loading this view.",
    };
  }

  componentDidUpdate(prevProps: Props) {
    if (this.state.hasError && prevProps.resetKey !== this.props.resetKey) {
      this.setState({ hasError: false, message: "" });
    }
  }

  componentDidCatch(error: Error) {
    console.error(`[ErrorBoundary${this.props.sectionName ? `: ${this.props.sectionName}` : ""}]`, error);
  }

  handleRetry = () => {
    this.setState({ hasError: false, message: "" });
  };

  render() {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="rounded-2xl border border-destructive/30 bg-destructive/5 p-6 text-center space-y-3 my-4 max-w-lg mx-auto"
        >
          <AlertTriangle className="h-8 w-8 text-destructive mx-auto" />
          <div className="space-y-1">
            <h3 className="font-semibold text-sm">
              {this.props.sectionName
                ? `Unable to load ${this.props.sectionName}`
                : "Something went wrong"}
            </h3>
            <p className="text-xs text-muted-foreground break-words">
              {this.state.message}
            </p>
          </div>
          <div className="flex items-center justify-center gap-2">
            <Button size="sm" variant="outline" onClick={this.handleRetry} className="rounded-xl">
              <RefreshCw className="h-3.5 w-3.5 mr-1.5" /> Try again
            </Button>
            <Button size="sm" variant="ghost" onClick={() => window.location.reload()} className="rounded-xl">
              Reload page
            </Button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}
