// A paper as the dashboard lists it (/api/papers and the read-history page), dates as ISO strings.
export interface PaperListItem {
  id: string;
  title: string;
  filePath: string;
  originalName: string;
  description: string;
  totalPages?: number;
  scrollPosition: number;
  lastReadAt: string;
  createdAt: string;
  isVectorized: boolean;
  namespace: string;
}

export interface Pagination {
  total: number;
  totalPages: number;
  currentPage: number;
  pageSize: number;
}
