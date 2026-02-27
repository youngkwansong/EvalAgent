import React from 'react';

export default function LoadTester() {
  return (
    <div className="w-full h-full flex flex-col">
      <div className="mb-4">
        <h2 className="text-2xl font-bold tracking-tight">Load & Quality Testing</h2>
        <p className="text-zinc-500">Simulate traffic and evaluate AI response quality (Embedded View).</p>
      </div>
      <div className="flex-1 border border-zinc-200 rounded-xl overflow-hidden bg-white shadow-sm">
        <iframe 
          src="/load-test-embed" 
          className="w-full h-full border-0"
          title="Load Tester Dashboard"
        />
      </div>
    </div>
  );
}
