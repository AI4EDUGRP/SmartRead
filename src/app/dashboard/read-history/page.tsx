import React from "react";
import prisma from "@/lib/prisma";
import { auth } from "@/auth";
import PapersTable from "@/ui/dashboard/papers-table";
// Server component
export default async function ReadHistoryPage() {
  const session = await auth();
  if (!session?.user) {
    return (
      <div className="container mx-auto p-6">
        <h1 className="text-2xl font-bold mb-6">Reading History</h1>
        <div className="bg-white p-6 rounded-lg shadow">
          <p>Please sign in to view your reading history.</p>
        </div>
      </div>
    );
  }
  // Fetch initial papers data server-side
  const page = 1;
  const pageSize = 10;
  // Calculate skip value for pagination
  const skip = (page - 1) * pageSize;
  // Build query conditions
  const where = {
    userId: session.user.id,
  };
  // Get total count
  const total = await prisma.paper.count({
    where,
  });
  // Get papers for first page
  const papers = await prisma.paper.findMany({
    where,
    select: {
      id: true,
      title: true,
      lastReadAt: true,
      description: true,
      totalPages: true,
      scrollPosition: true,
      filePath: true,
      originalName: true,
      namespace: true,
      isVectorized: true,
      createdAt: true,
    },
    orderBy: {
      lastReadAt: "desc",
    },
    skip,
    take: pageSize,
  });
  // Calculate total pages
  const totalPages = Math.ceil(total / pageSize);
  // Format the pagination data for the client component
  const initialPagination = {
    total,
    totalPages,
    currentPage: page,
    pageSize,
  };
  // Process papers to ensure they match the expected types in the client component
  // Leave scrollPosition as-is to maintain the correct progress value
  const processedPapers = papers.map((paper) => ({
    ...paper,
    lastReadAt: paper.lastReadAt.toISOString(),
    createdAt: paper.createdAt.toISOString(),
    description: paper.description || "",
    namespace: paper.namespace || "",
    // Keep scrollPosition as-is, this is the actual progress percentage
    scrollPosition: paper.scrollPosition,
  }));
  return (
    <div className="container mx-auto p-6">
      <h1 className="text-2xl font-bold mb-6">Reading History</h1>
      <div className="bg-white p-6 rounded-lg shadow">
        <PapersTable initialPapers={processedPapers} initialPagination={initialPagination} />
      </div>
    </div>
  );
}
