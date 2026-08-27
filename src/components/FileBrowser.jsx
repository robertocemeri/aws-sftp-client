import { useState, useEffect, useCallback, useRef } from 'react';

function formatSize(bytes) {
  if (bytes === 0) return '--';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  if (bytes < 1024 * 1024 * 1024) return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
  return `${(bytes / (1024 * 1024 * 1024)).toFixed(2)} GB`;
}

function formatDate(timestamp) {
  if (!timestamp) return '--';
  const d = new Date(timestamp);
  return d.toLocaleDateString('en-US', {
    year: 'numeric',
    month: 'short',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function joinPath(base, name) {
  if (base === '/') return `/${name}`;
  return `${base}/${name}`;
}

export default function FileBrowser({ connectionInfo, onDisconnect }) {
  const [currentPath, setCurrentPath] = useState('/');
  const [files, setFiles] = useState([]);
  const [loading, setLoading] = useState(false);
  const [selected, setSelected] = useState(new Set());
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [contextMenu, setContextMenu] = useState(null);
  const [sortBy, setSortBy] = useState('name');
  const [sortDir, setSortDir] = useState('asc');
  const tableRef = useRef(null);

  const fetchFiles = useCallback(async (path) => {
    setLoading(true);
    setError('');
    setSelected(new Set());
    setContextMenu(null);

    try {
      const result = await window.sftp.list(path);
      if (result.success) {
        setFiles(result.files);
        setCurrentPath(path);
      } else {
        setError(result.error || 'Failed to list directory');
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchFiles('/');
  }, [fetchFiles]);

  useEffect(() => {
    const handleClick = () => setContextMenu(null);
    window.addEventListener('click', handleClick);
    return () => window.removeEventListener('click', handleClick);
  }, []);

  const sortedFiles = [...files].sort((a, b) => {
    if (a.type !== b.type) return a.type === 'directory' ? -1 : 1;
    let cmp = 0;
    if (sortBy === 'name') cmp = a.name.localeCompare(b.name);
    else if (sortBy === 'size') cmp = (a.size || 0) - (b.size || 0);
    else if (sortBy === 'modified') cmp = (a.modifyTime || 0) - (b.modifyTime || 0);
    return sortDir === 'asc' ? cmp : -cmp;
  });

  const handleSort = (col) => {
    if (sortBy === col) {
      setSortDir((d) => (d === 'asc' ? 'desc' : 'asc'));
    } else {
      setSortBy(col);
      setSortDir('asc');
    }
  };

  const handleDoubleClick = (file) => {
    if (file.type === 'directory') {
      fetchFiles(joinPath(currentPath, file.name));
    }
  };

  const handleSelect = (fileName, e) => {
    setSelected((prev) => {
      const next = new Set(e.ctrlKey || e.metaKey ? prev : []);
      if (next.has(fileName)) {
        next.delete(fileName);
      } else {
        next.add(fileName);
      }
      return next;
    });
  };

  const breadcrumbParts = currentPath === '/' ? [] : currentPath.split('/').filter(Boolean);

  const navigateToBreadcrumb = (index) => {
    if (index === -1) {
      fetchFiles('/');
    } else {
      const path = '/' + breadcrumbParts.slice(0, index + 1).join('/');
      fetchFiles(path);
    }
  };

  const handleUpload = async () => {
    setStatus('Uploading...');
    try {
      const result = await window.sftp.upload(currentPath);
      if (result.cancelled) {
        setStatus('');
        return;
      }
      if (result.success) {
        setStatus(`Uploaded ${result.uploaded.length} file(s)`);
        fetchFiles(currentPath);
      } else {
        setStatus('');
        setError(result.error || 'Upload failed');
      }
    } catch (err) {
      setStatus('');
      setError(err.message);
    }
  };

  const handleDownload = async (fileName) => {
    const targetName = fileName || Array.from(selected)[0];
    if (!targetName) return;

    const file = files.find((f) => f.name === targetName);
    if (!file || file.type === 'directory') return;

    setStatus(`Downloading ${targetName}...`);
    try {
      const remotePath = joinPath(currentPath, targetName);
      const result = await window.sftp.download(remotePath, targetName);
      if (result.cancelled) {
        setStatus('');
        return;
      }
      if (result.success) {
        setStatus(`Downloaded ${targetName}`);
      } else {
        setStatus('');
        setError(result.error || 'Download failed');
      }
    } catch (err) {
      setStatus('');
      setError(err.message);
    }
  };

  const handleDownloadSelected = async () => {
    const selectedFiles = Array.from(selected)
      .map((name) => files.find((f) => f.name === name))
      .filter((f) => f && f.type === 'file');

    if (selectedFiles.length === 0) return;

    if (selectedFiles.length === 1) {
      handleDownload(selectedFiles[0].name);
      return;
    }

    setStatus(`Downloading ${selectedFiles.length} files...`);
    try {
      const payload = selectedFiles.map((f) => ({
        name: f.name,
        remotePath: joinPath(currentPath, f.name),
      }));
      const result = await window.sftp.downloadMultiple(payload);
      if (result.cancelled) {
        setStatus('');
        return;
      }
      if (result.success) {
        setStatus(`Downloaded ${result.downloaded.length} file(s)`);
      } else {
        setStatus('');
        setError(result.error || 'Download failed');
      }
    } catch (err) {
      setStatus('');
      setError(err.message);
    }
  };

  const handleDelete = async (fileName) => {
    const targetName = fileName || Array.from(selected)[0];
    if (!targetName) return;

    const remotePath = joinPath(currentPath, targetName);
    setStatus(`Deleting ${targetName}...`);
    try {
      const result = await window.sftp.delete(remotePath);
      if (result.success) {
        setStatus(`Deleted ${targetName}`);
        fetchFiles(currentPath);
      } else {
        setStatus('');
        setError(result.error || 'Delete failed');
      }
    } catch (err) {
      setStatus('');
      setError(err.message);
    }
  };

  const handleContextMenu = (e, file) => {
    e.preventDefault();
    if (!selected.has(file.name)) {
      setSelected(new Set([file.name]));
    }
    setContextMenu({ x: e.clientX, y: e.clientY, file });
  };

  const goUp = () => {
    if (currentPath === '/') return;
    const parts = currentPath.split('/').filter(Boolean);
    parts.pop();
    fetchFiles('/' + parts.join('/') || '/');
  };

  const sortIndicator = (col) => {
    if (sortBy !== col) return '';
    return sortDir === 'asc' ? ' ▲' : ' ▼';
  };

  const selectedFileCount = Array.from(selected).filter((name) => {
    const f = files.find((x) => x.name === name);
    return f && f.type === 'file';
  }).length;

  return (
    <div className="browser">
      <div className="toolbar">
        <div className="toolbar-left">
          <button className="btn btn-toolbar" onClick={goUp} disabled={currentPath === '/'} title="Go up">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M15 18l-6-6 6-6" />
            </svg>
          </button>
          <button className="btn btn-toolbar" onClick={() => fetchFiles(currentPath)} title="Refresh">
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21.5 2v6h-6M2.5 22v-6h6M2 11.5a10 10 0 0118.8-4.3M22 12.5a10 10 0 01-18.8 4.3" />
            </svg>
          </button>
          <div className="breadcrumb">
            <span className="breadcrumb-item" onClick={() => navigateToBreadcrumb(-1)}>/</span>
            {breadcrumbParts.map((part, i) => (
              <span key={i}>
                <span className="breadcrumb-sep">/</span>
                <span
                  className={`breadcrumb-item ${i === breadcrumbParts.length - 1 ? 'active' : ''}`}
                  onClick={() => navigateToBreadcrumb(i)}
                >
                  {part}
                </span>
              </span>
            ))}
          </div>
        </div>
        <div className="toolbar-right">
          <button className="btn btn-toolbar btn-action" onClick={handleUpload}>
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
              <polyline points="17 8 12 3 7 8" />
              <line x1="12" y1="3" x2="12" y2="15" />
            </svg>
            Upload
          </button>
          <button
            className="btn btn-toolbar btn-action"
            onClick={handleDownloadSelected}
            disabled={selectedFileCount === 0}
          >
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
              <path d="M21 15v4a2 2 0 01-2 2H5a2 2 0 01-2-2v-4" />
              <polyline points="7 10 12 15 17 10" />
              <line x1="12" y1="15" x2="12" y2="3" />
            </svg>
            Download{selectedFileCount > 1 ? ` (${selectedFileCount})` : ''}
          </button>
          <div className="toolbar-divider" />
          <button className="btn btn-toolbar btn-disconnect" onClick={onDisconnect}>
            Disconnect
          </button>
        </div>
      </div>

      {error && (
        <div className="browser-error">
          {error}
          <button className="error-dismiss" onClick={() => setError('')}>x</button>
        </div>
      )}

      <div className="file-table-container" ref={tableRef}>
        <table className="file-table">
          <thead>
            <tr>
              <th className="col-name" onClick={() => handleSort('name')}>
                Name{sortIndicator('name')}
              </th>
              <th className="col-size" onClick={() => handleSort('size')}>
                Size{sortIndicator('size')}
              </th>
              <th className="col-modified" onClick={() => handleSort('modified')}>
                Modified{sortIndicator('modified')}
              </th>
            </tr>
          </thead>
          <tbody>
            {loading ? (
              <tr>
                <td colSpan="3" className="table-empty">
                  <span className="spinner" /> Loading...
                </td>
              </tr>
            ) : sortedFiles.length === 0 ? (
              <tr>
                <td colSpan="3" className="table-empty">Empty directory</td>
              </tr>
            ) : (
              sortedFiles.map((file) => (
                <tr
                  key={file.name}
                  className={`file-row ${selected.has(file.name) ? 'selected' : ''} ${file.type === 'directory' ? 'is-dir' : ''}`}
                  onClick={(e) => handleSelect(file.name, e)}
                  onDoubleClick={() => handleDoubleClick(file)}
                  onContextMenu={(e) => handleContextMenu(e, file)}
                >
                  <td className="col-name">
                    <span className="file-icon">
                      {file.type === 'directory' ? (
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" stroke="none">
                          <path d="M2 6a2 2 0 012-2h5l2 2h9a2 2 0 012 2v10a2 2 0 01-2 2H4a2 2 0 01-2-2V6z" />
                        </svg>
                      ) : (
                        <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
                          <path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z" />
                          <polyline points="14 2 14 8 20 8" />
                        </svg>
                      )}
                    </span>
                    {file.name}
                  </td>
                  <td className="col-size">{file.type === 'directory' ? '--' : formatSize(file.size)}</td>
                  <td className="col-modified">{formatDate(file.modifyTime)}</td>
                </tr>
              ))
            )}
          </tbody>
        </table>
      </div>

      {contextMenu && (
        <div
          className="context-menu"
          style={{ top: contextMenu.y, left: contextMenu.x }}
          onClick={(e) => e.stopPropagation()}
        >
          {contextMenu.file.type === 'directory' ? (
            <div
              className="context-item"
              onClick={() => {
                handleDoubleClick(contextMenu.file);
                setContextMenu(null);
              }}
            >
              Open
            </div>
          ) : (
            <div
              className="context-item"
              onClick={() => {
                handleDownload(contextMenu.file.name);
                setContextMenu(null);
              }}
            >
              Download
            </div>
          )}
          <div className="context-divider" />
          <div
            className="context-item context-danger"
            onClick={() => {
              handleDelete(contextMenu.file.name);
              setContextMenu(null);
            }}
          >
            Delete
          </div>
        </div>
      )}

      <div className="statusbar">
        <span className="statusbar-connection">
          {connectionInfo?.username}@{connectionInfo?.host}
        </span>
        <span className="statusbar-path">{currentPath}</span>
        <span className="statusbar-info">
          {status || `${files.length} item(s)`}
          {selected.size > 0 && !status ? ` • ${selected.size} selected` : ''}
        </span>
      </div>
    </div>
  );
}
