import { useEffect, useState } from 'react';
import { api } from '../../api';
import { Spinner } from '../../components';
import type { DesktopDataInfo } from '../../desktop';

const DEFAULT_BASE_URL = 'https://api.deepseek.com/v1';
const DEFAULT_MODEL = 'deepseek-chat';

export function SetupPage({
  notify,
  recovery,
  onDone
}: {
  notify: (text: string, kind?: 'ok' | 'error' | 'info') => void;
  recovery: boolean;
  onDone: () => void;
}) {
  const [info, setInfo] = useState<DesktopDataInfo | null>(null);
  const [sourceDir, setSourceDir] = useState('');
  const [baseUrl, setBaseUrl] = useState(DEFAULT_BASE_URL);
  const [model, setModel] = useState(DEFAULT_MODEL);
  const [apiKey, setApiKey] = useState('');
  const [hasKey, setHasKey] = useState(false);
  const [keyMasked, setKeyMasked] = useState('');
  const [busy, setBusy] = useState('');
  const [error, setError] = useState('');
  const [imported, setImported] = useState(false);
  const [sourceStopped, setSourceStopped] = useState(false);
  const [serviceReady, setServiceReady] = useState(() => Boolean(window.desktop?.getApiBase()));
  const [serviceError, setServiceError] = useState('');

  async function loadServiceStatus() {
    try {
      const status = await window.desktop?.getServiceStatus();
      if (!status) return;
      setServiceError(status.error || '');
      setServiceReady(Boolean(status.ok) || Boolean(window.desktop?.getApiBase()));
    } catch {
      /* the setup page can still render with a generic banner */
    }
  }

  async function loadInfo() {
    try {
      const loaded = await window.desktop?.getDataInfo();
      if (!loaded) return;
      setInfo(loaded);
      if (loaded.legacy.available && loaded.legacy.path) {
        setSourceDir((prev) => prev || loaded.legacy.path || '');
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : '读取数据目录失败');
    }
  }

  async function loadConfig() {
    if (!window.desktop?.getApiBase()) return;
    try {
      const config = await api.getConfig();
      setBaseUrl(config.providers.llm.baseUrl || DEFAULT_BASE_URL);
      setModel(config.providers.llm.model || DEFAULT_MODEL);
      setHasKey(config.providers.llm.hasKey);
      setKeyMasked(config.providers.llm.apiKeyMasked);
    } catch {
      /* service may still be starting; the form keeps its defaults */
    }
  }

  useEffect(() => {
    void loadInfo();
    void loadServiceStatus();
    void loadConfig();
  }, []);

  async function chooseFolder() {
    const selected = await window.desktop?.chooseLegacyFolder();
    if (selected) setSourceDir(selected);
  }

  async function importLegacy() {
    if (!window.desktop) return;
    if (!sourceDir.trim()) {
      setError('请先选择旧数据文件夹');
      return;
    }
    if (!sourceStopped) {
      setError('请先确认旧版服务已停止，避免复制到未写盘的 WAL 数据');
      return;
    }
    const replace = recovery || Boolean(info?.initialized);
    if (replace && !window.confirm('将先备份当前数据目录，再导入旧数据。是否继续？')) return;
    setBusy('import');
    setError('');
    try {
      const result = await window.desktop.importData({ sourceDir: sourceDir.trim(), replace });
      setInfo(result);
      setImported(true);
      setServiceError('');
      setServiceReady(Boolean(window.desktop.getApiBase()));
      await loadConfig();
      notify(recovery ? '已备份并导入旧数据' : '已导入旧数据', 'ok');
    } catch (err) {
      const message = err instanceof Error ? err.message : '导入失败';
      setError(message);
      notify(message, 'error');
      await loadServiceStatus();
    } finally {
      setBusy('');
    }
  }

  async function retryService() {
    if (!window.desktop) return;
    setBusy('service');
    setError('');
    try {
      const status = await window.desktop.restartService();
      setServiceError(status.error || '');
      setServiceReady(Boolean(status.ok) || Boolean(window.desktop.getApiBase()));
      if (status.ok) {
        notify('本地服务已恢复', 'ok');
        await loadConfig();
      } else {
        notify('本地服务仍无法启动', 'error');
      }
    } catch (err) {
      const message = err instanceof Error ? err.message : '重启本地服务失败';
      setError(message);
    } finally {
      setBusy('');
    }
  }

  async function saveAndStart(withConfig: boolean) {
    if (!window.desktop) return;
    setBusy('finish');
    setError('');
    try {
      if (!serviceReady) {
        throw new Error('本地服务尚未就绪，请先恢复数据或重试启动本地服务');
      }
      if (withConfig) {
        await api.updateConfig({
          providers: {
            llm: {
              enabled: true,
              baseUrl: baseUrl.trim() || DEFAULT_BASE_URL,
              model: model.trim() || DEFAULT_MODEL,
              ...(apiKey.trim() ? { apiKey: apiKey.trim() } : {})
            }
          }
        });
      }
      await window.desktop.completeSetup('learning');
      notify('首次设置完成', 'ok');
      onDone();
    } catch (err) {
      const message = err instanceof Error ? err.message : '保存首次设置失败';
      setError(message);
      notify(message, 'error');
    } finally {
      setBusy('');
    }
  }

  return (
    <div className="container">
      <div className="row between">
        <h1>{recovery ? '数据恢复' : '首次使用'}</h1>
        {info?.legacy.available && !recovery && (
          <span className="chip">检测到旧数据</span>
        )}
      </div>

      {recovery && !serviceReady && (
        <div className="banner stack" role="alert">
          <div>
            本地服务没能启动。
            {serviceError ? `原因：${serviceError}` : '请先恢复数据，或重试启动本地服务。'}
          </div>
          <div className="row">
            <button
              className="btn ghost sm"
              disabled={busy !== ''}
              onClick={() => void retryService()}
            >
              {busy === 'service' ? <Spinner /> : null}
              重试启动本地服务
            </button>
          </div>
        </div>
      )}

      <div className="card stack">
        <h2>1. 数据</h2>
        <p className="small muted">
          首次使用可以导入原来的 <span className="mono">server/data</span>，保留词条、释义、复习进度和
          API 配置；也可以什么都不导入，从空词库开始。
        </p>
        <div className="banner">
          导入前请先关闭仍在运行的旧版 <span className="mono">start.cmd</span>{' '}
          服务，避免复制到还没写盘完成的 WAL 数据。旧数据正在被写入时，复制结果可能不完整。
        </div>
        {info?.legacy.available ? (
          <div className="small">
            <span className="chip ok">检测到旧数据</span>{' '}
            <span className="mono">{info.legacy.path}</span>
          </div>
        ) : (
          <div className="small muted">没有自动检测到旧数据目录，可以手动选择。</div>
        )}
        {sourceDir && (
          <div className="small">
            <span className="muted">导入来源：</span>
            <span className="mono">{sourceDir}</span>
          </div>
        )}
        <label className="row small" style={{ gap: 6 }}>
          <input
            type="checkbox"
            aria-label="旧版服务已停止"
            checked={sourceStopped}
            onChange={(event) => setSourceStopped(event.target.checked)}
          />
          旧版服务已停止
        </label>
        <div className="row wrap" style={{ gap: 8 }}>
          <button
            className="btn primary"
            disabled={busy !== '' || !sourceDir || !sourceStopped}
            onClick={() => void importLegacy()}
          >
            {busy === 'import' ? <Spinner /> : null}
            {recovery || info?.initialized ? '备份并导入旧数据' : '导入现有词库'}
          </button>
          <button className="btn ghost" disabled={busy !== ''} onClick={() => void chooseFolder()}>
            选择旧数据文件夹
          </button>
          {imported && <span className="chip ok">已导入</span>}
        </div>
        {info?.dataDir && (
          <div className="tiny faint">
            本机数据目录：<span className="mono">{info.dataDir}</span>
          </div>
        )}
        {imported && (
          <div className="banner">数据已导入。可以继续配置释义来源，或稍后在设置里配置。</div>
        )}
      </div>

      <div className="card stack">
        <h2>2. 释义来源（可跳过）</h2>
        <p className="small muted">
          大模型能结合你读到的原句解释技术语境。没有 Key 也可以先用在线词典或之后在设置里配置。
        </p>
        {!serviceReady && (
          <div className="banner">
            本地服务尚未就绪；恢复数据或重试启动后，才可以保存释义配置。
          </div>
        )}
        <div className="grid2">
          <div>
            <label className="label" htmlFor="setup-base-url">
              接口地址 Base URL
            </label>
            <input
              id="setup-base-url"
              className="input mono"
              value={baseUrl}
              onChange={(event) => setBaseUrl(event.target.value)}
              placeholder="https://api.deepseek.com/v1"
            />
          </div>
          <div>
            <label className="label" htmlFor="setup-model">
              模型名
            </label>
            <input
              id="setup-model"
              className="input mono"
              value={model}
              onChange={(event) => setModel(event.target.value)}
              placeholder="deepseek-chat"
            />
          </div>
        </div>
        <div>
          <label className="label" htmlFor="setup-api-key">
            API Key
          </label>
          <input
            id="setup-api-key"
            className="input mono"
            type="password"
            value={apiKey}
            onChange={(event) => setApiKey(event.target.value)}
            placeholder={hasKey ? `已保存：${keyMasked || '已配置'}，留空保持不变` : 'sk-...'}
          />
          <div className="tiny faint" style={{ marginTop: 4 }}>
            {hasKey ? '已配置 Key；留空不会修改。' : 'Key 只保存在本机。'}
          </div>
        </div>
        <div className="row wrap" style={{ gap: 8 }}>
          <button
            className="btn primary"
            disabled={busy !== '' || !serviceReady}
            onClick={() => void saveAndStart(true)}
          >
            {busy === 'finish' ? <Spinner /> : null}
            保存并开始
          </button>
          <button
            className="btn ghost"
            disabled={busy !== '' || !serviceReady}
            onClick={() => void saveAndStart(false)}
          >
            稍后配置
          </button>
          <span className="tiny faint">首次使用请先完成数据步骤；空词库也可以直接开始。</span>
        </div>
      </div>

      {error && (
        <div className="card" role="alert">
          <span className="err">{error}</span>
        </div>
      )}

      <div className="card stack tight">
        <div className="small muted">快捷提示</div>
        <div className="small">Ctrl+Alt+E 快速收录，Ctrl+Alt+R 开始复习；关闭主窗口会留在托盘。</div>
        <div className="small muted">
          原句和来源文档会随查词请求发送给所选释义来源；笔记不会发送。
        </div>
      </div>
    </div>
  );
}
