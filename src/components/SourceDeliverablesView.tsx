import { useEffect, useState } from 'react';
import { Check, Copy, FileCode2 } from 'lucide-react';
import { festApi } from '../lib/api';
import type { DeliverableFile } from '../types/fest';

export function SourceDeliverablesView() {
  const [files, setFiles] = useState<DeliverableFile[]>([]);
  const [selectedPath, setSelectedPath] = useState<string>('');
  const [categoryFilter, setCategoryFilter] = useState<'all' | 'backend' | 'flutter'>('all');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    festApi.getDeliverables().then((res) => {
      setFiles(res.files);
      if (res.files.length > 0) {
        setSelectedPath(res.files[0].path);
      }
    });
  }, []);

  const visibleFiles = files.filter((f) =>
    categoryFilter === 'all' ? true : f.category === categoryFilter,
  );
  const activeFile =
    files.find((f) => f.path === selectedPath) ?? visibleFiles[0] ?? null;

  const handleCopy = () => {
    if (!activeFile) return;
    navigator.clipboard.writeText(activeFile.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 1800);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-5">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            Django + DRF &amp; Flutter Source Deliverables
          </h1>
          <p className="mt-1 text-sm text-slate-600">
            Production source files generated in this workspace for the BAUST CSE National Fest PostgreSQL backend and Flutter mobile app.
          </p>
        </div>

        <div className="flex items-center gap-1 border border-slate-200 bg-slate-100 p-1">
          {(
            [
              ['all', 'All Files'],
              ['backend', 'Django + DRF'],
              ['flutter', 'Flutter App'],
            ] as const
          ).map(([key, label]) => (
            <button
              key={key}
              type="button"
              onClick={() => setCategoryFilter(key)}
              className={`px-3 py-1.5 text-xs font-medium whitespace-nowrap ${
                categoryFilter === key
                  ? 'bg-white text-slate-900 shadow-xs'
                  : 'text-slate-600 hover:text-slate-900'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-1 border border-slate-200 bg-white lg:grid-cols-12">
        <aside className="border-b border-slate-200 bg-slate-50 lg:col-span-4 lg:border-b-0 lg:border-r">
          <div className="border-b border-slate-200 px-4 py-3 text-xs font-semibold text-slate-600">
            Repository Artifacts ({visibleFiles.length})
          </div>
          <div className="divide-y divide-slate-100 max-h-[600px] overflow-y-auto">
            {visibleFiles.map((file) => (
              <button
                key={file.path}
                type="button"
                onClick={() => setSelectedPath(file.path)}
                className={`flex w-full items-center gap-2.5 px-4 py-3 text-left text-xs transition-colors ${
                  activeFile?.path === file.path
                    ? 'bg-teal-50 font-semibold text-teal-900'
                    : 'text-slate-700 hover:bg-slate-100'
                }`}
              >
                <FileCode2 className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                <span className="truncate font-mono">{file.path}</span>
              </button>
            ))}
          </div>
        </aside>

        <div className="flex flex-col lg:col-span-8">
          {activeFile ? (
            <>
              <div className="flex items-center justify-between border-b border-slate-200 bg-slate-900 px-5 py-3 text-slate-200">
                <span className="truncate font-mono text-xs">{activeFile.path}</span>
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex items-center gap-1.5 border border-slate-700 bg-slate-800 px-3 py-1 text-xs font-medium text-slate-100 hover:bg-slate-700 whitespace-nowrap shrink-0"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      Copied
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      Copy Code
                    </>
                  )}
                </button>
              </div>
              <pre className="max-h-[560px] overflow-auto bg-slate-950 p-5 font-mono text-xs leading-relaxed text-slate-100">
                <code>{activeFile.content}</code>
              </pre>
            </>
          ) : (
            <div className="p-10 text-center text-sm text-slate-500">
              Loading deliverable source files...
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
