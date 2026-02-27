import React, { useState, useEffect, useRef } from 'react';
import { cn } from '@/lib/utils';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/Card';
import { Button } from '@/components/ui/Button';
import { Icons } from '@/components/Icons';
import { toast } from 'sonner';
import * as XLSX from 'xlsx';

export default function DatasetManager() {
  const [datasets, setDatasets] = useState<any[]>([]);
  const [selectedDataset, setSelectedDataset] = useState<any>(null);
  const [rows, setRows] = useState<any[]>([]);
  const fileInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    loadDatasets();
  }, []);

  const loadDatasets = async () => {
    const res = await fetch('/api/datasets');
    const data = await res.json();
    setDatasets(data);
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (!e.target.files?.[0]) return;
    
    const formData = new FormData();
    formData.append('file', e.target.files[0]);

    const toastId = toast.loading('Uploading dataset...');
    try {
      const res = await fetch('/api/datasets/upload', {
        method: 'POST',
        body: formData
      });
      if (!res.ok) throw new Error('Upload failed');
      
      toast.success('Dataset uploaded successfully', { id: toastId });
      loadDatasets();
    } catch (err) {
      toast.error('Failed to upload dataset', { id: toastId });
    }
    
    if (fileInputRef.current) fileInputRef.current.value = '';
  };

  const handleSelectDataset = async (id: string) => {
    const res = await fetch(`/api/datasets/${id}`);
    const data = await res.json();
    setSelectedDataset(data);
    setRows(data.rows);
  };

  const handleDelete = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    if (!confirm('Are you sure you want to delete this dataset?')) return;
    
    await fetch(`/api/datasets/${id}`, { method: 'DELETE' });
    toast.success('Dataset deleted');
    loadDatasets();
    if (selectedDataset?.id === id) {
      setSelectedDataset(null);
      setRows([]);
    }
  };

  const handleExport = () => {
    if (!selectedDataset || !rows.length) return;
    
    const ws = XLSX.utils.json_to_sheet(rows.map(r => ({
      Input: r.input,
      'Expected Output': r.expectedOutput
    })));
    const wb = XLSX.utils.book_new();
    XLSX.utils.book_append_sheet(wb, ws, "Dataset");
    XLSX.writeFile(wb, `${selectedDataset.name}_export.xlsx`);
  };

  const handleSaveRows = async () => {
    try {
      await fetch(`/api/datasets/${selectedDataset.id}/rows`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ rows })
      });
      toast.success('Changes saved');
    } catch (e) {
      toast.error('Failed to save changes');
    }
  };

  return (
    <div className="space-y-6 h-[calc(100vh-100px)] flex flex-col">
      <div className="flex items-center justify-between shrink-0">
        <div>
          <h2 className="text-2xl font-bold tracking-tight">Dataset Management</h2>
          <p className="text-zinc-500">Upload and manage evaluation datasets.</p>
        </div>
        <div className="flex gap-2">
          <input 
            type="file" 
            ref={fileInputRef}
            className="hidden" 
            accept=".xls,.xlsx"
            onChange={handleFileUpload}
          />
          <Button onClick={() => fileInputRef.current?.click()}>
            <Icons.Upload className="w-4 h-4 mr-2" />
            Import Excel
          </Button>
        </div>
      </div>

      <div className="grid grid-cols-12 gap-6 flex-1 min-h-0">
        {/* Sidebar List */}
        <div className="col-span-3 overflow-y-auto pr-2 space-y-2">
          {datasets.map(ds => (
            <div 
              key={ds.id}
              onClick={() => handleSelectDataset(ds.id)}
              className={cn(
                "p-3 rounded-lg border cursor-pointer transition-all hover:bg-zinc-50 group",
                selectedDataset?.id === ds.id ? "border-zinc-900 bg-zinc-50 ring-1 ring-zinc-900" : "border-zinc-200 bg-white"
              )}
            >
              <div className="flex justify-between items-start">
                <div className="flex items-center gap-2">
                  <Icons.Excel className="w-4 h-4 text-green-600" />
                  <span className="font-medium text-sm truncate max-w-[120px]">{ds.name}</span>
                </div>
                <button 
                  onClick={(e) => handleDelete(ds.id, e)}
                  className="opacity-0 group-hover:opacity-100 text-zinc-400 hover:text-red-500"
                >
                  <Icons.Delete className="w-4 h-4" />
                </button>
              </div>
              <div className="mt-2 text-xs text-zinc-500 flex justify-between">
                <span>{ds.rowCount} rows</span>
                <span>{new Date(ds.createdAt).toLocaleDateString()}</span>
              </div>
            </div>
          ))}
          {datasets.length === 0 && (
            <div className="text-center py-10 text-zinc-400 text-sm border-2 border-dashed rounded-lg">
              No datasets found
            </div>
          )}
        </div>

        {/* Main Editor */}
        <div className="col-span-9 flex flex-col h-full bg-white rounded-xl border border-zinc-200 shadow-sm overflow-hidden">
          {selectedDataset ? (
            <>
              <div className="p-4 border-b border-zinc-100 flex justify-between items-center bg-zinc-50/50">
                <h3 className="font-semibold">{selectedDataset.name}</h3>
                <div className="flex gap-2">
                  <Button variant="outline" size="sm" onClick={handleExport}>
                    <Icons.Export className="w-4 h-4 mr-2" />
                    Export
                  </Button>
                  <Button size="sm" onClick={handleSaveRows}>
                    <Icons.Save className="w-4 h-4 mr-2" />
                    Save Changes
                  </Button>
                </div>
              </div>
              <div className="flex-1 overflow-auto">
                <table className="w-full text-sm text-left">
                  <thead className="text-xs text-zinc-500 uppercase bg-zinc-50 sticky top-0 z-10">
                    <tr>
                      <th className="px-6 py-3 w-1/2">Input (User Message)</th>
                      <th className="px-6 py-3 w-1/2">Expected Output (Ground Truth)</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-zinc-100">
                    {rows.map((row, idx) => (
                      <tr key={row.id} className="hover:bg-zinc-50/50">
                        <td className="p-2">
                          <textarea 
                            className="w-full bg-transparent p-2 rounded focus:bg-white focus:ring-1 focus:ring-zinc-200 outline-none resize-none text-zinc-700"
                            rows={2}
                            value={row.input}
                            onChange={e => {
                              const newRows = [...rows];
                              newRows[idx].input = e.target.value;
                              setRows(newRows);
                            }}
                          />
                        </td>
                        <td className="p-2">
                          <textarea 
                            className="w-full bg-transparent p-2 rounded focus:bg-white focus:ring-1 focus:ring-zinc-200 outline-none resize-none text-zinc-700"
                            rows={2}
                            value={row.expectedOutput}
                            onChange={e => {
                              const newRows = [...rows];
                              newRows[idx].expectedOutput = e.target.value;
                              setRows(newRows);
                            }}
                          />
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </>
          ) : (
            <div className="flex-1 flex flex-col items-center justify-center text-zinc-400">
              <Icons.Database className="w-12 h-12 mb-4 opacity-20" />
              <p>Select a dataset to view or edit</p>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
