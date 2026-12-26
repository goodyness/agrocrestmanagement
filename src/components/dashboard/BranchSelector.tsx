import { useBranch } from "@/contexts/BranchContext";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { MapPin, Loader2 } from "lucide-react";

export function BranchSelector() {
  const { branches, currentBranchId, setCurrentBranchId, isLoading, isSwitching } = useBranch();

  if (isLoading) {
    return (
      <div className="flex items-center gap-2 text-muted-foreground">
        <MapPin className="h-4 w-4" />
        <span>Loading...</span>
      </div>
    );
  }

  return (
    <div className="flex items-center gap-1.5">
      {isSwitching ? (
        <Loader2 className="h-3.5 w-3.5 text-primary animate-spin shrink-0 hidden sm:block" />
      ) : (
        <MapPin className="h-3.5 w-3.5 text-primary shrink-0 hidden sm:block" />
      )}
      <Select 
        value={currentBranchId || ""} 
        onValueChange={setCurrentBranchId}
        disabled={isSwitching}
      >
        <SelectTrigger className={`h-8 w-[115px] sm:w-[155px] rounded-full text-xs bg-muted/60 border-border/60 ${isSwitching ? 'opacity-70' : ''}`}>
          <SelectValue placeholder="Branch" />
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
        <span className="text-xs text-muted-foreground animate-pulse">Switching...</span>
      )}
    </div>
  );
}
