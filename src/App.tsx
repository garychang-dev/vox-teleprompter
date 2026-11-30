import { useCallback, useMemo, useState } from 'react';
import {
  DEFAULT_SETTINGS,
  SAMPLE_SCRIPT,
  type PrompterSettings,
  type ScriptItem,
} from './types';
import { useLocalStorage } from './hooks/useLocalStorage';
import { EditorView } from './components/EditorView';
import { PrompterView } from './components/PrompterView';

const INITIAL_SCRIPTS: ScriptItem[] = [
  {
    id: 'welcome-script',
    title: 'Welcome Script',
    content: SAMPLE_SCRIPT,
    updatedAt: Date.now(),
  },
];

export function App() {
  const [mode, setMode] = useState<'editor' | 'prompter'>('editor');
  const [scripts, setScripts] = useLocalStorage<ScriptItem[]>(
    'vox-teleprompter:scripts',
    INITIAL_SCRIPTS,
  );
  const [activeScriptId, setActiveScriptId] = useLocalStorage<string>(
    'vox-teleprompter:activeScriptId',
    INITIAL_SCRIPTS[0].id,
  );
  const [settings, setSettings] = useLocalStorage<PrompterSettings>(
    'vox-teleprompter:settings',
    DEFAULT_SETTINGS,
  );

  const activeScript = useMemo(
    () => scripts.find((s) => s.id === activeScriptId) ?? scripts[0],
    [scripts, activeScriptId],
  );

  const handleUpdateScript = useCallback(
    (id: string, patch: Partial<Pick<ScriptItem, 'title' | 'content'>>) => {
      setScripts((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, ...patch, updatedAt: Date.now() } : item,
        ),
      );
    },
    [setScripts],
  );

  const handleCreateScript = useCallback(() => {
    const id = `script-${Date.now()}`;
    const newItem: ScriptItem = {
      id,
      title: `Script ${scripts.length + 1}`,
      content: '',
      updatedAt: Date.now(),
    };
    setScripts((prev) => [newItem, ...prev]);
    setActiveScriptId(id);
  }, [scripts.length, setScripts, setActiveScriptId]);

  const handleDeleteScript = useCallback(
    (id: string) => {
      setScripts((prev) => {
        if (prev.length <= 1) return prev;
        const filtered = prev.filter((s) => s.id !== id);
        if (id === activeScriptId && filtered[0]) {
          setActiveScriptId(filtered[0].id);
        }
        return filtered;
      });
    },
    [activeScriptId, setScripts, setActiveScriptId],
  );

  const handleUpdateSettings = useCallback(
    (patch: Partial<PrompterSettings>) => {
      setSettings((prev) => ({ ...prev, ...patch }));
    },
    [setSettings],
  );

  if (mode === 'prompter' && activeScript) {
    return (
      <PrompterView
        scriptContent={activeScript.content}
        settings={settings}
        onUpdateSettings={handleUpdateSettings}
        onBack={() => setMode('editor')}
      />
    );
  }

  return (
    <EditorView
      scripts={scripts}
      activeScriptId={activeScript?.id ?? ''}
      settings={settings}
      onSelectScript={setActiveScriptId}
      onUpdateScript={handleUpdateScript}
      onCreateScript={handleCreateScript}
      onDeleteScript={handleDeleteScript}
      onUpdateSettings={handleUpdateSettings}
      onLaunchPrompter={() => setMode('prompter')}
    />
  );
}

export default App;
