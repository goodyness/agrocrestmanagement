import { useBranch } from "@/contexts/BranchContext";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn } from "@/lib/utils";
import { MapPin, Loader2 } from "lucide-react";

interface BranchSelectorProps {
  className?: string;
}

export function BranchSelector({ className }: BranchSelectorProps) {
  const { branches, currentBranchId, setCurrentBranchId, isLoading, isSwitching } = useBranch();

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 text-xs text-muted-foreground">
        <MapPin className="h-3.5 w-3.5" />
        <span>Loading...</span>
      </div>
    );
  }

  return (
    <div className={cn("flex items-center gap-1.5 min-w-0", className)}>
      {isSwitching ? (
        <Loader2 className="h-4 w-4 text-primary animate-spin shrink-0" />
      ) : (
        <MapPin className="h-4 w-4 text-primary shrink-0" />
      )}
      <Select
        value={currentBranchId || ""}
        onValueChange={setCurrentBranchId}
        disabled={isSwitching}
      >
        <SelectTrigger className={cn("w-full md:w-[165px] h-8 sm:h-9 text-xs sm:text-sm", isSwitching && "opacity-70")}>
          <SelectValue placeholder="All / Select branch" />
        </SelectTrigger>
        <SelectContent>
          {branches.map((branch) => (
            <SelectItem key={branch.id} value={branch.id}>
              {branch.name}
            </SelectItem>
          ))}
        </SelectContent>
      </Select>
      {isSwitching && (
        <span className="hidden sm:inline text-xs text-muted-foreground animate-pulse shrink-0">Switching...</span>
      )}
    </div>
  );
}
