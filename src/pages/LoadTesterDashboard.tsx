import React, { useState, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Input } from '@/components/ui/Input';
import { Icons } from '@/components/Icons';
import { toast } from 'sonner';
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, AreaChart, Area, ComposedChart, Legend
} from 'recharts';

export default function LoadTester() {
  const [datasets, setDatasets] = useState<any[]>([]);
  const [config, setConfig] = useState({
    datasetId: '',
    totalUsers: 10,
    spawnRate: 1,
    useEvaluator: true
  });
  const [stats, setStats] = useState<any>({
    running: false,
    rps: 0,
    failures: 0,
    latency: 0,
    qualityScore: 0,
    history: []
  });

  useEffect(() => {
    fetch('/api/datasets').then(res => res.json()).then(setDatasets);
    
    // Poll stats
    const interval = setInterval(() => {
      fetch('/api/test/stats').then(res => res.json()).then(setStats);
    }, 1000);
    
    return () => clearInterval(interval);
  }, []);

  const toggleTest = async () => {
    if (stats.running) {
      await fetch('/api/test/stop', { method: 'POST' });
    } else {
      if (!config.datasetId) return toast.error('Please select a dataset');
      await fetch('/api/test/start', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config)
      });
    }
  };

  return (
    <div className="space-y-6">
      {/* Configuration */}
      <div className="grid grid-cols-4 gap-4">
        <Card className="col-span-4 lg:col-span-1">
          <CardHeader>
            <CardTitle>Configuration</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="space-y-2">
              <label className="text-sm font-medium text-zinc-700">Test Dataset</label>
              <select 
                className="flex h-10 w-full rounded-lg border border-zinc-200 bg-white px-3 py-2 text-sm focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-zinc-950"
                value={config.datasetId}
                onChange={e => setConfig({...config, datasetId: e.target.value})}
                disabled={stats.running}
              >
                <option value="">Select Dataset...</option>
                {datasets.map(ds => (
                  <option key={ds.id} value={ds.id}>{ds.name} ({ds.rowCount} rows)</option>
                ))}
              </select>
            </div>
            
            <Input 
              label="Total Users" 
              type="number" 
              value={config.totalUsers}
              onChange={e => setConfig({...config, totalUsers: parseInt(e.target.value)})}
              disabled={stats.running}
            />
            <Input 
              label="Spawn Rate (users/sec)" 
              type="number" 
              value={config.spawnRate}
              onChange={e => setConfig({...config, spawnRate: parseInt(e.target.value)})}
              disabled={stats.running}
            />
            
            <div className="flex items-center gap-2 pt-2">
              <input 
                type="checkbox" 
                id="eval"
                checked={config.useEvaluator}
                onChange={e => setConfig({...config, useEvaluator: e.target.checked})}
                disabled={stats.running}
                className="rounded border-zinc-300 text-zinc-900 focus:ring-zinc-900"
              />
              <label htmlFor="eval" className="text-sm font-medium text-zinc-700">Enable AI Evaluator</label>
            </div>

            <div className="pt-4">
              <Button 
                onClick={toggleTest}
                variant={stats.running ? "destructive" : "primary"}
                className="w-full"
              >
                {stats.running ? (
                  <><Icons.Stop className="w-4 h-4 mr-2" /> Stop Test</>
                ) : (
                  <><Icons.Play className="w-4 h-4 mr-2" /> Start Test</>
                )}
              </Button>
            </div>
          </CardContent>
        </Card>

        {/* Chart */}
        <div className="col-span-4 lg:col-span-3">
          <Card className="h-[400px]">
             <CardHeader className="pb-2">
               <CardTitle className="text-sm font-medium text-zinc-500">Performance & Quality Trends</CardTitle>
             </CardHeader>
             <CardContent className="h-[340px] w-full">
               <ResponsiveContainer width="100%" height="100%">
                 <ComposedChart data={stats.history}>
                   <defs>
                     <linearGradient id="colorRps" x1="0" y1="0" x2="0" y2="1">
                       <stop offset="5%" stopColor="#2563eb" stopOpacity={0.1}/>
                       <stop offset="95%" stopColor="#2563eb" stopOpacity={0}/>
                     </linearGradient>
                     <linearGradient id="colorLat" x1="0" y1="0" x2="0" y2="1">
                       <stop offset="5%" stopColor="#d97706" stopOpacity={0.1}/>
                       <stop offset="95%" stopColor="#d97706" stopOpacity={0}/>
                     </linearGradient>
                   </defs>
                   <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f4f4f5" />
                   <XAxis dataKey="timestamp" hide />
                   
                   {/* Axes */}
                   <YAxis yAxisId="left" label={{ value: 'RPS', angle: -90, position: 'insideLeft', offset: 10, style: { fill: '#2563eb' } }} fontSize={12} tickLine={false} axisLine={false} />
                   <YAxis yAxisId="right" orientation="right" label={{ value: 'ms', angle: 90, position: 'insideRight', offset: 10, style: { fill: '#d97706' } }} fontSize={12} tickLine={false} axisLine={false} />
                   <YAxis yAxisId="quality" orientation="right" domain={[0, 1]} hide />

                   <Tooltip 
                     contentStyle={{ borderRadius: '8px', border: 'none', boxShadow: '0 4px 12px rgba(0,0,0,0.1)' }}
                     labelStyle={{ display: 'none' }}
                   />
                   <Legend verticalAlign="top" height={36}/>
                   
                   <Area 
                     yAxisId="left"
                     type="monotone" 
                     dataKey="rps" 
                     stroke="#2563eb" 
                     strokeWidth={2}
                     fillOpacity={1} 
                     fill="url(#colorRps)" 
                     name="RPS"
                   />
                   <Area 
                     yAxisId="right"
                     type="monotone" 
                     dataKey="latency" 
                     stroke="#d97706" 
                     strokeWidth={2}
                     fillOpacity={1} 
                     fill="url(#colorLat)" 
                     name="Latency"
                   />
                   <Line 
                     yAxisId="quality"
                     type="monotone" 
                     dataKey="quality" 
                     stroke="#9333ea" 
                     strokeWidth={3}
                     dot={false}
                     name="Quality"
                   />
                 </ComposedChart>
               </ResponsiveContainer>
             </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}
