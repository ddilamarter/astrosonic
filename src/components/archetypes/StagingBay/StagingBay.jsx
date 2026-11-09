import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { StagingAudio } from './stagingAudio.js';
import { FACTORY_ASSETS, makeCustomAssets } from './stagingData.js';
import { BPM, DEFAULT_PARAMS, analyzeColumn, parseCsv, prepare, rawTrace } from './sanitizerDsp.js';
import { CYAN, btn, btnActive } from './benchUi.jsx';
import { VaultTable } from './VaultTable.jsx';
import { InspectorDeck } from './InspectorDeck.jsx';
import { SanitizerDrawer } from './SanitizerDrawer.jsx';

function activeParams(asset) {
  return asset.draftParams || asset.params;
}

function columnData(asset, params) {
  const name = params.column || Object.keys(asset.columns)[0];
  return asset.columns[name] || [];
}

export function StagingBay({ onSelect } = {}) {
  const [tab, setTab] = useState('factory');
  const [search, setSearch] = useState('');
  const [custom, setCustom] = useState(() => makeCustomAssets());
  const [openId, setOpenId] = useState(null);
  const [auditionId, setAuditionId] = useState(null);
  const [playing, setPlaying] = useState(false);
  const [volume, setVolume] = useState(70);
  const [listen, setListen] = useState('prepared');
  const [selectedId, setSelectedId] = useState(null);
  const [draft, setDraft] = useState(null);
  const [assetIdentity, setAssetIdentity] = useState({ displayName: '', description: '' });
  const [isDragging, setIsDragging] = useState(false);
  const [toast, setToast] = useState('');
  const dragDepth = useRef(0);
  const toastTimer = useRef(null);
  const uploadCount = useRef(1);
  const audioRef = useRef(null);
  const liveRef = useRef(null);
  const fileInputRef = useRef(null);

  const openAsset = (draft && draft.id === openId ? draft : custom.find((a) => a.id === openId)) || null;
  const params = openAsset ? activeParams(openAsset) : DEFAULT_PARAMS;
  const rawValues = useMemo(() => (openAsset ? columnData(openAsset, params) : []), [openAsset, params]);
  const info = useMemo(() => analyzeColumn(rawValues), [rawValues]);
  const rawSig = useMemo(() => rawTrace(rawValues), [rawValues]);
  const prepSig = useMemo(() => prepare(rawValues, params), [rawValues, params]);

  // Initialize asset identity when opening an asset
  useEffect(() => {
    if (openAsset) {
      setAssetIdentity({
        displayName: openAsset.displayName || openAsset.name || '',
        description: openAsset.description || ''
      });
    } else {
      setAssetIdentity({ displayName: '', description: '' });
    }
  }, [openId]);

  // Polled live by the audio engine so prep tweaks / dead channels are audible immediately.
  liveRef.current = {
    data: listen === 'original' ? (info.silent ? [] : rawSig) : prepSig,
    octave: params.octave,
    bars: params.bars,
    floorHz: params.floorHz,
    ceilHz: params.ceilHz,
    gate: params.gate,
    silent: info.silent
  };

  const getAudio = useCallback(() => {
    if (!audioRef.current) audioRef.current = new StagingAudio();
    return audioRef.current;
  }, []);

  useEffect(
    () => () => {
      if (audioRef.current) audioRef.current.dispose();
      audioRef.current = null;
    },
    []
  );

  useEffect(() => {
    if (audioRef.current) audioRef.current.setVolume(volume);
  }, [volume]);

  const stopAudio = useCallback(() => {
    if (audioRef.current) audioRef.current.stopAll();
    setPlaying(false);
    setAuditionId(null);
  }, []);

  // Handle drag and drop events
  const hasFiles = (e) => !!e.dataTransfer && Array.from(e.dataTransfer.types || []).includes('Files');

  const showToast = (msg) => {
    setToast(msg);
    if (toastTimer.current) clearTimeout(toastTimer.current);
    toastTimer.current = setTimeout(() => setToast(''), 2500);
  };

  useEffect(() => () => toastTimer.current && clearTimeout(toastTimer.current), []);

  const handleDragEnter = (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    dragDepth.current += 1;
    setIsDragging(true);
  };

  const handleDragOver = (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    e.dataTransfer.dropEffect = 'copy';
  };

  const handleDragLeave = (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    dragDepth.current = Math.max(0, dragDepth.current - 1);
    if (dragDepth.current === 0) setIsDragging(false);
  };

  const handleDrop = (e) => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    e.stopPropagation();
    dragDepth.current = 0;
    setIsDragging(false);
    const file = e.dataTransfer.files && e.dataTransfer.files[0];
    if (!file) return;
    const okType = /\.csv$/i.test(file.name) || file.type === 'text/csv' || file.type === 'text/plain';
    if (!okType) {
      showToast('Only .csv files supported');
      return;
    }
    if (openAsset) onLoadFile(file);
    else ingestFile(file);
  };

  const onAudition = (asset) => {
    if (auditionId === asset.id) {
      stopAudio();
      return;
    }
    const audio = getAudio();
    audio.setVolume(volume);
    const p = asset.params;
    const data = columnData(asset, p);
    const state = { data: prepare(data, p), octave: p.octave, bars: p.bars, floorHz: p.floorHz, ceilHz: p.ceilHz, gate: p.gate, silent: analyzeColumn(data).silent };
    audio.start(() => state, { beatSync: true });
    setPlaying(false);
    setAuditionId(asset.id);
  };

  const onPlay = () => {
    if (!openAsset) return;
    const audio = getAudio();
    audio.setVolume(volume);
    audio.start(() => liveRef.current, { beatSync: false });
    setAuditionId(null);
    setPlaying(true);
  };

  const patchOpen = (fn) => {
    if (draft && draft.id === openId) setDraft((d) => fn(d));
    else setCustom((list) => list.map((a) => (a.id === openId ? fn(a) : a)));
  };

  const updateParams = (patch) => {
    if (!openAsset) return;
    patchOpen((a) => ({ ...a, isDraft: true, draftParams: { ...activeParams(a), ...patch } }));
  };

  const openBench = (id) => {
    stopAudio();
    setOpenId(id);
    setTab('custom');
  };

  const selectDataset = (id) => {
    if (id === openId) return;
    stopAudio();
    setOpenId(id);
  };

  // Airlock: hydrate a raw CSV into bench memory only; nothing reaches the vault until SAVE.
  const ingestFile = (file) => {
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const { columns } = parseCsv(String(reader.result || ''));
      const names = Object.keys(columns);
      if (!names.length) return;
      stopAudio();
      const base = { ...DEFAULT_PARAMS, column: names[0] };
      const asset = {
        id: `upl-${uploadCount.current++}`,
        name: file.name,
        source: 'User CSV',
        columns,
        isDraft: true,
        isNew: true,
        draftParams: base,
        params: base
      };
      setDraft(asset);
      setOpenId(asset.id);
      setTab('custom');
    };
    reader.readAsText(file);
  };

  const onLoadFile = (file) => {
    if (!file || !openAsset) return;
    const reader = new FileReader();
    reader.onload = () => {
      const { columns } = parseCsv(String(reader.result || ''));
      const names = Object.keys(columns);
      if (!names.length) return;
      patchOpen((a) => ({ ...a, name: file.name, columns, isDraft: true, draftParams: { ...activeParams(a), column: names[0] } }));
      setAssetIdentity((prev) => ({
        ...prev,
        displayName: file.name.replace('.csv', '').replace(/_/g, ' ').replace(/\b\w/g, (l) => l.toUpperCase())
      }));
    };
    reader.readAsText(file);
  };

  const onDiscard = () => {
    if (!openAsset) return;
    stopAudio();
    const id = openAsset.id;
    if (draft && draft.id === id) setDraft(null);
    else setCustom((list) => list.map((a) => (a.id === id ? { ...a, isDraft: false, draftParams: null } : a)));
    setOpenId(null);
  };

  const onSave = () => {
    if (!openAsset) return;
    stopAudio();
    const id = openAsset.id;
    const finalize = (a) => ({
      ...a,
      name: assetIdentity?.displayName || a.name,
      displayName: assetIdentity?.displayName ?? '',
      description: assetIdentity?.description ?? '',
      params: { ...activeParams(a) },
      draftParams: null,
      isDraft: false,
      isNew: false,
      modifiedAt: new Date().toISOString().slice(0, 10)
    });
    if (draft && draft.id === id) {
      setCustom((list) => [...list, finalize(draft)]);
      setDraft(null);
      setSelectedId(id);
    } else {
      setCustom((list) => list.map((a) => (a.id === id ? finalize(a) : a)));
    }
    setOpenId(null);
  };

  const onDelete = (id) => {
    if (auditionId === id || openId === id) stopAudio();
    if (openId === id) setOpenId(null);
    setCustom((list) => list.filter((a) => a.id !== id));
    setSelectedId((s) => (s === id ? null : s));
  };

  const stamp = () => new Date().toISOString().slice(0, 10);
  const onRename = (id, name) => setCustom((list) => list.map((a) => (a.id === id ? { ...a, name, displayName: name, modifiedAt: stamp() } : a)));
  const onNotes = (id, description) => setCustom((list) => list.map((a) => (a.id === id ? { ...a, description, modifiedAt: stamp() } : a)));

  const q = search.trim().toLowerCase();
  const matches = (a) => !q || a.name.toLowerCase().includes(q) || a.source.toLowerCase().includes(q);
  const editable = tab === 'custom';
  const tabAssets = editable ? custom : FACTORY_ASSETS;
  const rows = tabAssets.filter(matches);
  const selectedAsset = tabAssets.find((a) => a.id === selectedId) || null;

  return (
    <div
      data-slot="staging-bay"
      style={{
        position: 'relative',
        overflow: 'hidden',
        minHeight: 720,
        background: 'var(--panel-bg, #0b1220)',
        border: '1px solid var(--border, #374151)',
        borderRadius: 6,
        color: 'var(--text-main, #e5e7eb)',
        display: 'flex',
        flexDirection: 'column'
      }}
      onDragEnter={handleDragEnter}
      onDragOver={handleDragOver}
      onDragLeave={handleDragLeave}
      onDrop={handleDrop}
    >
      {isDragging && (
        <div
          data-slot="vault-drop-overlay"
          style={{
            position: 'absolute',
            inset: 0,
            zIndex: 50,
            pointerEvents: 'none',
            background: 'rgba(6, 8, 13, 0.85)',
            backdropFilter: 'blur(6px)',
            border: '2px dashed #00e5ff',
            boxShadow: '0 0 24px rgba(0,229,255,0.45), inset 0 0 24px rgba(0,229,255,0.25)',
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            gap: 8,
            fontFamily: 'monospace',
            color: '#00e5ff'
          }}
        >
          <div style={{ fontSize: 28, fontWeight: 700, letterSpacing: 2 }}>⇪ RELEASE TO INGEST</div>
          <div style={{ fontSize: 12, letterSpacing: 1 }}>DROP RAW CSV TO ENTER AIRLOCK SANITIZER</div>
        </div>
      )}
      {toast && (
        <div
          data-slot="vault-drop-toast"
          role="alert"
          style={{ position: 'absolute', top: 12, left: '50%', transform: 'translateX(-50%)', zIndex: 60, fontFamily: 'monospace', fontSize: 12, color: '#ff9d00', background: '#06080d', border: '1px solid #ff9d00', borderRadius: 3, padding: '6px 12px' }}
        >
          {toast}
        </div>
      )}
      <div
        data-slot="vault-header"
        style={{ display: 'flex', alignItems: 'center', gap: 8, padding: 8, borderBottom: '1px solid var(--border, #374151)', flexWrap: 'wrap' }}
      >
        <button type="button" data-slot="vault-tab-factory" aria-selected={tab === 'factory'} style={tab === 'factory' ? btnActive : btn} onClick={() => setTab('factory')}>
          FACTORY STOCK
        </button>
        <button type="button" data-slot="vault-tab-custom" aria-selected={tab === 'custom'} style={tab === 'custom' ? btnActive : btn} onClick={() => setTab('custom')}>
          USER VAULT
        </button>
        <input
          data-slot="vault-search"
          type="search"
          placeholder="Search vault…"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          style={{ flex: 1, minWidth: 120, background: '#05080f', color: 'inherit', border: '1px solid var(--border, #374151)', borderRadius: 3, padding: '3px 8px', fontSize: 12 }}
        />
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <button 
            type="button" 
            data-slot="btn-upload-csv" 
            style={btnActive} 
            onClick={() => fileInputRef.current?.click()}
            onMouseEnter={() => {
              // Add hover effect to indicate drop receptiveness
              const header = document.querySelector('.staging-header');
              if (header) header.style.boxShadow = 'inset 0 0 0 2px rgba(30, 203, 225, 0.3)';
            }}
            onMouseLeave={() => {
              const header = document.querySelector('.staging-header');
              if (header) header.style.boxShadow = '';
            }}
          >
            + UPLOAD CSV
          </button>
          <div 
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: 6,
              fontFamily: 'monospace',
              fontSize: 11,
              color: '#4f6a8a',
              border: '1px dashed #1f2d42',
              borderRadius: 4,
              padding: '4px 8px',
              transition: 'color 0.2s ease'
            }}
            onMouseEnter={(e) => {
              e.target.style.color = '#00e5ff';
              // Add hover effect to indicate drop receptiveness
              const header = document.querySelector('.staging-header');
              if (header) header.style.boxShadow = 'inset 0 0 0 2px rgba(30, 203, 225, 0.3)';
            }}
            onMouseLeave={(e) => {
              e.target.style.color = '#4f6a8a';
              const header = document.querySelector('.staging-header');
              if (header) header.style.boxShadow = '';
            }}
          >
            <span>⇪ or drop .csv anywhere</span>
            <span 
              style={{
                display: 'inline-flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 14,
                height: 14,
                borderRadius: '50%',
                border: '1px solid #2c3a57',
                color: '#00e5ff',
                fontSize: 9,
                fontFamily: 'monospace',
                fontWeight: 700,
                cursor: 'help',
                flexShrink: 0,
                marginLeft: 4
              }}
              onMouseEnter={(e) => {
                const tooltip = document.createElement('div');
                tooltip.id = 'drag-drop-tooltip';
                tooltip.innerHTML = `
                  <div style="
                    position: fixed;
                    top: ${e.clientY + 10}px;
                    left: ${e.clientX + 10}px;
                    background: #1a1d24;
                    border: 1px solid var(--border, #2d3748);
                    border-radius: 6px;
                    padding: 12px;
                    width: 280px;
                    z-index: 10000;
                    box-shadow: 0 4px 12px rgba(0, 0, 0, 0.5);
                    font-family: ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace;
                    font-size: 12px;
                    color: var(--text-main, #e2e8f0);
                  ">
                    <div style="font-weight: bold; color: #22d3ee; margin-bottom: 8px;">Direct Ingest Airlock:</div>
                    <div>
                      Drag and drop any raw .csv file anywhere into this window to immediately launch the calibration bench. Inspect telemetry curves, auto-bridge null dropouts, and tune pitch brackets before committing to your permanent Vault.
                    </div>
                  </div>
                `;
                document.body.appendChild(tooltip);
              }}
              onMouseLeave={() => {
                const tooltip = document.getElementById('drag-drop-tooltip');
                if (tooltip) tooltip.remove();
              }}
              onFocus={() => {}}
              onBlur={() => {}}
            >
              ?
            </span>
          </div>
        </div>
        <input
          ref={fileInputRef}
          type="file"
          accept=".csv,text/csv"
          style={{ display: 'none' }}
          onChange={(e) => {
            if (e.target.files && e.target.files[0]) {
              ingestFile(e.target.files[0]);
              e.target.value = '';
            }
          }}
        />
        <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
          <span style={{ fontFamily: 'monospace', fontSize: 11, color: CYAN }}>
            ◷ {BPM} BPM [4/4]
          </span>
          <span style={{ fontFamily: 'monospace', fontSize: 11, color: '#94a3b8' }}>VOL</span>
          <input
            data-slot="master-volume"
            type="range"
            min={0}
            max={100}
            step={1}
            value={volume}
            onChange={(e) => setVolume(Number(e.target.value))}
            style={{ width: 80 }}
          />
          <span data-slot="volume-readout" style={{ fontFamily: 'monospace', fontSize: 11, color: '#94a3b8', minWidth: 30 }}>
            {volume}%
          </span>
        </div>
      </div>

      <div style={{ display: 'flex', flexDirection: 'row', flex: 1, gap: 10 }}>
        <VaultTable rows={rows} editable={editable} selectedId={selectedAsset ? selectedAsset.id : null} onAssetSelect={(a) => setSelectedId(a.id)} />
        <InspectorDeck
          asset={selectedAsset}
          editable={selectedAsset ? custom.some((a) => a.id === selectedAsset.id) : false}
          auditioning={!!selectedAsset && auditionId === selectedAsset.id}
          onAudition={onAudition}
          onEdit={openBench}
          onRename={onRename}
          onDelete={onDelete}
          onNotes={onNotes}
          onLoad={onSelect ? (a) => onSelect(a) : null}
        />
      </div>
      <SanitizerDrawer
        datasets={custom}
        openId={openId}
        asset={openAsset}
        params={params}
        info={info}
        rawSig={rawSig}
        prepSig={prepSig}
        playing={playing}
        volume={volume}
        listen={listen}
        onSelect={selectDataset}
        onParams={updateParams}
        onPlay={onPlay}
        onStop={stopAudio}
        onVolume={setVolume}
        onListen={setListen}
        onDiscard={onDiscard}
        onSave={onSave}
        onLoadFile={onLoadFile}
        assetIdentity={assetIdentity}
        onAssetIdentityChange={(patch) => setAssetIdentity((prev) => ({ ...(prev || {}), ...(patch || {}) }))}
      />
    </div>
  );
}

export default StagingBay;

