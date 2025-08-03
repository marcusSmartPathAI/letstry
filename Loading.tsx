import React from 'react';

interface LoadingProps {
  rows?: number;
}

export default function Loading({ rows = 5 }: LoadingProps) {
  return (
    <div className="space-y-6 min-h-screen">
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 animate-pulse">
        {Array.from({ length: 8 }).map((_, i) => (
          <div key={i} className="bg-white/5 backdrop-blur-2xl rounded-2xl shadow-2xl p-6 border border-white/10">
            <div className="h-4 bg-white/10 rounded mb-2"></div>
            <div className="h-8 bg-white/10 rounded"></div>
          </div>
        ))}
      </div>
    </div>
  );
}