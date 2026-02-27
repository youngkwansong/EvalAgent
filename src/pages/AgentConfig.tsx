import React, { useState, useEffect } from 'react';
import { cn } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Input } from '@/components/ui/Input';
import { Button } from '@/components/ui/Button';
import { Icons } from '@/components/Icons';
import { toast } from 'sonner';

export default function AgentConfig() {
  const [config, setConfig] = useState({
    endpoint: '',
    apiKey: '',
    model: 'gemini-2.5-flash',
    temperature: 0.7,
    topK: 40,
    topP: 0.95
  });
  const [loading, setLoading] = useState(false);
  const [consoleLogs, setConsoleLogs] = useState<Array<{timestamp: string, message: string, type: 'info' | 'success' | 'error'}>>([]);

  useEffect(() => {
    fetch('/api/config')
      .then(res => res.json())
      .then(data => {
        if (data.endpoint) setConfig(prev => ({ ...prev, ...data }));
      });
  }, []);

  const addLog = (message: string, type: 'info' | 'success' | 'error' = 'info') => {
    setConsoleLogs(prev => [{
      timestamp: new Date().toLocaleTimeString(),
      message,
      type
    }, ...prev]);
  };

  const handleSave = async () => {
    setLoading(true);
    addLog("Saving configuration...", 'info');
    try {
      await fetch('/api/config', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config)
      });
      toast.success('Configuration saved successfully');
      addLog("Configuration saved successfully.", 'success');
    } catch (e) {
      toast.error('Failed to save configuration');
      addLog("Failed to save configuration.", 'error');
    } finally {
      setLoading(false);
    }
  };

  const handleHealthCheck = async () => {
    setLoading(true);
    addLog(`Initiating health check to ${config.endpoint || 'endpoint'}...`, 'info');
    
    try {
      const startTime = performance.now();
      const res = await fetch('/api/health-check', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(config)
      });
      const data = await res.json();
      const endTime = performance.now();
      const duration = Math.round(endTime - startTime);

      if (data.status === 'ok') {
        toast.success(`Connected! Latency: ${data.latency}ms`);
        addLog(`Connection Successful! Status: 200 OK`, 'success');
        addLog(`Latency: ${data.latency}ms`, 'info');
      } else {
        toast.error(`Connection failed: ${data.message}`);
        addLog(`Connection Failed. Status: ${data.code || 'Unknown'}`, 'error');
        addLog(`Error: ${data.message}`, 'error');
      }
    } catch (e: any) {
      toast.error('Health check failed');
      addLog(`Network Error: ${e.message}`, 'error');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto h-full flex flex-col">
      <div className="flex items-center justify-between shrink-0">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Agent Integration</h2>
          <p className="text-zinc-500">Configure your LLM agent connection settings.</p>
        </div>
        <div className="flex gap-2">
          <Button variant="outline" onClick={handleHealthCheck} disabled={loading}>
            <Icons.Activity className="w-4 h-4 mr-2" />
            Test Connection
          </Button>
          <Button onClick={handleSave} disabled={loading}>
            <Icons.Save className="w-4 h-4 mr-2" />
            Save Config
          </Button>
        </div>
      </div>

      <div className="grid gap-6 md:grid-cols-1 shrink-0">
        <Card>
          <CardHeader>
            <CardTitle>Endpoint & Auth</CardTitle>
          </CardHeader>
          <CardContent className="space-y-4">
            <Input 
              label="Agent Endpoint URL" 
              placeholder="https://api.example.com/v1/chat" 
              value={config.endpoint}
              onChange={e => setConfig({...config, endpoint: e.target.value})}
            />
            <Input 
              label="API Key" 
              type="password"
              placeholder="sk-..." 
              value={config.apiKey}
              onChange={e => setConfig({...config, apiKey: e.target.value})}
            />
          </CardContent>
        </Card>
      </div>

      {/* Console Output */}
      <Card className="flex-1 min-h-[200px] flex flex-col bg-zinc-950 border-zinc-800">
        <div className="px-4 py-3 border-b border-zinc-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
             <div className="w-3 h-3 rounded-full bg-red-500" />
             <div className="w-3 h-3 rounded-full bg-yellow-500" />
             <div className="w-3 h-3 rounded-full bg-green-500" />
             <span className="ml-2 text-xs font-mono text-zinc-400">System Console</span>
          </div>
          <button 
            onClick={() => setConsoleLogs([])}
            className="text-xs text-zinc-500 hover:text-zinc-300"
          >
            Clear
          </button>
        </div>
        <div className="flex-1 p-4 overflow-y-auto font-mono text-sm space-y-1">
          {consoleLogs.length === 0 && (
            <div className="text-zinc-600 italic">Ready to connect...</div>
          )}
          {consoleLogs.map((log, i) => (
            <div key={i} className="flex gap-3">
              <span className="text-zinc-500 shrink-0">[{log.timestamp}]</span>
              <span className={cn(
                log.type === 'error' ? 'text-red-400' : 
                log.type === 'success' ? 'text-emerald-400' : 
                'text-zinc-300'
              )}>
                {log.type === 'success' && '✓ '}
                {log.type === 'error' && '✗ '}
                {log.message}
              </span>
            </div>
          ))}
        </div>
      </Card>
    </div>
  );
}
