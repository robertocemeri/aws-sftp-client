import { useState } from 'react';
import Login from './components/Login';
import FileBrowser from './components/FileBrowser';

export default function App() {
  const [connected, setConnected] = useState(false);
  const [connectionInfo, setConnectionInfo] = useState(null);

  const handleConnected = (info) => {
    setConnectionInfo(info);
    setConnected(true);
  };

  const handleDisconnect = async () => {
    await window.sftp.disconnect();
    setConnected(false);
    setConnectionInfo(null);
  };

  return (
    <div className="app">
      {connected ? (
        <FileBrowser connectionInfo={connectionInfo} onDisconnect={handleDisconnect} />
      ) : (
        <Login onConnected={handleConnected} />
      )}
    </div>
  );
}
