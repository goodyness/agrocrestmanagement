import {
  Pagination,
  PaginationContent,
  PaginationEllipsis,
  PaginationItem,
  PaginationLink,
  PaginationNext,
  PaginationPrevious,
} from "@/components/ui/pagination";

interface PaginationControlsProps {
  currentPage: number;
  totalPages: number;
  onPageChange: (page: number) => void;
  getPageNumbers: () => (number | "ellipsis")[];
}

const PaginationControls = ({
  currentPage,
  totalPages,
  onPageChange,
  getPageNumbers,
}: PaginationControlsProps) => {
  if (totalPages <= 1) return null;

  return (
    <div className="flex flex-col sm:flex-row items-center justify-between gap-2.5 pt-4 border-t border-border/60">
      <p className="text-xs font-medium text-muted-foreground whitespace-nowrap">
        Page {currentPage} of {totalPages}
      </p>
      <Pagination className="w-auto mx-0">
        <PaginationContent className="gap-1">
          <PaginationItem>
            <PaginationPrevious
              onClick={() => onPageChange(currentPage - 1)}
              className={`h-8 px-2.5 text-xs rounded-full ${
                currentPage === 1 ? "pointer-events-none opacity-40" : "cursor-pointer"
              }`}
            />
          </PaginationItem>

          {getPageNumbers().map((page, index) =>
            page === "ellipsis" ? (
              <PaginationItem key={`ellipsis-${index}`}>
                <PaginationEllipsis className="h-8 w-6" />
              </PaginationItem>
            ) : (
              <PaginationItem key={page}>
                <PaginationLink
                  onClick={() => onPageChange(page)}
                  isActive={currentPage === page}
                  className={`h-8 w-8 p-0 text-xs rounded-full cursor-pointer ${
                    currentPage === page ? "bg-primary text-primary-foreground border-primary hover:bg-primary/90 hover:text-primary-foreground" : ""
                  }`}
                >
                  {page}
                </PaginationLink>
              </PaginationItem>
            )
          )}

          <PaginationItem>
            <PaginationNext
              onClick={() => onPageChange(currentPage + 1)}
              className={`h-8 px-2.5 text-xs rounded-full ${
                currentPage === totalPages ? "pointer-events-none opacity-40" : "cursor-pointer"
              }`}
            />
          </PaginationItem>
        </PaginationContent>
      </Pagination>
    </div>
  );
};

export default PaginationControls;
