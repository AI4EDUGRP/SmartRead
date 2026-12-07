"use client";

import { useRouter } from "next/navigation";
export default function CognitiveMapHeader({
  title,
  description,
}: {
  title: string;
  description?: string | null;
}) {
  const router = useRouter();
  return (
    <header className="bg-white border-b border-gray-200 fixed top-0 left-0 right-0 z-10">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
        <div className="flex justify-between items-center">
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Understanding Progress</h1>
            <p className="mt-1 text-sm text-gray-500">
              {"Track your learning journey through "}
              {title}
            </p>
          </div>
          <nav className="flex space-x-4">
            <button
              onClick={() => router.back()}
              className="text-gray-500 hover:text-gray-700 px-3 py-2 rounded-md text-sm font-medium"
            >
              Back
            </button>
          </nav>
        </div>
      </div>
    </header>
  );
}
